// タイムライン
// 全部の記録を時系列で並べるページ．

let allSig = "";
function renderAll(scrollEnd) {
  const rs = recs(),
    sig = rs.map(({ d, k }) => d + k + val(d, k) + pic(d, k)).join("|");
  if (sig === allSig && !scrollEnd) return;
  allSig = sig;
  if (!rs.length) {
    $("#all").innerHTML = '<p class="empty">まだ記録はありません．</p>';
    return;
  }
  let h = "",
    last = "";
  for (const { d, k } of rs) {
    if (d !== last) {
      h += `<div class="day">${esc(label(d))}</div>`;
      last = d;
    }
    const id = pic(d, k),
      t = val(d, k);
    h += `<button class="it" data-d="${d}" data-k="${k}"><span class="h">${+k}:00</span>${id ? `<img src="/_blob/${id}" alt="" loading="lazy">` : ""}${t ? `<p>${esc(t)}</p>` : ""}</button>`;
  }
  $("#all").innerHTML = h;
  if (scrollEnd) requestAnimationFrame(() => scrollTo({ top: document.body.scrollHeight }));
}
$("#all").onclick = (e) => {
  const b = e.target.closest(".it");
  if (b) openOne(b.dataset.d, b.dataset.k);
};
