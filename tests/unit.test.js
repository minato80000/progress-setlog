// 関数の単体テスト（util.js と store.js）．
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadCore } = require("./load");

test("日付の表示と計算", () => {
  const { app } = loadCore();
  assert.equal(app.label("2026-12-31"), "12月31日（木）");
  assert.equal(app.shift("2026-12-31", 1), "2027-01-01");
  assert.equal(app.shift("2027-03-01", -1), "2027-02-28");
});

test("時刻は日本時間で数える", () => {
  const { app } = loadCore();
  // 2026-12-31 15:30 UTC は日本時間の 2027-01-01 0:30
  const a = app.at(Date.UTC(2026, 11, 31, 15, 30));
  assert.deepEqual({ ...a }, { date: "2027-01-01", h: 0, m: 30 });
  assert.equal(app.hm(Date.UTC(2026, 11, 31, 1, 5)), "10:05");
});

test("作業時間の表示", () => {
  const { app } = loadCore();
  assert.equal(app.dur(5 * 60000), "5分");
  assert.equal(app.dur(60 * 60000), "1時間");
  assert.equal(app.dur(135 * 60000), "2時間15分");
});

test("HTMLに入れる文字は無害にする", () => {
  const { app } = loadCore();
  assert.equal(
    app.esc(`<img src="x" onerror='a'>&`),
    "&lt;img src=&quot;x&quot; onerror=&#39;a&#39;&gt;&amp;",
  );
});

test("記録欄は設定の時間帯と，記録のある時間を出す", () => {
  const { app } = loadCore();
  app.S = { ...app.S, start: 9, end: 12 };
  app.days = { "2026-12-31": { slots: { 20: { t: "夜の作業" }, 21: { t: "" } } } };
  assert.deepEqual([...app.keys("2026-12-31")], ["09", "10", "11", "20"]);
});

test("作業した時間の欄も出す", () => {
  const { app } = loadCore();
  app.S = { ...app.S, start: 9, end: 10, working: false };
  const s = Date.UTC(2026, 11, 31, 13, 20); // 日本時間 22:20
  app.days = { "2026-12-31": { slots: {}, sessions: [{ s, e: s + 50 * 60000 }] } };
  assert.deepEqual([...app.keys("2026-12-31")], ["09", "22", "23"]);
  assert.equal(app.worked("2026-12-31"), 50 * 60000);
});

test("merge は入れ子をまとめ，配列は置き換える", () => {
  const { app } = loadCore();
  const t = { slots: { 10: { t: "a", p: ["x"] } } };
  app.merge(t, { slots: { 10: { p: ["y"] }, 11: { t: "b" } } });
  assert.deepEqual(JSON.parse(JSON.stringify(t)), {
    slots: { 10: { t: "a", p: ["y"] }, 11: { t: "b" } },
  });
});

test("記録は日付と時刻の順に並ぶ", () => {
  const { app } = loadCore();
  app.days = {
    "2026-12-31": { slots: { 11: { t: "b" }, 10: { p: ["photo12345678"] }, 12: { t: "" } } },
    "2026-12-30": { slots: { 21: { t: "a" } } },
  };
  assert.deepEqual(
    [...app.recs().map((r) => r.d + " " + r.k)],
    ["2026-12-30 21", "2026-12-31 10", "2026-12-31 11"],
  );
});

test("アカウントにつながる前は，この端末に保存する", async () => {
  const { app, mem } = loadCore();
  await app.save("2026-12-31", { slots: { 10: { t: "論文", at: 1 } } });
  assert.equal(app.val("2026-12-31", "10"), "論文");
  assert.equal(JSON.parse(mem["setlog.v1"]).days["2026-12-31"].slots["10"].t, "論文");
});
