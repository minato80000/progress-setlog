// サービスワーカー：ページを閉じていても通知を受け取って表示する．
// GitHub Pages などで公開したときだけ登録される（claude.ai のアーティファクトでは使えない）．

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// 日本時間の「何時」か
function jstHour(date = new Date()) {
  return (
    +new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tokyo",
      hour: "numeric",
      hourCycle: "h23",
    }).format(date) % 24
  );
}

// 通知の文．サーバから文が届けばそれを使い，空なら直前1時間の記録をうながす．
function pushBody(text, date = new Date()) {
  if (text) return text;
  const h = jstHour(date);
  return `${(h + 23) % 24}:00〜${h}:00 の記録の時間です．`;
}

self.addEventListener("push", (e) => {
  let text = "";
  try {
    text = e.data ? e.data.text() : "";
  } catch {}
  // iPhone（Safari）は，受け取った通知を必ず表示しないと許可が取り消される
  e.waitUntil(
    self.registration.showNotification("進捗セットログ", {
      body: pushBody(text),
      tag: "setlog-hourly",
      renotify: true,
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
    }),
  );
});

// 通知を押したら，開いている画面を前に出すか，新しく開く
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of list) if ("focus" in c) return c.focus();
      return self.clients.openWindow("./");
    })(),
  );
});

if (typeof module !== "undefined") module.exports = { jstHour, pushBody };
