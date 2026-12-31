// データと保存
// 設定や記録の持ち方，アカウント（db）とこの端末（localStorage）への保存，読み込み．

const DEF = { start: 9, end: 22, sound: false, working: false, since: 0 };
const MAXT = 80,
  H = 3600000,
  LKEY = "setlog.v1";
let S = { ...DEF },
  days = {},
  view = now().date,
  lastToday = view,
  mode = "wait",
  db = null,
  col = null,
  setRef = null,
  unDay = null,
  known = {},
  q = {},
  rows = {},
  dirty = {},
  audio = null,
  desk = null,
  assets = null,
  notified = "",
  page = "rec",
  cur = null;
const lread = () => {
  try {
    return JSON.parse(localStorage.getItem(LKEY) || "{}");
  } catch {
    return {};
  }
};
const lwrite = (o) => {
  try {
    localStorage.setItem(LKEY, JSON.stringify(o));
  } catch {}
};
const sl = (d, k) => days[d]?.slots?.[k] || {};
const val = (d, k) => (typeof sl(d, k).t === "string" ? sl(d, k).t : "");
const pics = (d, k) =>
  Array.isArray(sl(d, k).p)
    ? sl(d, k).p.filter((x) => typeof x === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(x))
    : [];
const pic = (d, k) => pics(d, k).slice(-1)[0] || "";
const has = (d, k) => !!(val(d, k) || pic(d, k));
const sess = (d) =>
  (Array.isArray(days[d]?.sessions) ? days[d].sessions : []).filter(
    (s) => typeof s?.s === "number",
  );
const endOf = (s) => s.e || (S.working && s.s === S.since ? Date.now() : s.s);
function workedHours(d) {
  const out = new Set();
  for (const s of sess(d)) {
    const e = endOf(s);
    for (let t = s.s - (s.s % H); t <= e; t += H) {
      const a = at(t);
      if (a.date === d) out.add(pad(a.h));
    }
  }
  return out;
}
function keys(d) {
  const k = new Set();
  for (let h = S.start; h < S.end; h++) k.add(pad(h));
  for (const x of Object.keys(days[d]?.slots || {})) if (has(d, x)) k.add(x);
  for (const x of workedHours(d)) k.add(x);
  return [...k].sort();
}
const worked = (d) => sess(d).reduce((a, s) => a + endOf(s) - s.s, 0);
const recs = () => {
  const o = [];
  for (const d of Object.keys(days).sort())
    for (const k of Object.keys(days[d]?.slots || {}).sort()) if (has(d, k)) o.push({ d, k });
  return o;
};

function merge(t, p) {
  for (const k in p) {
    const v = p[k];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      if (!t[k] || typeof t[k] !== "object" || Array.isArray(t[k])) t[k] = {};
      merge(t[k], v);
    } else t[k] = v;
  }
  return t;
}
function save(d, patch) {
  days[d] = merge(structuredClone(days[d] || { date: d, slots: {} }), structuredClone(patch));
  if (mode !== "db") {
    const o = lread();
    o.days ??= {};
    o.days[d] = days[d];
    lwrite(o);
    return Promise.resolve();
  }
  const ref = col.doc(d);
  const once = () =>
    (known[d] ? ref.update(patch) : Promise.reject({ code: "invalid_argument" })).catch((e) => {
      if (e?.code === "invalid_argument" && !known[d])
        return ref.set({ ...structuredClone(days[d]), date: d }).then(() => {
          known[d] = 1;
        });
      throw e;
    });
  return (q[d] = (q[d] || Promise.resolve())
    .catch(() => {})
    .then(() =>
      once().catch((e) => {
        if (e?.code === "unavailable")
          return new Promise((r) => setTimeout(r, 600 + Math.random() * 800)).then(once);
        throw e;
      }),
    ));
}
function saveSettings() {
  if (mode === "db" && setRef)
    return (setRef._q = (setRef._q || Promise.resolve())
      .catch(() => {})
      .then(() => setRef.set({ ...S })));
  const o = lread();
  o.settings = { ...S };
  lwrite(o);
  return Promise.resolve();
}
function changed() {
  fill();
  if (page === "all") renderAll();
  if (cur) renderOne();
}

function watchDay() {
  if (mode !== "db") return;
  unDay?.();
  const d = view;
  unDay = col.doc(d).onSnapshot(
    (s) => {
      if (s.exists) {
        known[d] = 1;
        days[d] = structuredClone(s.data());
      } else if (!s.metadata.fromCache) known[d] = 0;
      changed();
    },
    (e) => console.error(e),
  );
}
function startLocal(why) {
  if (mode !== "wait") return;
  mode = "local";
  const o = lread();
  S = { ...DEF, ...(o.settings || {}) };
  days = o.days || {};
  for (const d in days) days[d].date = d;
  $("#where").textContent = why;
  settingsUI();
  build();
  changed();
}
function startDb(id) {
  mode = "db";
  setRef = db.collection("data/users/" + id).doc("settings");
  col = db.doc("data/users/" + id + "/log").collection("days");
  $("#where").textContent = "読み込み中…";
  const slow = setTimeout(() => {
    $("#where").textContent = "保存先にまだつながりません．表示が古い場合があります．";
  }, 10000);
  let migrated = false;
  setRef.onSnapshot(
    (s) => {
      if (s.exists) {
        const n = { ...DEF, ...s.data() };
        const ch = n.start !== S.start || n.end !== S.end;
        S = n;
        settingsUI();
        if (ch) build();
        else fill();
      }
    },
    (e) => console.error(e),
  );
  col
    .orderBy("date", "desc")
    .limit(400)
    .onSnapshot(
      (snap) => {
        for (const c of snap.docChanges()) {
          const d = c.doc.id;
          if (c.type === "removed") {
            if (d !== view) delete days[d];
          } else {
            known[d] = 1;
            days[d] = structuredClone(c.doc.data());
          }
        }
        if (!snap.metadata.fromCache) {
          clearTimeout(slow);
          $("#where").textContent =
            "アカウントに保存しています．スマホとPCで同じ記録が見られます．";
          if (!migrated) {
            migrated = true;
            migrate();
          }
        }
        changed();
      },
      (e) => {
        clearTimeout(slow);
        $("#where").textContent = "保存先とのつながりが切れました．ページを開き直してください．";
        console.error(e);
      },
    );
  watchDay();
  settingsUI();
  build();
}
function migrate() {
  const o = lread();
  if (!o.days) return;
  const jobs = [];
  for (const d in o.days)
    for (const k in o.days[d].slots || {}) {
      const v = o.days[d].slots[k];
      if (v?.t && (!val(d, k) || (sl(d, k).at || 0) < (v.at || 0)))
        jobs.push(save(d, { slots: { [k]: { t: v.t, at: v.at || Date.now() } } }));
    }
  Promise.allSettled(jobs).then((r) => {
    if (r.every((x) => x.status === "fulfilled")) {
      delete o.days;
      lwrite(o);
    }
    changed();
  });
}
