// ページ切り替え
// 下のタブとURLの #timeline などに合わせて，表示するページを切り替える．

function showPage(p, fromHash) {
  page = p;
  $("#pRec").hidden = p !== "rec";
  $("#pAll").hidden = p !== "all";
  $("#pSet").hidden = p !== "set";
  for (const b of document.querySelectorAll("nav button"))
    (b.toggleAttribute("aria-current", b.dataset.p === p),
      b.dataset.p === p && b.setAttribute("aria-current", "page"));
  if (p === "all") renderAll(true);
  else scrollTo({ top: 0 });
  if (p === "set") usage();
  if (!fromHash)
    try {
      history.replaceState(
        null,
        "",
        p === "rec"
          ? location.pathname + location.search
          : "#" + { all: "timeline", set: "settings" }[p],
      );
    } catch {}
}
document.querySelector("nav").onclick = (e) => {
  const b = e.target.closest("button[data-p]");
  if (b) {
    if (cur) closeOne();
    showPage(b.dataset.p);
  }
};
function route() {
  const h = location.hash.slice(1),
    m = h.match(/^r-(\d{4}-\d\d-\d\d)-(\d\d)$/);
  if (m) {
    showPage("all", true);
    openOne(m[1], m[2]);
  } else {
    if (cur) closeOne();
    showPage(h === "timeline" ? "all" : h === "settings" ? "set" : "rec", true);
  }
}
addEventListener("hashchange", route);
