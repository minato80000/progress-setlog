// 進捗セットログの通知サーバ（Cloudflare Workers）
// - 端末の登録（/subscribe）と，作業中かどうか（/work）を KV に保存する．
// - 毎時ちょうど（wrangler.toml の cron）に，作業中なら登録した全端末へ通知を送る．
// 秘密の値（APP_TOKEN と VAPID_PRIVATE_KEY）は `wrangler secret put` で登録し，ファイルには書かない．

import { sendPush } from "./vapid.js";

const MAX_DEVICES = 10;

function corsHeaders(req, env) {
  const origin = req.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!allowed.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(body, status, cors) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...cors },
  });
}

// 合言葉を比べる（長さと中身を，かかる時間が変わらない形で）
export function sameToken(given, expected) {
  if (!given || !expected) return false;
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] || 0) ^ (b[i] || 0);
  return diff === 0;
}

const vapidOf = (env) => ({
  publicKey: env.VAPID_PUBLIC_KEY,
  privateKey: env.VAPID_PRIVATE_KEY,
  subject: env.VAPID_SUBJECT,
});

async function readJSON(env, key, fallback) {
  const v = await env.SETLOG.get(key, "json");
  return v ?? fallback;
}

// 登録した全端末に送る．登録が切れた端末は消す．
export async function notifyAll(env, fetchImpl = fetch) {
  const subs = await readJSON(env, "subs", []);
  let sent = 0;
  const keep = [];
  for (const s of subs) {
    let status = 0;
    try {
      status = await sendPush(s.endpoint, vapidOf(env), fetchImpl);
    } catch (e) {
      console.error("push failed", e);
    }
    if (status === 404 || status === 410) continue;
    keep.push(s);
    if (status >= 200 && status < 300) sent++;
  }
  if (keep.length !== subs.length) await env.SETLOG.put("subs", JSON.stringify(keep));
  return { sent, devices: keep.length };
}

export async function handle(req, env, fetchImpl = fetch) {
  const cors = corsHeaders(req, env);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const url = new URL(req.url);
  if (req.method === "GET" && url.pathname === "/") return json({ ok: true }, 200, cors);
  if (req.method !== "POST") return json({ error: "method" }, 405, cors);
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!sameToken(token, env.APP_TOKEN)) return json({ error: "unauthorized" }, 401, cors);

  let body = {};
  try {
    body = await req.json();
  } catch {}

  if (url.pathname === "/subscribe") {
    const sub = body.subscription;
    if (!sub || typeof sub.endpoint !== "string" || !sub.endpoint.startsWith("https://"))
      return json({ error: "bad subscription" }, 400, cors);
    const subs = (await readJSON(env, "subs", [])).filter((s) => s.endpoint !== sub.endpoint);
    subs.push({ endpoint: sub.endpoint, at: Date.now() });
    await env.SETLOG.put("subs", JSON.stringify(subs.slice(-MAX_DEVICES)));
    return json({ ok: true, devices: Math.min(subs.length, MAX_DEVICES) }, 200, cors);
  }
  if (url.pathname === "/unsubscribe") {
    const subs = (await readJSON(env, "subs", [])).filter((s) => s.endpoint !== body.endpoint);
    await env.SETLOG.put("subs", JSON.stringify(subs));
    return json({ ok: true, devices: subs.length }, 200, cors);
  }
  if (url.pathname === "/work") {
    const state = { working: body.working === true, at: Date.now() };
    await env.SETLOG.put("state", JSON.stringify(state));
    return json({ ok: true, ...state }, 200, cors);
  }
  if (url.pathname === "/test") {
    return json({ ok: true, ...(await notifyAll(env, fetchImpl)) }, 200, cors);
  }
  return json({ error: "not found" }, 404, cors);
}

export async function onSchedule(env, fetchImpl = fetch) {
  const state = await readJSON(env, "state", { working: false });
  if (!state.working) return { skipped: true };
  return notifyAll(env, fetchImpl);
}

export default {
  fetch: (req, env) => handle(req, env),
  scheduled: (event, env, ctx) => ctx.waitUntil(onSchedule(env)),
};
