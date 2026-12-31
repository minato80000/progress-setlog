// 通知サーバ（worker/）のテスト．Cloudflare の代わりにメモリ上の KV と仮の送信先を使う．
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { root } = require("./load");

const load = (f) => import(pathToFileURL(path.join(root, "worker/src", f)).href);

async function makeKeys() {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ]);
  const raw = await crypto.subtle.exportKey("raw", kp.publicKey);
  const { d } = await crypto.subtle.exportKey("jwk", kp.privateKey);
  const b64u = (b) => Buffer.from(b).toString("base64url");
  return { publicKey: b64u(raw), privateKey: d, verifyKey: kp.publicKey };
}

function makeEnv(keys) {
  const kv = new Map();
  return {
    kv,
    env: {
      APP_TOKEN: "test-token-123",
      ALLOWED_ORIGINS: "https://minato80000.github.io",
      VAPID_SUBJECT: "https://minato80000.github.io/progress-setlog/",
      VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
      SETLOG: {
        get: async (k, type) =>
          kv.has(k) ? (type === "json" ? JSON.parse(kv.get(k)) : kv.get(k)) : null,
        put: async (k, v) => kv.set(k, v),
      },
    },
  };
}

const req = (p, body, token = "test-token-123") =>
  new Request("https://setlog-push.example.workers.dev" + p, {
    method: "POST",
    headers: {
      Origin: "https://minato80000.github.io",
      "content-type": "application/json",
      ...(token ? { authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body || {}),
  });

test("VAPID の署名は公開鍵で確かめられる", async () => {
  const { vapidAuthorization, b64uDecode } = await load("vapid.js");
  const keys = await makeKeys();
  const auth = await vapidAuthorization("https://web.push.apple.com/abc", {
    ...keys,
    subject: "https://example.com/",
  });
  const m = auth.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);
  assert.ok(m, auth);
  assert.equal(m[4], keys.publicKey);
  const claims = JSON.parse(Buffer.from(m[2], "base64url").toString());
  assert.equal(claims.aud, "https://web.push.apple.com");
  assert.equal(claims.sub, "https://example.com/");
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp < Date.now() / 1000 + 86400);
  const ok = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    keys.verifyKey,
    b64uDecode(m[3]),
    new TextEncoder().encode(m[1] + "." + m[2]),
  );
  assert.equal(ok, true);
});

test("合言葉がないと受け付けない", async () => {
  const { handle } = await load("index.js");
  const { env } = makeEnv(await makeKeys());
  assert.equal((await handle(req("/work", { working: true }, null), env)).status, 401);
  assert.equal((await handle(req("/work", { working: true }, "wrong"), env)).status, 401);
});

test("登録した端末に，作業中だけ毎時の通知を送る", async () => {
  const { handle, onSchedule } = await load("index.js");
  const keys = await makeKeys();
  const { env, kv } = makeEnv(keys);
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(null, { status: url.includes("gone") ? 410 : 201 });
  };

  const sub = (endpoint) => ({ subscription: { endpoint, keys: { p256dh: "x", auth: "y" } } });
  let r = await handle(req("/subscribe", sub("https://web.push.apple.com/phone")), env);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), "https://minato80000.github.io");
  await handle(req("/subscribe", sub("https://fcm.googleapis.com/fcm/send/gone")), env);
  assert.equal(JSON.parse(kv.get("subs")).length, 2);

  // 作業していないときは送らない
  assert.deepEqual(await onSchedule(env, fakeFetch), { skipped: true });
  assert.equal(calls.length, 0);

  // 作業中は送る．登録が切れた端末（410）は消す
  await handle(req("/work", { working: true }), env);
  const res = await onSchedule(env, fakeFetch);
  assert.deepEqual(res, { sent: 1, devices: 1 });
  assert.equal(calls.length, 2);
  const h = calls[0].init.headers;
  assert.match(h.Authorization, /^vapid t=/);
  assert.equal(h.TTL, "1800");
  assert.deepEqual(
    JSON.parse(kv.get("subs")).map((s) => s.endpoint),
    ["https://web.push.apple.com/phone"],
  );

  // 作業終了で止まる
  await handle(req("/work", { working: false }), env);
  assert.deepEqual(await onSchedule(env, fakeFetch), { skipped: true });
});

test("ほかのサイトからは呼べない（CORS を返さない）", async () => {
  const { handle } = await load("index.js");
  const { env } = makeEnv(await makeKeys());
  const r = await handle(
    new Request("https://x.workers.dev/work", {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example" },
    }),
    env,
  );
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), null);
});
