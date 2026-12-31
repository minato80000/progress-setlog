// サービスワーカー（sw.js）の通知の文のテスト．
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const vm = require("node:vm");
const fs = require("node:fs");
const { root } = require("./load");

function loadSw() {
  const handlers = {};
  const ctx = vm.createContext({
    Intl,
    Date,
    module: { exports: {} },
    self: { addEventListener: (n, f) => (handlers[n] = f), clients: {}, registration: {} },
  });
  vm.runInContext(fs.readFileSync(path.join(root, "sw.js"), "utf8"), ctx);
  return { ...ctx.module.exports, handlers, ctx };
}

test("通知の文は直前1時間を日本時間で示す", () => {
  const { pushBody } = loadSw();
  // 2026-12-31 01:00 UTC は日本時間 10:00
  assert.equal(
    pushBody("", new Date(Date.UTC(2026, 11, 31, 1, 0, 5))),
    "9:00〜10:00 の記録の時間です．",
  );
  // 日本時間 0:00 は前日 23時台
  assert.equal(
    pushBody("", new Date(Date.UTC(2026, 11, 31, 15, 0))),
    "23:00〜0:00 の記録の時間です．",
  );
  assert.equal(pushBody("テスト"), "テスト");
});

test("通知を受け取ったら必ず表示する", async () => {
  const { handlers, ctx } = loadSw();
  const shown = [];
  ctx.self.registration.showNotification = async (title, opt) => shown.push({ title, opt });
  let waited;
  handlers.push({ data: null, waitUntil: (p) => (waited = p) });
  await waited;
  assert.equal(shown.length, 1);
  assert.equal(shown[0].title, "進捗セットログ");
  assert.match(shown[0].opt.body, /の記録の時間です/);
});
