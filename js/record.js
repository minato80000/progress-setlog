// 記録ページ
// 時刻ごとの欄（写真1枚＋1〜2行の文），日付の切り替え，作業中の表示．

function build() {
  const box = $("#slots");
  box.textContent = "";
  rows = {};
  for (const k of keys(view)) {
    const el = document.createElement("div");
    el.className = "slot";
    el.innerHTML = `<div class="t">${+k}:00</div><div class="tc"></div><textarea id="s${k}" rows="2" maxlength="${MAXT}" placeholder="1〜2行で" aria-label="${+k}時から${+k + 1}時の記録"></textarea><div class="st"></div>`;
    const ta = el.querySelector("textarea"),
      st = el.querySelector(".st"),
      tc = el.querySelector(".tc");
    ta.addEventListener("input", () => {
      const d = view;
      dirty[k] = 1;
      clearTimeout(ta._t);
      ta._t = setTimeout(() => commit(d, k, ta, st), 900);
    });
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && ta.value.split("\n").length >= 2) e.preventDefault();
    });
    ta.addEventListener("blur", () => {
      if (dirty[k]) {
        clearTimeout(ta._t);
        commit(view, k, ta, st);
      }
    });
    tc.addEventListener("change", (e) => {
      if (e.target.type === "file") {
        const f = e.target.files[0];
        e.target.value = "";
        if (f) setPhoto(view, k, f, st);
      }
    });
    tc.addEventListener("click", (e) => {
      if (e.target.closest("button.th")) openOne(view, k);
    });
    box.append(el);
    rows[k] = { el, ta, st, tc, sig: null };
  }
  fill();
}
function fill() {
  const n = now();
  for (const k in rows) {
    const r = rows[k],
      h = +k,
      today = view === n.date;
    if (!dirty[k] && document.activeElement !== r.ta && r.ta.value !== val(view, k))
      r.ta.value = val(view, k);
    const id = pic(view, k),
      can = !!assets && mode === "db",
      sig = id + "|" + can;
    if (sig !== r.sig) {
      r.sig = sig;
      r.tc.innerHTML = id
        ? `<button class="th" aria-label="${h}時の記録を大きく見る"><img src="/_blob/${id}" alt=""></button>`
        : can
          ? `<label class="th" title="写真を貼る">${CAM}<input type="file" accept="image/*" aria-label="${h}時の枠に写真を貼る"></label>`
          : '<span class="th"></span>';
    }
    const ok = !!(r.ta.value || id);
    r.el.classList.toggle("has", ok);
    r.el.classList.toggle("now", today && h === n.h);
    r.el.classList.toggle("due", today && S.working && h === n.h - 1 && !ok);
    r.ta.disabled = mode === "wait";
  }
  hero();
}
function hero() {
  const n = now(),
    go = $("#go");
  $("#dayl").textContent = label(view);
  go.disabled = mode === "wait";
  go.classList.toggle("on", !!S.working);
  go.innerHTML = S.working
    ? `作業終了<small>${esc(dur(Date.now() - S.since))}</small>`
    : "作業開始";
  let t = S.working
    ? `<b>${esc(hm(S.since))}</b> から作業中．次の合図は <b>${(n.h + 1) % 24}:00</b>`
    : "作業を始めると，毎時ちょうどに合図します";
  const tot = worked(view);
  if (tot >= 60000) t += `<br>${view === n.date ? "今日" : "この日"}の作業 <b>${esc(dur(tot))}</b>`;
  $("#state").innerHTML = mode === "wait" ? "読み込み中…" : t;
}
function commit(d, k, ta, st) {
  const t = ta.value.trim().split("\n").slice(0, 2).join("\n").slice(0, MAXT);
  dirty[k] = 0;
  if (t === val(d, k)) return;
  save(d, { slots: { [k]: { t, at: Date.now() } } })
    .then(() => {
      if (rows[k]?.st === st) st.textContent = "";
    })
    .catch((e) => {
      st.textContent = "保存できませんでした．もう一度入力してみてください．";
      console.error(e);
    });
  changed();
}

/* 日付の切り替え */
function go(d) {
  if (d === view) return;
  for (const k in rows)
    if (dirty[k]) {
      clearTimeout(rows[k].ta._t);
      commit(view, k, rows[k].ta, rows[k].st);
    }
  view = d;
  watchDay();
  build();
}
$("#prev").onclick = () => go(shift(view, -1));
$("#next").onclick = () => go(shift(view, 1));
$("#dayl").onclick = () => go(now().date);
