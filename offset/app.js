import { maps } from "./maps.js";
import { world, step, spawn, assist, clamp, gun, travel } from "./game.js";
import { prefs, axes } from "./input.js";
import * as ui from "./ui.js";
import { hud, ranking } from "./hud.js";
import { enable, tone, sound, footsteps } from "./audio.js";
import { createView } from "./view.js";
const { $, panel, close, toast, modal } = ui;
const canvas = $("#arena"),
  overlay = hud($("#hud")),
  lobby = $("#lobby"),
  start = $("#start");
let view,
  w,
  id = 0,
  mode = "lobby",
  ws,
  previous = performance.now(),
  budget = 0;
let yaw = 0,
  pitch = 0,
  stick = [0, 0],
  look = [0, 0],
  pad = null,
  padPrev = [],
  padAxis = 0,
  hadPad = false;
let recoil = 0,
  lastShot = 0;
const held = new Set(),
  pressed = new Set();
let lastSend = 0,
  networkFrame = 0,
  foot = 0,
  finished = false,
  queued = {},
  downSince = 0;
const self = () => w.players[id];
const inPlay = () => mode === "play" && !panel.open && w && self().alive;
function device(isPad) {
  if (ui.padMode === isPad) return;
  ui.hints(isPad);
}
function clear() {
  held.clear();
  pressed.clear();
  stick = look = [0, 0];
  queued = {};
}
function unlock() {
  clear();
  if (document.pointerLockElement) document.exitPointerLock();
}
function lock() {
  if (ui.padMode) return;
  const result = canvas.requestPointerLock?.();
  result?.catch(() => toast("点击画面以捕获鼠标"));
}
function resume() {
  close();
  clear();
  lock();
}
function leave() {
  if (ws) {
    const old = ws;
    ws = null;
    old.close();
  }
  mode = "lobby";
  close();
  unlock();
  lobby.hidden = false;
  $("#home").textContent = "作战大厅";
  start.disabled = false;
  start.querySelector("span").textContent = "部署出击";
  w = null;
  overlay.reset();
  ui.showMap(ui.mapChoice);
  $("#mapChoice").disabled = false;
  $("#network").disabled = false;
  $("#record").disabled = false;
}
function pause() {
  if (mode !== "play" || panel.open || !w || w.over) return;
  unlock();
  pausePanel();
}
function pausePanel() {
  modal(
    "pause",
    ui.room ? "房间 " + ui.room : "已暂停",
    "<p>" +
      (ui.room ? "联机对局仍在进行。" : "本地对局已冻结。") +
      '疾跑中按蹲伏滑铲，滑铲接跳跃保留动量。停止受伤一段时间会自动恢复护盾和生命。</p><div class="row"><button class="primary">继续对局</button><button id="options">操作设置</button><button id="leave">返回大厅</button></div>',
    resume,
  );
  panel.querySelector(".primary").onclick = resume;
  $("#options").onclick = () => ui.settings(pausePanel);
  $("#leave").onclick = leave;
}
function finish() {
  finished = true;
  mode = "finish";
  unlock();
  const p = self(),
    a = w.score[p.team],
    b = w.score[1 - p.team];
  const data = {
    time: Date.now(),
    map: w.map,
    win: +(a > b),
    a,
    b,
    kills: p.kills,
    deaths: p.deaths,
    assists: p.assists,
    damage: p.damage,
  };
  localStorage.offsetHistory = JSON.stringify(
    [data, ...ui.history()].slice(0, 30),
  );
  tone(270, a > b ? 1060 : 110, 0.75, 0.25);
  modal(
    "end",
    (a === b ? "平局" : a > b ? "胜利" : "落败") + "　" + a + " — " + b,
    "<table><tr><th>选手</th><th>击败</th><th>阵亡</th><th>助攻</th><th>伤害</th></tr>" +
      ranking(w, p)
        .map(
          (q) =>
            '<tr style="color:' +
            (q.team === p.team ? "#caff00" : "#ff7956") +
            '"><td>' +
            q.name +
            (q.id === id ? " ◀" : "") +
            "</td><td>" +
            q.kills +
            "</td><td>" +
            q.deaths +
            "</td><td>" +
            q.assists +
            "</td><td>" +
            Math.round(q.damage) +
            "</td></tr>",
        )
        .join("") +
      '</table><div class="row"><button class="primary">返回大厅</button></div>',
    leave,
  );
  panel.querySelector(".primary").onclick = leave;
  if (ws) {
    const old = ws;
    ws = null;
    old.close();
  }
}
function chooseAgain() {
  mode = "choose";
  close();
  unlock();
  lobby.hidden = false;
  $("#home").textContent = "返回大厅";
  $("#mapChoice").disabled = true;
  $("#network").disabled = true;
  $("#record").disabled = true;
  start.disabled = false;
  start.querySelector("span").textContent = "重新部署";
}
function enter() {
  const p = self();
  mode = "play";
  lobby.hidden = true;
  clear();
  yaw = p.yaw;
  pitch = p.pitch;
  recoil = 0;
  budget = 0;
  downSince = 0;
  previous = performance.now();
  overlay.reset();
  start.disabled = false;
  tone(260, 910, 0.31, 0.13);
}
function handle(e) {
  const p = self();
  if (e.type === "ping") {
    if (w.players[e.id].team === p.team) {
      tone(800, 1170, 0.17, 0.09);
      tone(1350, 1260, 0.13, 0.065, 0.09);
    }
    return;
  }
  overlay.event(e, w, p);
  view.effect(e, w, p);
  sound(e, w, p);
  if (e.type === "shot" && e.id === id) {
    const rise =
      [0.008, 0.006, 0.027, 0.01][p.slot ? 3 : p.kit] * (p.ads ? 0.7 : 1);
    recoil = Math.min(0.048, recoil + rise * 0.78);
    lastShot = performance.now();
    pitch = clamp(pitch + rise, -1.48, 1.48);
    yaw += (Math.random() - 0.5) * 0.005;
  }
  if (ui.padMode && (e.hit === id || e.id === id)) {
    const strong = e.hit === id || e.kill;
    pad?.vibrationActuator
      ?.playEffect?.("dual-rumble", {
        duration: strong ? 110 : 37,
        strongMagnitude: strong ? 0.44 : 0.06,
        weakMagnitude: 0.22,
      })
      ?.catch(() => {});
  }
}
function connect() {
  const socket = (ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/play",
  ));
  socket.onopen = () =>
    socket.send(
      JSON.stringify({ room: ui.room, kit: ui.selected, map: ui.mapChoice }),
    );
  const timer = setTimeout(() => {
    if (mode === "waiting" && socket === ws) {
      leave();
      toast("连接超时，请确认联机服务器已启动");
    }
  }, 7000);
  socket.onclose = (e) => {
    clearTimeout(timer);
    if (ws !== socket) return;
    leave();
    toast(
      e.code === 4002
        ? "房间已满或已结束"
        : "联机中断，请检查服务器或切换本地模式",
    );
  };
  socket.onmessage = (e) => {
    if (socket !== ws) return;
    const data = JSON.parse(e.data);
    if (data.id !== undefined) {
      id = data.id;
      return;
    }
    const old = w?.players[id];
    w = data;
    if (!old) {
      ui.showMap(w.map);
      if (ui.mapChoice !== w.map) toast("跟随房间进入 " + maps[w.map].name);
    }
    networkFrame = performance.now();
    const p = self();
    if (!old || (p.alive && !old.alive)) {
      clearTimeout(timer);
      enter();
    } else if (
      old.alive &&
      p.alive &&
      Math.hypot(p.x - old.x, p.z - old.z) < 1.8
    ) {
      p.x += 0.48 * (old.x - p.x);
      p.z += 0.48 * (old.z - p.z);
      p.y += 0.3 * (old.y - p.y);
    }
    for (const e of w.events) handle(e);
    if (w.over && !finished) finish();
  };
}
function deploy() {
  if (start.disabled || panel.open || !["lobby", "choose"].includes(mode))
    return;
  enable();
  start.disabled = true;
  lock();
  if (mode === "choose") {
    if (ws) {
      ws.send(JSON.stringify({ deploy: ui.selected }));
      mode = "waiting";
    } else {
      spawn(w, self(), ui.selected);
      enter();
    }
    return;
  }
  mode = "waiting";
  finished = false;
  $("#mapChoice").disabled = true;
  $("#network").disabled = true;
  $("#record").disabled = true;
  start.querySelector("span").textContent = ui.room ? "连接房间…" : "载入场地…";
  requestAnimationFrame(() =>
    setTimeout(() => {
      try {
        if (mode !== "waiting") return;
        if (!view) view = createView(canvas);
        if (ui.room) connect();
        else {
          w = world(ui.mapChoice);
          id = 0;
          const p = self();
          p.bot = false;
          p.name = "UNIT-01";
          spawn(w, p, ui.selected);
          // Place the first runner facing an open lane.
          p.x = [8, 8, -3, 0][w.map];
          p.z = 27;
          p.yaw = [0.025, -0.31, -0.32, -0.06][w.map];
          for (const ally of w.players)
            if (ally !== p && !ally.team && ally.x === p.x)
              ally.x = p.x === 8 ? 0 : 8;
          enter();
        }
      } catch (err) {
        console.error(err);
        leave();
        toast("载入失败，请使用支持 WebGL 2 的浏览器");
      }
    }, 15),
  );
}
start.onclick = deploy;
$("#home").onclick = () => {
  if (mode === "choose") leave();
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && !ui.padMode && inPlay()) pause();
};
window.onblur = () => {
  clear();
  pause();
};
window.oncontextmenu = (e) => e.preventDefault();
function action(code, slot = 1) {
  return Object.keys(prefs.keys).find((k) => prefs.keys[k][slot] === code);
}
function keyDown(code) {
  const k = action(code);
  if (k) {
    held.add(k);
    pressed.add(k);
  }
}
function keyUp(code) {
  held.delete(action(code));
}
window.addEventListener("keydown", (e) => {
  if (e.repeat) {
    if (inPlay()) e.preventDefault();
    return;
  }
  device(false);
  if (ui.capture) {
    e.preventDefault();
    if (e.code === "Escape") panel.oncancel(e);
    else ui.captureKey(1, e.code);
    return;
  }
  if (panel.open) return;
  if (e.code === "Escape") {
    e.preventDefault();
    if (mode === "play") pause();
    else if (mode !== "waiting") ui.settings();
    return;
  }
  if (mode === "play") {
    e.preventDefault();
    keyDown(e.code);
  } else {
    if (e.code === "Enter" && document.activeElement === $("#mapChoice"))
      return;
    if (e.code === "Enter") {
      e.preventDefault();
      deploy();
    }
    if (mode === "lobby" && e.code === "KeyM") ui.mapMenu();
    if (/^Digit[123]$/.test(e.code)) ui.select(+e.key - 1);
    if (["ArrowUp", "ArrowDown"].includes(e.code))
      ui.select(ui.selected + (e.code === "ArrowUp" ? -1 : 1));
  }
});
window.onkeyup = (e) => keyUp(e.code);
window.addEventListener("mousedown", (e) => {
  device(false);
  if (ui.capture && ui.capture.slot === 1) {
    e.preventDefault();
    ui.captureKey(1, "Mouse" + e.button);
    return;
  }
  if (panel.open || mode !== "play") return;
  device(false);
  if (!document.pointerLockElement) {
    lock();
    return;
  }
  keyDown("Mouse" + e.button);
});
window.onmouseup = (e) => keyUp("Mouse" + e.button);
window.onmousemove = (e) => {
  if (
    !document.pointerLockElement ||
    !inPlay() ||
    (!e.movementX && !e.movementY)
  )
    return;
  device(false);
  const k =
    prefs.mouse * 0.0021 * (self().ads ? prefs.adsScale / gun(self()).zoom : 1);
  yaw += e.movementX * k;
  pitch = clamp(pitch - e.movementY * k * (prefs.invert ? -1 : 1), -1.48, 1.48);
};
window.onwheel = (e) => {
  if (inPlay()) pressed.add("swap");
};
function menuPad(i) {
  if (ui.capture) {
    if (i === 9) panel.oncancel({ preventDefault() {} });
    else ui.captureKey(2, i);
    return;
  }
  if (panel.open) {
    const list = [...panel.querySelectorAll("input,button:not(:disabled)")];
    const el = document.activeElement;
    if (i === 1 || i === 9) return panel.querySelector(".close").click();
    if (i === 0) return el?.click();
    if (i === 14 || i === 15) {
      if (el?.type === "range") {
        i === 14 ? el.stepDown() : el.stepUp();
        el.oninput();
        return;
      }
    }
    if (i >= 12 && i <= 15)
      list[
        (list.indexOf(el) + ([12, 14].includes(i) ? -1 : 1) + list.length) %
          list.length
      ]?.focus();
    return;
  }
  if (mode === "play") {
    if (i === 9) return pause();
    const k = action(i, 2);
    if (k) pressed.add(k);
    return;
  }
  if (i === 8 && mode === "lobby") ui.mapMenu();
  if ([12, 14, 4].includes(i)) ui.select(ui.selected - 1);
  if ([13, 15, 5].includes(i)) ui.select(ui.selected + 1);
  if (i === 0) deploy();
  if (i === 1 && mode === "choose") leave();
  if (i === 9 && mode !== "waiting") ui.settings();
  if (i === 3 && mode === "lobby") ui.record();
  if (i === 2 && mode === "lobby") ui.network();
}
function poll() {
  pad = Array.from(navigator.getGamepads?.() || []).find(
    (p) => p?.mapping === "standard",
  );
  if (!pad) {
    if (hadPad && ui.padMode) {
      pause();
      device(false);
    }
    hadPad = false;
    padPrev = [];
    stick = look = [0, 0];
    return;
  }
  hadPad = true;
  stick = axes(pad.axes[0], pad.axes[1]);
  look = axes(pad.axes[2], pad.axes[3]);
  const buttons = pad.buttons.map((b) => b.pressed || b.value > 0.33);
  if (stick[0] || stick[1] || look[0] || look[1] || buttons.some(Boolean))
    device(true);
  buttons.forEach((down, i) => {
    if (down && !padPrev[i]) {
      enable();
      menuPad(i);
    }
  });
  padPrev = buttons;
  const axis = Math.abs(stick[1]) > 0.55 ? Math.sign(stick[1]) : 0;
  if (!padAxis && axis && (mode !== "play" || panel.open))
    menuPad(axis > 0 ? 13 : 12);
  padAxis = axis;
}
function inputs(dt) {
  const p = self(),
    cmd = {};
  if (panel.open || mode !== "play" || !p.alive) return { x: 0, z: 0 };
  const active = (k) => held.has(k) || !!padPrev[prefs.keys[k][2]];
  cmd.x = stick[0] + Number(active("right")) - Number(active("left"));
  cmd.z = -stick[1] + Number(active("up")) - Number(active("down"));
  if (ui.padMode) {
    const [u, v] = look;
    const a = assist(
      p,
      w.players,
      yaw,
      pitch,
      dt,
      prefs.assist,
      !!(u || v || cmd.x || cmd.z),
    );
    const spd =
      dt *
      prefs.stick *
      a.slow *
      (p.ads ? (2.7 * prefs.adsScale) / gun(p).zoom : 4.4);
    yaw = a.yaw + u * Math.abs(u) ** prefs.response * spd;
    pitch = clamp(
      a.pitch -
        v *
          Math.abs(v) ** prefs.response *
          spd *
          0.78 *
          (prefs.invert ? -1 : 1),
      -1.48,
      1.48,
    );
  }
  if (performance.now() - lastShot > 122) {
    const rise = recoil * (1 - Math.exp(-dt * 10));
    pitch = Math.max(-1.48, pitch - rise);
    recoil -= rise;
  }
  cmd.yaw = yaw;
  cmd.pitch = pitch;
  for (const k of ["run", "duck", "fire", "ads", "score"])
    cmd[k] = active(k) || pressed.has(k);
  if (ui.padMode && prefs.auto && -stick[1] > 0.72) cmd.run = true;
  for (const k of ["jump", "reload", "skill", "swap", "ping"])
    cmd[k] = pressed.has(k);
  return cmd;
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - previous) * 0.001);
  previous = now;
  poll();
  if (!w || w.over) return;
  if (ws && now - networkFrame > 9000) {
    leave();
    toast("连接已超时");
    return;
  }
  const cmd = inputs(dt);
  if (ws) {
    for (const k of ["jump", "reload", "swap", "skill", "fire", "ping"])
      if (cmd[k]) queued[k] = true;
    if (now - lastSend >= 1000 / 60 && ws.readyState === 1) {
      if (ws.bufferedAmount < 16384) {
        ws.send(JSON.stringify({ ...cmd, ...queued }));
        lastSend = now;
        queued = {};
      }
    }
    pressed.clear();
    if (inPlay()) {
      const p = self();
      p.yaw = yaw;
      p.pitch = pitch;
      let left = Math.min(dt, 0.05);
      while (left > 0) {
        const h = Math.min(left, 1 / 60);
        travel(p, cmd, h, []);
        left -= h;
      }
    }
  } else {
    if (panel.open || mode !== "play") return;
    budget += dt;
    while (budget >= 1 / 60) {
      step(w, [cmd], 1 / 60);
      budget -= 1 / 60;
      pressed.clear();
      cmd.jump = cmd.reload = cmd.swap = cmd.skill = cmd.ping = false;
      for (const e of w.events) handle(e);
      w.events.length = 0;
      if (w.over) {
        finish();
        return;
      }
    }
  }
  if (mode !== "play" || panel.open) return;
  const p = self();
  if (!p.alive && p.respawn <= 0) {
    chooseAgain();
    return;
  }
  if (p.alive) {
    p.yaw = yaw;
    p.pitch = pitch;
    footsteps(w, p, dt);
    foot += p.ground && !p.low ? Math.hypot(p.vx, p.vz) * dt : 0;
    if (foot > 2.27) {
      foot = 0;
      tone(175, 48, 0.12, 0.079);
      tone(730, 135, 0.11, 0.061, 0, 0, true);
    }
    if (p.reload && downSince === 0) tone(730, 320, 0.17, 0.11);
    downSince = p.reload;
  }
  view.draw(w, p, dt, now * 0.001);
  overlay.draw(w, p, dt, view, cmd.score);
}

requestAnimationFrame(loop);
