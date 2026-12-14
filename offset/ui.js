import { maps, mapID } from "./maps.js";
import { kits, guns } from "./game.js";
import { prefs, padNames, keyName, save, bind, defaults } from "./input.js";
export const $ = (s) => document.querySelector(s),
  panel = $("#panel");
export let selected = Number(localStorage.offsetKit) || 0,
  room = "",
  capture = null,
  section = "",
  padMode = false;
let toastTimer;
export function toast(s) {
  $("#toast").hidden = false;
  $("#toast").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 2500);
}
const icons = [
  "M2 5h7l6 7-6 7H2l6-7ZM12 5l6 7-6 7m5-14 6 7-6 7",
  "M4 13l8-9 8 9M4 20l8-9 8 9",
  "M12 2 3 6v6q1 6 9 10 8-4 9-10V6ZM8 12h8m-4-4v8",
];
export function glyph(i) {
  return (
    '<svg class="glyph" viewBox="0 0 24 24"><path d="' + icons[i] + '"/></svg>'
  );
}
function profile(i) {
  const shapes = [
    "M2 28l33-5 11 4h10v-8h19l6-5h28l5 6h46v4h14v7h23v6h-23v4h-54l-8 6-19-1-11-3H54L42 35 8 48H2Z M83 47h24l6 17-19 3Z M56 44h13l-6 19H49Z M76 11l4-8h26l4 8Z",
    "M17 31l30-3 8-5h19l6-7h64l13 9v6h25v10h-33l-6 6H96l-4 7H70L57 41 19 51Z M82 13l7-9h23l6 9Z M105 49h23l5 17h-24Z M65 49l14 6-3 10H61Z M140 48h7l2 10h-9Z",
    "M0 27h44l11-6h66l10 5h41v-3h26v12h-26v-3h-41l-10 5h-21l-9 6H55L42 36 2 48H0Z M62 18v-5H51V3h12l5 3h29l5-4h12v12h-11l-4-2H85v6Z M55 44h12l-6 17H47Z M75 46h17l4 13H78Z M119 40h7l18 17h-6Z",
  ];
  return (
    '<svg class="gun" viewBox="0 0 200 70"><path fill="currentColor" fill-rule="evenodd" d="' +
    shapes[i] +
    ' M78 28h25v3H78Z M113 27h4v5h-4Z M121 27h4v5h-4Z M129 27h4v5h-4Z"/></svg>'
  );
}
export function select(i) {
  selected = (i + 3) % 3;
  localStorage.offsetKit = selected;
  $("#pick em").textContent = "0" + (selected + 1);
  $("#cards").innerHTML = kits
    .map(
      (k, j) =>
        '<button data-kit="' +
        j +
        '" aria-pressed="' +
        (j === selected) +
        '" class="card ' +
        (j === selected ? "selected" : "") +
        '"><span class="num">0' +
        (j + 1) +
        "</span>" +
        profile(j) +
        '<div class="info"><b>' +
        k.name +
        "</b><span>" +
        k.type +
        " · " +
        k.skill +
        "</span></div>" +
        glyph(j) +
        "</button>",
    )
    .join("");
  $(".unit strong").textContent = guns[selected].name.split(" ")[0];
  $(".unit small").textContent = "RUNNER  //  0" + (selected + 1);
  $("#cards")
    .querySelectorAll("button")
    .forEach((b) => (b.onclick = () => select(+b.dataset.kit)));
}
export function hints(pad) {
  padMode = pad;
  $("#hints").innerHTML = (
    pad
      ? ["View", "地图", "↑ ↓", "切换配装", "A / ×", "部署", "MENU", "设置"]
      : ["M", "地图", "1 2 3", "切换配装", "ENTER", "确认部署", "ESC", "设置"]
  )
    .map((s, i) => (i % 2 ? "<span>" + s + "</span>" : "<kbd>" + s + "</kbd>"))
    .join("");
  $("#start kbd").textContent = pad ? "A / ×" : "ENTER";
}
export function audioIcon() {
  $("#audio").innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3Z M' +
    (prefs.volume ? "15 8q4 4 0 8M18 5q7 7 0 14" : "16 9l6 6M22 9l-6 6") +
    '"/></svg>';
}
export function close() {
  capture = null;
  section = "";
  panel.close();
}
export function modal(id, title, html, back = close) {
  capture = null;
  section = id;
  panel.innerHTML =
    '<button class="close" aria-label="返回">×</button><h2>' +
    title +
    "</h2>" +
    html;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  panel.querySelector(".close").onclick = back;
  panel.oncancel = (e) => {
    e.preventDefault();
    if (capture) cancelBind();
    else back();
  };
  const focus = panel.querySelector(".primary, input, button:not(.close)");
  focus?.focus({ preventScroll: true });
}
function cancelBind() {
  if (capture) {
    capture.el.textContent = capture.label;
    capture = null;
  }
}
export function captureKey(device, value) {
  if (!capture || capture.slot !== device) return;
  if (value === "Escape" || value === 9) return cancelBind();
  if (value >= 16) return;
  const { name, slot } = capture;
  bind(name, slot, value);
  capture = null;
  drawKeys();
}
function drawKeys() {
  $("#binds").innerHTML =
    '<div class="binding"><strong>操作</strong><strong>键盘 / 鼠标</strong><strong>手柄</strong></div>' +
    Object.entries(prefs.keys)
      .map(
        ([name, [title, key, pad]]) =>
          '<div class="binding">' +
          title +
          '<button data-key="' +
          name +
          '">' +
          keyName(key) +
          "</button>" +
          (pad == null
            ? "<span>左摇杆</span>"
            : '<button data-key="' +
              name +
              '" data-pad="1">' +
              padNames[pad] +
              "</button>") +
          "</div>",
      )
      .join("");
  for (const el of panel.querySelectorAll("[data-key]"))
    el.onclick = () => {
      cancelBind();
      capture = {
        name: el.dataset.key,
        slot: el.dataset.pad ? 2 : 1,
        el,
        label: el.textContent,
      };
      el.textContent = "请按键…";
    };
}
export function settings(back = close) {
  const rows = [
    ["mouse", "鼠标灵敏度", 0.1, 3, 0.05],
    ["stick", "摇杆灵敏度", 0.2, 3, 0.05],
    ["adsScale", "开镜灵敏度倍率", 0.25, 1.8, 0.05],
    ["deadzone", "摇杆死区", 0.03, 0.3, 0.01],
    ["response", "摇杆曲线强度", 0, 1, 0.05],
    ["assist", "手柄辅助瞄准", 0, 1, 0.05],
    ["fov", "视野角度", 65, 105, 1],
    ["volume", "音量", 0, 1, 0.05],
  ];
  modal(
    "settings",
    "操作设置 <small>/ INPUT</small>",
    rows
      .map(
        ([k, n, min, max, step]) =>
          "<label>" +
          n +
          '<input type="range" id="' +
          k +
          '" min="' +
          min +
          '" max="' +
          max +
          '" step="' +
          step +
          '" value="' +
          prefs[k] +
          '"><output></output></label>',
      )
      .join("") +
      '<label>反转垂直视角<input type="checkbox" id="invert" ' +
      (prefs.invert ? "checked" : "") +
      '></label><label>手柄大幅推杆自动疾跑<input type="checkbox" id="auto" ' +
      (prefs.auto ? "checked" : "") +
      '></label><p>点击按键后重新绑定，冲突时交换。Esc 或 Menu 取消。疾跑时按蹲伏滑铲，贴近矮墙时按跳跃攀越。</p><div id="binds"></div><div class="row"><button id="reset">恢复默认</button><button class="primary">完成</button></div>',
    back,
  );
  for (const [k] of rows) {
    const el = $("#" + k);
    el.oninput = () => {
      prefs[k] = +el.value;
      el.nextElementSibling.textContent =
        k === "fov" ? el.value + "°" : Math.round(+el.value * 100) + "%";
      audioIcon();
      save();
    };
    el.oninput();
  }
  $("#invert").onchange = (e) => {
    prefs.invert = e.target.checked;
    save();
  };
  $("#auto").onchange = (e) => {
    prefs.auto = e.target.checked;
    save();
  };
  drawKeys();
  $("#reset").onclick = () => {
    Object.assign(prefs, defaults());
    save();
    settings(back);
  };
  panel.querySelector(".primary").onclick = back;
}
export function network() {
  modal(
    "network",
    "比赛模式 <small>/ SESSION</small>",
    '<p>本地对战由 7 名电脑选手陪练。联机时在同一服务器输入相同房间码，最多 8 人，电脑自动补位。</p><div class="row"><input type="text" placeholder="4–10 位字母或数字" maxlength="10" id="roomname"><button class="primary">使用房间</button></div><p id="err"></p><div class="row"><button id="random">生成房间码</button><button id="solo">本地对战</button></div>',
  );
  $("#roomname").value = room;
  $("#random").onclick = () =>
    ($("#roomname").value = Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase());
  const choose = (name) => {
    room = name;
    $("#network").textContent = room ? "房间 " + room : "本地对战";
    close();
  };
  $("#solo").onclick = () => choose("");
  panel.querySelector(".primary").onclick = () => {
    const name = $("#roomname").value.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,10}$/.test(name))
      $("#err").textContent = "请输入 4–10 位英文字母或数字";
    else choose(name);
  };
}
export function history() {
  return JSON.parse(localStorage.offsetHistory || "[]");
}
export function record() {
  const past = history();
  const total = (k) => past.reduce((a, r) => a + r[k], 0);
  modal(
    "record",
    "对局战绩 <small>/ LOCAL</small>",
    '<div class="stats">' +
      [
        ["完赛", past.length],
        ["胜场", total("win")],
        ["击败", total("kills")],
        ["助攻", total("assists")],
      ]
        .map(([k, n]) => "<div>" + k + "<strong>" + n + "</strong></div>")
        .join("") +
      "</div>" +
      (past.length
        ? "<p>最近完成的对局（保留 30 场）</p><table><tr><th>日期</th><th>比分</th><th>击败</th><th>阵亡</th><th>伤害</th></tr>" +
          past
            .map(
              (r) =>
                "<tr><td>" +
                new Date(+r.time).toLocaleDateString() +
                " · " +
                maps[mapID(r.map)].name +
                "</td><td>" +
                Number(r.a) +
                " / " +
                Number(r.b) +
                "</td><td>" +
                Number(r.kills) +
                "</td><td>" +
                Number(r.deaths) +
                "</td><td>" +
                Number(r.damage) +
                "</td></tr>",
            )
            .join("") +
          "</table>"
        : "<p>尚未完赛。打完第一场团队死斗后，战绩会保存在此浏览器中。</p>"),
  );
}
$("#settings").onclick = () => settings();
$("#record").onclick = record;
$("#home").onclick = close;
$("#network").onclick = network;
$("#screen").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement
        .requestFullscreen()
        .catch(() => toast("浏览器无法全屏"));
