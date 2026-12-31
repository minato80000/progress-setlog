// VAPID の鍵を1組作る：node worker/scripts/gen-vapid.mjs
// 公開鍵は js/config.js と worker/wrangler.toml に書く．
// 秘密鍵はファイルに書かず `npx wrangler secret put VAPID_PRIVATE_KEY` で登録する．

const b64u = (buf) =>
  Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
  "sign",
  "verify",
]);
const pub = await crypto.subtle.exportKey("raw", kp.publicKey);
const { d } = await crypto.subtle.exportKey("jwk", kp.privateKey);

console.log("公開鍵（VAPID_PUBLIC_KEY）:");
console.log(b64u(pub));
console.log("");
console.log("秘密鍵（VAPID_PRIVATE_KEY，人に見せない・コミットしない）:");
console.log(d);
