// 1件ずつ見るページ
// 全画面で1件を表示し，左右のタップ・スワイプ・矢印キーで前後へ移る．

function openOne(d, k) {
  cur = { d, k };
  $("#one").hidden = false;
  document.body.style.overflow = "hidden";
  renderOne();
  try {
    history.replaceState(null, "", `#r-${d}-${k}`);
  } catch {}
  $("#oNext").focus({ preventScroll: true });
}
function closeOne() {
  cur = null;
  $("#one").hidden = true;
  document.body.style.overflow = "";
  try {
    history.replaceState(
      null,
      "",
      page === "rec"
        ? location.pathname + location.search
        : "#" + { all: "timeline", set: "settings" }[page],
    );
  } catch {}
}
function renderOne() {
  if (!cur) return;
  const rs = recs(),
    i = rs.findIndex((r) => r.d === cur.d && r.k === cur.k),
    { d, k } = cur,
    id = pic(d, k),
    t = val(d, k);
  $("#oTitle").innerHTML =
    `${esc(label(d))} ${+k}:00<small>${i >= 0 ? `${i + 1} / ${rs.length}` : "記録がありません"}</small>`;
  const pk = id + "|" + (id ? "" : t);
  if ($("#oPic").dataset.k !== pk) {
    $("#oPic").dataset.k = pk;
    $("#oPic").innerHTML = id
      ? `<img src="/_blob/${id}" alt="">`
      : `<div class="noimg">${esc(t || "")}</div>`;
  }
  $("#oTxt").textContent = id ? t : "";
  $("#oTxt").hidden = !(id && t);
  $("#oPrev").disabled = i <= 0;
  $("#oNext").disabled = i < 0 || i >= rs.length - 1;
  const can = !!assets && mode === "db";
  $("#oRep").hidden = !can;
  $("#oDel").hidden = !(can && id);
  $("#oDel").textContent = "写真を削除";
  $("#oDel").dataset.arm = "";
}
function step(n) {
  if (!cur) return;
  const rs = recs(),
    i = rs.findIndex((r) => r.d === cur.d && r.k === cur.k),
    j = i + n;
  if (i < 0 || j < 0 || j >= rs.length) return;
  cur = { ...rs[j] };
  renderOne();
  try {
    history.replaceState(null, "", `#r-${cur.d}-${cur.k}`);
  } catch {}
}
$("#oPrev").onclick = () => step(-1);
$("#oNext").onclick = () => step(1);
$("#oClose").onclick = closeOne;
$("#oEdit").onclick = () => {
  const { d, k } = cur;
  closeOne();
  showPage("rec");
  go(d);
  if (!rows[k]) build();
  rows[k]?.el.scrollIntoView({ block: "center" });
  rows[k]?.ta.focus();
};
$("#oRep").addEventListener("change", (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (f && cur) setPhoto(cur.d, cur.k, f, null);
});
$("#oDel").onclick = async () => {
  const b = $("#oDel");
  if (!cur) return;
  if (!b.dataset.arm) {
    b.dataset.arm = "1";
    b.textContent = "もう一度押すと削除";
    return;
  }
  const { d, k } = cur,
    old = pics(d, k);
  try {
    await save(d, { slots: { [k]: { p: [], at: Date.now() } } });
    for (const id of old) await assets?.delete(id);
    changed();
    usage();
    if (!has(d, k)) {
      const rs = recs();
      rs.length
        ? ((cur = {
            ...rs[
              Math.min(
                rs.length - 1,
                rs.findIndex((r) => r.d + r.k > d + k) < 0
                  ? rs.length - 1
                  : rs.findIndex((r) => r.d + r.k > d + k),
              )
            ],
          }),
          renderOne())
        : closeOne();
    }
  } catch (e) {
    console.error(e);
    b.textContent = "削除できませんでした";
  }
};
let sx = null;
$("#one").addEventListener(
  "touchstart",
  (e) => {
    sx = e.touches[0].clientX;
  },
  { passive: true },
);
$("#one").addEventListener("touchend", (e) => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx;
  sx = null;
  if (Math.abs(dx) > 60) {
    e.preventDefault();
    step(dx < 0 ? 1 : -1);
  }
});
document.addEventListener("keydown", (e) => {
  if (!cur) return;
  if (e.key === "ArrowRight") step(1);
  else if (e.key === "ArrowLeft") step(-1);
  else if (e.key === "Escape") closeOne();
});
