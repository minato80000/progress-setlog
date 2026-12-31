// 画面の動作テスト．index.html を仮のブラウザ（jsdom）で開き，
// 記録・写真・タイムライン・1件ずつの表示・作業開始と終了を一通り動かす．
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");
const { root, fakeDb } = require("./load");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(store, { inClaude = true } = {}) {
  const { db } = fakeDb(store);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(String(e.message || e)));
  let up = 0;
  const dom = await JSDOM.fromFile(path.join(root, "index.html"), {
    runScripts: "dangerously",
    resources: "usable",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      if (inClaude)
        w.claude = {
          use: async (n) =>
            n === "db"
              ? db
              : n === "user"
                ? { id: async () => "u1" }
                : n === "assets"
                  ? {
                      upload: async () => ({ id: "asset" + ++up + "abcdefgh" }),
                      list: async () => ({ usage: { bytes: 0, maxBytes: 1e9, files: 0 } }),
                      delete: async () => ({ deleted: true }),
                    }
                  : null,
        };
      if (!inClaude) {
        // jsdom にはサービスワーカーやプッシュが無いので，最小限の代わりを置く
        Object.defineProperty(w.navigator, "serviceWorker", {
          value: { register: async () => ({}), ready: Promise.resolve({ pushManager: {} }) },
        });
        w.PushManager = function () {};
        w.Notification = { permission: "default" };
      }
      w.structuredClone = (x) => JSON.parse(JSON.stringify(x));
      w.createImageBitmap = async () => {
        throw new Error("jsdomでは画像を描けない");
      };
      w.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
    },
  });
  await new Promise((r) => dom.window.addEventListener("load", r));
  await sleep(100);
  return { w: dom.window, d: dom.window.document, errors };
}

test("画面を一通り動かせる", async () => {
  const store = {
    "data/users/u1/log/days/2026-12-30": {
      date: "2026-12-30",
      slots: { 21: { t: "前日の作業", at: 1, p: ["oldphoto123456"] } },
    },
  };
  const { w, d, errors } = await open(store);

  // 起動して保存先につながる
  assert.match(d.querySelector("#state").textContent, /作業を始めると/);
  assert.ok(d.querySelectorAll(".slot").length >= 13);

  // 作業開始
  d.querySelector("#go").click();
  await sleep(30);
  assert.match(d.querySelector("#go").textContent, /作業終了/);

  // 10時の欄に文と写真を記録する
  const ta = d.querySelector("#s10");
  ta.value = "論文を読んだ";
  ta.dispatchEvent(new w.Event("input"));
  ta.dispatchEvent(new w.Event("blur"));
  const fi = ta.parentElement.querySelector("input[type=file]");
  Object.defineProperty(fi, "files", {
    value: [new w.File(["x"], "a.jpg", { type: "image/jpeg" })],
  });
  fi.dispatchEvent(new w.Event("change", { bubbles: true }));
  await sleep(50);
  const today = Object.keys(store).find((k) => !k.endsWith("2026-12-30") && k.includes("/days/"));
  assert.equal(store[today].slots["10"].t, "論文を読んだ");
  assert.equal(store[today].slots["10"].p.length, 1);

  // タイムラインに時系列で並ぶ
  d.querySelector("nav button[data-p=all]").click();
  await sleep(20);
  const items = [...d.querySelectorAll("#all .it")].map((x) => x.textContent.trim());
  assert.deepEqual(items, ["21:00前日の作業", "10:00論文を読んだ"]);

  // 1件ずつ見る：右で次，左で前
  d.querySelectorAll("#all .it")[0].click();
  await sleep(10);
  assert.match(d.querySelector("#oTitle").textContent, /1 \/ 2/);
  d.querySelector("#oNext").click();
  assert.match(d.querySelector("#oTitle").textContent, /2 \/ 2/);
  assert.equal(d.querySelector("#oNext").disabled, true);
  d.querySelector("#oPrev").click();
  assert.match(d.querySelector("#oTitle").textContent, /1 \/ 2/);
  d.querySelector("#oClose").click();

  // 作業終了で作業時間が残る
  d.querySelector("nav button[data-p=rec]").click();
  d.querySelector("#go").click();
  await sleep(30);
  assert.match(d.querySelector("#go").textContent, /作業開始/);
  assert.equal(store[today].sessions.length, 1);
  assert.ok(store[today].sessions[0].e >= store[today].sessions[0].s);

  assert.deepEqual(errors, []);
  w.close();
});

test("claude.ai の外（GitHub Pages など）でも開け，通知の設定が出る", async () => {
  const { w, d, errors } = await open({}, { inClaude: false });
  assert.match(d.querySelector("#where").textContent, /この端末だけに保存/);
  assert.equal(d.querySelector("#go").disabled, false);
  const ta = d.querySelector("#s10");
  ta.value = "外でも記録";
  ta.dispatchEvent(new w.Event("input"));
  ta.dispatchEvent(new w.Event("blur"));
  await sleep(20);
  assert.ok(ta.closest(".slot").classList.contains("has"));
  // claude.ai の外ではアカウントの保存先や写真が無いので，カメラの欄は出さない
  assert.equal(ta.closest(".slot").querySelector("input[type=file]"), null);
  // 通知の設定欄が出て，サーバ未設定であることを知らせる
  assert.equal(d.querySelector("#pushBox").hidden, false);
  assert.match(d.querySelector("#pNote").textContent, /通知サーバの設定がまだ/);
  assert.deepEqual(errors, []);
  w.close();
});
