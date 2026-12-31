// テスト用の読み込み道具．
// アプリのスクリプトは普通の <script> でグローバルを共有しているので，
// util.js と store.js をつなげて1つのスクリプトとして仮の環境で動かし，関数を取り出す．
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");

function loadCore() {
  const mem = {};
  const ctx = vm.createContext({
    console,
    Intl,
    Date,
    structuredClone,
    localStorage: {
      getItem: (k) => (k in mem ? mem[k] : null),
      setItem: (k, v) => {
        mem[k] = String(v);
      },
    },
    document: { querySelector: () => null },
    window: {},
  });
  const src =
    ["js/util.js", "js/store.js"]
      .map((f) => fs.readFileSync(path.join(root, f), "utf8"))
      .join("\n") +
    `
globalThis.app = {
  at, label, shift, dur, hm, pad, esc, keys, merge, recs, worked, save, val, pic, has,
  get days() { return days; }, set days(v) { days = v; },
  get S() { return S; }, set S(v) { S = v; },
};`;
  vm.runInContext(src, ctx, { filename: "util+store.js" });
  return { app: ctx.app, mem };
}

// アカウントの保存先（claude.use("db")）の代わりになる，メモリ上の簡単な保存先．
function fakeDb(store = {}) {
  const merge = (t, p) => {
    for (const k in p) {
      const v = p[k];
      if (v && typeof v === "object" && !Array.isArray(v)) {
        t[k] = t[k] || {};
        merge(t[k], v);
      } else t[k] = v;
    }
  };
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const doc = (p) => ({
    id: p.split("/").pop(),
    set: async (d) => {
      store[p] = copy(d);
    },
    update: async (d) => {
      if (!store[p]) throw { code: "invalid_argument" };
      merge(store[p], copy(d));
    },
    onSnapshot: (next) => {
      setTimeout(
        () => next({ exists: !!store[p], data: () => store[p], metadata: { fromCache: false } }),
        5,
      );
      return () => {};
    },
    collection: (c) => col(p + "/" + c),
  });
  const col = (p) => {
    const q = {
      doc: (id) => doc(p + "/" + id),
      orderBy: () => q,
      limit: () => q,
      onSnapshot: (next) => {
        setTimeout(() => {
          const docs = Object.keys(store)
            .filter((k) => k.startsWith(p + "/") && k.split("/").length === p.split("/").length + 1)
            .map((k) => ({ id: k.split("/").pop(), data: () => store[k] }));
          next({
            docs,
            docChanges: () => docs.map((d) => ({ type: "added", doc: d })),
            metadata: { fromCache: false },
          });
        }, 5);
        return () => {};
      },
    };
    return q;
  };
  return { store, db: { doc, collection: col } };
}

module.exports = { root, loadCore, fakeDb };
