// 合図と通知
// 作業中に毎時ちょうど知らせる仕組み（画面の帯，音，ブラウザ通知，PCアプリの通知）．

function unlock() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume?.();
  } catch {}
}
function chime() {
  if (!audio) return;
  try {
    const t = audio.currentTime;
    [880, 1320].forEach((f, i) => {
      const o = audio.createOscillator(),
        g = audio.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.25);
      g.gain.linearRampToValueAtTime(0.25, t + i * 0.25 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.25 + 0.6);
      o.connect(g).connect(audio.destination);
      o.start(t + i * 0.25);
      o.stop(t + i * 0.25 + 0.65);
    });
  } catch {}
}
$("#tSound").onclick = () => {
  unlock();
  chime();
};
$("#tNotif").onclick = () => {
  const n = $("#notifNote"),
    no = "この画面ではブラウザ通知が使えません．合図は画面の表示と音で出します．";
  if (!("Notification" in window)) {
    n.textContent = no;
    return;
  }
  let p;
  try {
    p = Notification.requestPermission();
  } catch {
    n.textContent = no;
    return;
  }
  Promise.resolve(p)
    .then((r) => {
      if (r === "granted") {
        try {
          new Notification("進捗セットログ", { body: "通知のテストです．" });
          n.textContent =
            "通知を出しました．ページを開いている間は，作業中の合図も通知で届きます．";
        } catch {
          n.textContent = no;
        }
      } else n.textContent = no;
    })
    .catch(() => {
      n.textContent = no;
    });
};
function tell(k, msg) {
  $("#btext").textContent = msg || `${+k}:00〜${+k + 1}:00 の記録の時間です．`;
  $("#banner").classList.add("show");
  $("#bgo").onclick = () => {
    $("#banner").classList.remove("show");
    if (cur) closeOne();
    showPage("rec");
    go(now().date);
    if (!rows[k]) build();
    const r = rows[k];
    r?.el.scrollIntoView({ block: "center" });
    r?.ta.focus();
  };
  if (S.sound) chime();
  const body = msg || `${+k}時〜${+k + 1}時の記録の時間です．`;
  try {
    if (window.Notification?.permission === "granted") new Notification("進捗セットログ", { body });
  } catch {}
  desk?.notification?.show({ body }).catch(() => {});
}
$("#bx").onclick = () => $("#banner").classList.remove("show");
function tick() {
  const n = now();
  if (n.date !== lastToday) {
    if (view === lastToday) go(n.date);
    lastToday = n.date;
  }
  const tag = n.date + "_" + n.h;
  if (mode !== "wait" && S.working && n.m < 10 && notified !== tag) {
    notified = tag;
    const k = pad((n.h + 23) % 24),
      d = n.h === 0 ? shift(n.date, -1) : n.date;
    if (!has(d, k)) {
      if (d === view && !rows[k]) build();
      tell(k);
    }
  }
  if (
    S.working &&
    keys(view).join() !== Object.keys(rows).sort().join() &&
    !Object.values(dirty).some(Boolean)
  )
    build();
  fill();
}

/* PCアプリ（Claudeデスクトップアプリ）の通知 */
function initDesktop() {
  claude
    .use("desktop")
    .then(async (x) => {
      desk = x;
      const b = $("#desk"),
        n = $("#deskNote");
      if (x?.notification) {
        try {
          const c = document.createElement("canvas");
          c.width = c.height = 256;
          const g = c.getContext("2d");
          g.fillStyle = "#bfe3ee";
          g.fillRect(0, 0, 256, 256);
          g.fillStyle = "#d6127e";
          g.beginPath();
          g.arc(128, 128, 80, 0, 7);
          g.fill();
          x.app?.dock?.setIcon(c.toDataURL("image/png")).catch(() => {});
        } catch {}
        const st = await x.permissions?.state("notifications").catch(() => null);
        n.hidden = false;
        if (st === "granted")
          n.textContent =
            "PCアプリの通知は有効です．アプリを開いている間は，作業中の合図がPCの通知で届きます．";
        else {
          b.hidden = false;
          b.textContent = "PCの通知を有効にする";
          n.textContent = "有効にすると，アプリを開いている間は作業中の合図がPCの通知で届きます．";
          b.onclick = () =>
            x.permissions
              .request(["notifications"])
              .then((r) => {
                n.textContent =
                  r.notifications === "granted"
                    ? "PCの通知を有効にしました．"
                    : "PCの通知は有効になりませんでした．";
                if (r.notifications === "granted") b.hidden = true;
              })
              .catch(() => {});
        }
        return;
      }
      const s = await x?.install?.state().catch(() => null);
      if (s === "available" || (s === "installed" && x.install.open)) {
        b.hidden = false;
        n.hidden = false;
        b.textContent = s === "installed" ? "PCアプリを開く" : "PCアプリとして入れる";
        n.textContent =
          "PCアプリにすると，アプリを開いている間は作業中の合図がPCの通知で届きます．";
        b.onclick = () => x.install[s === "installed" ? "open" : "request"]().catch(() => {});
      }
    })
    .catch(() => {});
}
