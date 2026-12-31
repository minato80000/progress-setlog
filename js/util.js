// 共通の道具
// 日付・時刻の計算，HTMLの書き出し，アイコンなど．どのファイルからも使う．

const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const pad = (n) => String(n).padStart(2, "0");
const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const at = (ms) => {
  const p = {};
  for (const x of fmt.formatToParts(new Date(ms))) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, h: +p.hour % 24, m: +p.minute };
};
const now = () => at(Date.now());
const hm = (ms) => {
  const a = at(ms);
  return `${a.h}:${pad(a.m)}`;
};
const dur = (ms) => {
  const m = Math.max(0, Math.round(ms / 60000));
  return m < 60 ? `${m}分` : `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + "分" : ""}`;
};
const shift = (d, n) => {
  const [y, m, dd] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd + n)).toISOString().slice(0, 10);
};
const WD = "日月火水木金土";
const label = (d) => {
  const [y, m, dd] = d.split("-").map(Number);
  return `${m}月${dd}日（${WD[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]}）`;
};
/* カメラのアイコン */
const CAM =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

/* claude.ai のアーティファクトの中で動いているか．外（GitHub Pages など）では claude.use が無い． */
const IN_CLAUDE = !!(window.claude && window.claude.use);
const cuse = (name) => (IN_CLAUDE ? window.claude.use(name) : Promise.resolve(null));
