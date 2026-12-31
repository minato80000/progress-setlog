// 起動
// 画面を出し，保存先（アカウントか端末か）を決め，毎時のチェックを始める．最後に読み込む．

settingsUI();
build();
route();
setTimeout(
  () =>
    startLocal(
      "この端末だけに保存しています（アカウントの保存先につながらなかったため）．写真は貼れません．",
    ),
  9000,
);
(async () => {
  try {
    const [d, u] = await Promise.all([claude.use("db"), claude.use("user")]);
    const id = await u?.id?.();
    if (d && id && mode === "wait") {
      db = d;
      startDb(id);
    } else startLocal("この端末だけに保存しています．写真は貼れません．");
  } catch (e) {
    console.error(e);
    startLocal("この端末だけに保存しています．写真は貼れません．");
  }
})();
claude
  .use("assets")
  .then((a) => {
    assets = a;
    changed();
  })
  .catch(() => {});
initDesktop();
setInterval(tick, 20000);
tick();
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tick();
});
