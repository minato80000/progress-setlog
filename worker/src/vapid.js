// VAPID（通知サーバの身分証明）の署名と，プッシュ通知の送信．
// 通知の中身は空で送り，表示する文はスマホ側の sw.js が作る（暗号化が要らず軽い）．

const enc = new TextEncoder();

export function b64uEncode(buf) {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64uDecode(s) {
  const p = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
}

// 公開鍵（65バイト）と秘密鍵（32バイト）から署名用の鍵を作る
async function signingKey(publicKey, privateKey) {
  const pub = b64uDecode(publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("VAPID_PUBLIC_KEY の形が違います");
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: b64uEncode(pub.slice(1, 33)),
    y: b64uEncode(pub.slice(33, 65)),
    d: privateKey,
    ext: true,
  };
  return crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, [
    "sign",
  ]);
}

// Authorization ヘッダ（vapid t=JWT, k=公開鍵）を作る
export async function vapidAuthorization(
  endpoint,
  { publicKey, privateKey, subject },
  now = Date.now(),
) {
  const header = b64uEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + 12 * 3600,
    sub: subject,
  };
  const payload = b64uEncode(enc.encode(JSON.stringify(claims)));
  const key = await signingKey(publicKey, privateKey);
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    enc.encode(`${header}.${payload}`),
  );
  return `vapid t=${header}.${payload}.${b64uEncode(sig)}, k=${publicKey}`;
}

// 1台に通知を送る．結果のステータスを返す（404/410 はその端末の登録が切れている）
export async function sendPush(endpoint, vapid, fetchImpl = fetch) {
  const res = await fetchImpl(endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidAuthorization(endpoint, vapid),
      TTL: "1800",
      Urgency: "high",
      Topic: "setlog-hourly",
      "Content-Length": "0",
    },
  });
  return res.status;
}
