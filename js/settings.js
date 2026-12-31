// 設定
// 記録欄を出す時間と，合図の音の設定．

function settingsUI() {
  const o = (a, b, sel) => {
    let h = "";
    for (let i = a; i <= b; i++)
      h += `<option value="${i}"${i === sel ? " selected" : ""}>${i}時</option>`;
    return h;
  };
  $("#sStart").innerHTML = o(0, 23, S.start);
  $("#sEnd").innerHTML = o(1, 24, S.end);
  $("#sSound").checked = !!S.sound;
}
$("#sStart").onchange = $("#sEnd").onchange = () => {
  let a = +$("#sStart").value,
    b = +$("#sEnd").value;
  if (b <= a) b = Math.min(24, a + 1);
  S.start = a;
  S.end = b;
  settingsUI();
  saveSettings();
  build();
};
$("#sSound").onchange = () => {
  S.sound = $("#sSound").checked;
  if (S.sound) unlock();
  saveSettings();
};
