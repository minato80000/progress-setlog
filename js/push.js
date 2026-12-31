// スマホやPCへのプッシュ通知（ページを閉じていても届く）
// GitHub Pages などで公開したときに使う．通知サーバ（worker/）に端末を登録し，
// 作業開始・終了を伝えると，作業中だけ毎時ちょうどに通知が届く．

const PUSH_TOKEN_KEY = "setlog.pushToken";
let swReg = null;

const pushSupported = () =>
  !IN_CLAUDE && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const pushConfigured = () => !!(PUSH_SERVER && VAPID_PUBLIC_KEY);
const pushToken = () => {
  try {
    return localStorage.getItem(PUSH_TOKEN_KEY) || "";
  } catch {
    return "";
  }
};
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isStandalone = () =>
  navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

function b64uToBytes(s) {
  const p = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
}

async function pushCall(path, body) {
  const t = pushToken();
  if (!pushConfigured() || !t) return null;
  const r = await fetch(PUSH_SERVER.replace(/\/$/, "") + path, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + t },
    body: JSON.stringify(body || {}),
  });
  if (r.status === 401) throw new Error("合言葉が違います");
  if (!r.ok) throw new Error("通知サーバの応答: " + r.status);
  return r.json();
}

// 作業開始・終了を通知サーバに伝える（設定していなければ何もしない）
function pushWork(working) {
  if (!pushSupported() || !pushConfigured() || !pushToken()) return;
  pushCall("/work", { working: !!working }).catch((e) => console.error(e));
}

function pushNote(text) {
  $("#pNote").textContent = text;
}

// 「この端末で通知を受け取る」．iPhoneでは押した直後に登録しないと許可を求められない．
function enablePush() {
  const t = $("#pToken").value.trim();
  if (!t) return pushNote("合言葉を入れてください．");
  try {
    localStorage.setItem(PUSH_TOKEN_KEY, t);
  } catch {}
  if (!swReg) return pushNote("準備中です．少し待ってからもう一度押してください．");
  pushNote("登録しています…");
  swReg.pushManager
    .subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(VAPID_PUBLIC_KEY) })
    .then((sub) => pushCall("/subscribe", { subscription: sub.toJSON() }))
    .then(() => pushCall("/work", { working: !!S.working }))
    .then(() => pushNote("この端末で通知を受け取ります．作業中は毎時ちょうどに届きます．"))
    .catch((e) => {
      console.error(e);
      pushNote(
        Notification.permission === "denied"
          ? "通知が許可されていません．端末の設定でこのアプリの通知を許可してください．"
          : "登録できませんでした（" + (e.message || e) + "）．",
      );
    });
}

function testPush() {
  pushNote("テスト通知を送っています…");
  pushCall("/test", {})
    .then((r) =>
      pushNote(r ? `テスト通知を ${r.sent} 台に送りました．` : "合言葉を入れてください．"),
    )
    .catch((e) => pushNote("送れませんでした（" + (e.message || e) + "）．"));
}

function initPush() {
  if (!pushSupported()) return;
  $("#pushBox").hidden = false;
  $("#pToken").value = pushToken();
  $("#pOn").onclick = enablePush;
  $("#pTest").onclick = testPush;
  if (!pushConfigured())
    pushNote("通知サーバの設定がまだです（js/config.js に通知サーバのURLと公開鍵を書く）．");
  else if (isIOS() && !isStandalone())
    pushNote(
      "iPhoneでは，共有ボタンから「ホーム画面に追加」し，ホーム画面のアイコンから開いてください．",
    );
  navigator.serviceWorker
    .register("sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then((r) => {
      swReg = r;
    })
    .catch((e) => console.error(e));
}
