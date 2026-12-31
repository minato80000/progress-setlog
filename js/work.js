// 作業開始・終了
// 丸いボタンで作業時間を記録する．

$("#go").onclick = async () => {
  if (mode === "wait") return;
  if (S.sound) unlock();
  const t = Date.now();
  if (!S.working) {
    S.working = true;
    S.since = t;
    const d = at(t).date;
    notified = d + "_" + at(t).h;
    hero();
    await saveSettings().catch(console.error);
    pushWork(true);
    save(d, { sessions: [...sess(d), { s: t }] }).catch(console.error);
  } else {
    const s = S.since,
      d = at(s).date;
    const ss = sess(d).map((x) => ({ ...x }));
    const i = ss.findIndex((x) => x.s === s);
    if (i >= 0) ss[i].e = t;
    else if (s) ss.push({ s, e: t });
    S.working = false;
    S.since = 0;
    hero();
    await saveSettings().catch(console.error);
    pushWork(false);
    if (s) save(d, { sessions: ss }).catch(console.error);
    const n = at(t);
    if (view !== n.date) go(n.date);
    const k = pad(n.h);
    if (!rows[k]) build();
    if (!has(n.date, k)) tell(k, "おつかれさまでした．最後の1時間を記録しましょう．");
  }
  changed();
};
