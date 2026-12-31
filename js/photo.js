// 写真
// 写真の縮小，アップロード，差し替え，保存容量の表示．

async function shrink(f) {
  try {
    const bmp = await createImageBitmap(f);
    const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82));
    if (b) return b;
  } catch {}
  if (/^image\/(png|jpeg|webp|gif)$/.test(f.type)) return f;
  throw { code: "unsupported_type" };
}
async function setPhoto(d, k, f, st) {
  if (!assets) return;
  const say = (m) => {
    if (st) st.textContent = m;
    else if (cur) $("#oTitle small").textContent = m;
  };
  say("写真を保存中…");
  try {
    const b = await shrink(f);
    const r = await assets.upload(b, { type: b.type || "image/jpeg" });
    const old = pics(d, k);
    await save(d, { slots: { [k]: { p: [r.id], at: Date.now() } } });
    say("");
    changed();
    for (const id of old) assets.delete(id).catch(() => {});
    usage();
  } catch (e) {
    console.error(e);
    say(
      e?.code === "quota_or_state"
        ? "写真の保存容量がいっぱいです．古い写真を削除すると入ります．"
        : e?.code === "unsupported_type"
          ? "この形式の写真は貼れません．JPEGやPNGでお試しください．"
          : "写真を保存できませんでした．",
    );
  }
}
function usage() {
  assets
    ?.list?.()
    .then((r) => {
      const u = r.usage;
      if (u?.maxBytes)
        $("#usage").textContent =
          `写真の保存容量：${(u.bytes / 1048576).toFixed(1)} MB ／ ${Math.round(u.maxBytes / 1048576)} MB（${u.files} 枚）`;
    })
    .catch(() => {});
}