$("#audio").onclick = () => {
  prefs.volume = prefs.volume ? 0 : 0.55;
  audioIcon();
  save();
};
select(selected);
hints(false);
audioIcon();
$("#network").textContent = "本地对战";

export let mapChoice = mapID(Number(localStorage.offsetMap));
export function showMap(id) {
  $("#mapChoice").textContent = maps[id].name;
}
export function mapMenu() {
  modal(
    "maps",
    "选择地图 <small>/ SELECT ARENA</small>",
    '<div class="mapGrid">' +
      maps
        .map(
          ({ id, name, code, note }) =>
            '<button data-map="' +
            id +
            '" aria-pressed="' +
            (mapChoice === id) +
            '"><img src="offset/map' +
            id +
            '.jpg" alt=""><small>0' +
            (id + 1) +
            " / " +
            code +
            "</small><b>" +
            name +
            "</b><span>" +
            note +
            "</span></button>",
        )
        .join("") +
      "</div><p>联机时由首位进入房间的玩家选择地图，后加入的玩家自动跟随。</p>",
  );
  for (const b of panel.querySelectorAll("[data-map]")) {
    b.onclick = () => {
      mapChoice = Number(b.dataset.map);
      localStorage.offsetMap = mapChoice;
      showMap(mapChoice);
      close();
      $("#start").focus({ preventScroll: true });
    };
    if (+b.dataset.map === mapChoice) b.focus();
  }
}
$("#mapChoice").onclick = mapMenu;
showMap(mapChoice);
