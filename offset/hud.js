import { maps } from "./maps.js";
import { gun, eye, limit, kits, sight, angle, clamp } from "./game.js";
import { prefs, keyName, padNames } from "./input.js";
import { padMode } from "./ui.js";
const { PI, sin, cos, round, hypot, max, min } = Math;
const lime = "#ccff00",
  ink = "#101316e8",
  red = "#ff5127",
  white = "#fff",
  cyan = "#5aeeff";
export function clock(sec) {
  return [Math.floor(Math.ceil(sec) / 60), Math.ceil(sec) % 60]
    .map((x) => ("0" + x).slice(-2))
    .join(":");
}
export function hud(canvas) {
  const ctx = canvas.getContext("2d"),
    feed = [],
    pops = [],
    arrows = [];
  let hit = 0,
    kill = 0,
    banner = "",
    killed = "",
    loss = 0,
    crit = false;
  function event(e, w, p) {
    if (e.type !== "shot") return;
    const a = w.players[e.id],
      b = w.players[e.hit];
    if (e.kill) {
      feed.unshift({
        text: a.name + "   ▸   " + b.name,
        t: 4,
        color: a.team === p.team ? lime : red,
      });
      feed.splice(4);
      if (b === p) killed = a.name;
      if (a === p || e.assists?.includes(p.id)) {
        kill = 1.8;
        banner = (a === p ? "击败  " : "助攻  ") + b.name;
      }
    }
    if (a === p && b) {
      hit = 0.16;
      crit = e.crit;
      pops.push({
        x: b.x,
        z: b.z,
        y: eye(b) + 0.35,
        t: 0.56,
        text: (e.break ? "破盾  " : "") + e.amount,
        color: e.crit ? "#ffcc32" : b.shield ? cyan : white,
      });
    }
    if (b === p) {
      loss = 0.32;
      arrows.push({ yaw: Math.atan2(a.x - b.x, b.z - a.z), t: 0.74 });
    }
  }
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function line(x, y, u, v, color, s = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  function text(s, x, y, size, color = white, align = "left", bold = true) {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.font =
      (bold ? "bold " : "") + size + 'px Arial,"Noto Sans CJK SC", sans-serif';
    ctx.fillText(s, x, y);
  }
  function label(s, x, y, size, color = white) {
    ctx.shadowBlur = 4;
    ctx.shadowColor = "black";
    text(s, x, y, size, color, "center");
    ctx.shadowBlur = 0;
  }
  function reset() {
    hit = loss = kill = 0;
    feed.length = pops.length = arrows.length = 0;
  }
  function draw(w, p, dt, view, score) {
    let scale = clamp(min(innerWidth / 1280, innerHeight / 720), 0.65, 1.8);
    const dpr = min(2, devicePixelRatio);
    if (
      canvas.width !== round(innerWidth * dpr) ||
      canvas.height !== round(innerHeight * dpr)
    ) {
      canvas.width = round(innerWidth * dpr);
      canvas.height = round(innerHeight * dpr);
    }
    const W = innerWidth / scale,
      H = innerHeight / scale,
      x = W / 2,
      y = H / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    hit -= dt;
    kill -= dt;
    loss -= dt;
    for (const list of [feed, pops, arrows])
      for (let j = list.length - 1; j >= 0; j--)
        if ((list[j].t -= dt) <= 0) list.splice(j, 1);
    if (loss > 0) {
      const gradient = ctx.createRadialGradient(x, y, H * 0.24, x, y, W * 0.58);
      gradient.addColorStop(0, "transparent");
      gradient.addColorStop(1, "rgba(255,45,14," + loss * 2.6 + ")");
      rect(0, 0, W, H, gradient);
    }
    for (const a of arrows) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle(a.yaw - p.yaw));
      ctx.beginPath();
      ctx.arc(0, 0, 105, -1.86, -1.28);
      ctx.strokeStyle = red;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
    }
    for (const q of w.players) {
      if (!q.alive || q === p) continue;
      const ally = q.team === p.team;
      if (!ally && !sight(p, q)) continue;
      const pt = view.project(q.x, eye(q) + 0.49, q.z);
      if (!pt) continue;
      const [u, v] = pt.map((k) => k / scale);
      if (ally) {
        label("◆  " + q.name, u, v, 12, cyan);
        continue;
      }
      if (q.safe > 0) {
        label("◇", u, v, 18, white);
        continue;
      }
      label("▼", u, v, 13, red);
      if (q.hurt > 1.2) {
        rect(u - 24, v - 16, 48, 4, ink);
        rect(u - 24, v - 16, (48 * (q.hp + q.shield)) / 175, 4, red);
      }
    }
    for (const mark of w.marks)
      if (mark.team === p.team) {
        const pt = view.project(mark.x, mark.y + 0.23, mark.z);
        if (pt) {
          const u = clamp(pt[0] / scale, 45, W - 45),
            v = clamp(pt[1] / scale, 90, H - 110);
          label("◇", u, v, 31, lime);
          label(
            w.players[mark.id].name +
              " · " +
              round(hypot(p.x - mark.x, p.z - mark.z)) +
              " m",
            u,
            v + 17,
            12,
            lime,
          );
        }
      }
    for (const pop of pops) {
      const pt = view.project(pop.x, pop.y + (0.56 - pop.t) * 1.48, pop.z);
      if (pt) label(pop.text, pt[0] / scale + 24, pt[1] / scale, 20, pop.color);
    }
    rect(x - 141, 21, 282, 48, ink);
    for (const j of [0, 1]) {
      const c = j ? red : lime,
        n = w.score[j ? 1 - p.team : p.team],
        u = x + (j ? 53 : -141);
      rect(u, 21, 88, 44, c);
      rect(u, 66, (88 * n) / limit, 3, c);
      text(String(n).padStart(2, "0"), u + 44, 54, 31, ink, "center");
    }
    text(clock(w.clock), x, 44, 19, white, "center");
    text("目标 " + limit, x, 60, 11, white, "center");
    feed.forEach((f, i) => {
      rect(W - 245, 24 + i * 29, 218, 25, ink);
      text(f.text, W - 37, 42 + i * 29, 13, f.color, "right");
    });
    // North-up tactical display, with only recently firing visible opponents.
    rect(28, 24, 142, 163, ink);
    ctx.save();
    ctx.translate(99, 106);
    ctx.scale(2.32, 2.32);
    for (const b of maps[w.map].boxes)
      rect(
        b.l,
        b.n,
        b.w,
        b.d,
        b.kind === "bridge" || b.kind === "span" ? "#888d88" : "#4b5356",
      );
    for (const mark of w.marks)
      if (mark.team === p.team) {
        ctx.beginPath();
        ctx.arc(mark.x, mark.z, 2.5, 0, PI * 2);
        ctx.strokeStyle = lime;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
    for (const q of w.players)
      if (q.alive) {
        if (q.team !== p.team && (!sight(p, q) || q.fire <= 0)) continue;
        ctx.save();
        ctx.translate(q.x, q.z);
        ctx.rotate(q.yaw);
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(-2, 2);
        ctx.lineTo(2, 2);
        ctx.closePath();
        ctx.fillStyle = q === p ? lime : q.team === p.team ? cyan : red;
        ctx.fill();
        ctx.restore();
      }
    ctx.restore();
    rect(28, 187, 142, 23, ink);
    text(maps[w.map].name + " / 0" + (w.map + 1), 99, 203, 12, white, "center");
    const key = (k) =>
      padMode ? padNames[prefs.keys[k][2]] : keyName(prefs.keys[k][1]);
    const g = gun(p),
      ammo = p.ammo[p.slot];
    rect(28, H - 100, 262, 73, ink);
    rect(28, H - 100, 5, 73, lime);
    text("◆   " + p.name, 45, H - 77, 15, lime);
    text("击败 " + p.kills, 274, H - 77, 14, white, "right");
    for (let i = 0; i < 3; i++) {
      rect(45 + 62 * i, H - 67, 59, 8, "#4a5961");
      rect(45 + 62 * i, H - 67, 59 * clamp(p.shield / 25 - i, 0, 1), 8, cyan);
    }
    rect(45, H - 53, 183, 13, "#424443");
    rect(45, H - 53, (183 * p.hp) / 100, 13, white);
    text(Math.ceil(p.shield), 274, H - 60, 13, cyan, "right");
    text(Math.ceil(p.hp), 274, H - 39, 18, white, "right");
    rect(W - 268, H - 100, 240, 73, ink);
    text(g.name, W - 250, H - 69, 16, lime);
    text(
      "[" + key("swap") + "]  " + (p.slot ? "主武器" : "副手"),
      W - 250,
      H - 44,
      13,
    );
    text(
      String(ammo).padStart(2, "0"),
      W - 88,
      H - 48,
      44,
      ammo < g.size * 0.23 ? red : white,
      "right",
    );
    text("/ " + g.size, W - 79, H - 49, 16);
    if (p.reload) {
      rect(W - 268, H - 104, 240 * (1 - p.reload / g.load), 4, lime);
      label("换弹中", x, y + 62, 14);
    } else if (ammo <= g.size * 0.22)
      label("[" + key("reload") + "] 换弹", x, y + 62, 15);
    rect(x - 79, H - 76, 158, 49, ink);
    rect(x - 79, H - 79, 158 * (1 - p.skill / kits[p.kit].wait), 3, lime);
    text(
      (p.skill > 0 ? p.skill.toFixed(1) + "s" : "[ " + key("skill") + " ]") +
        "  " +
        kits[p.kit].skill,
      x,
      H - 46,
      16,
      p.skill > 0 ? white : lime,
      "center",
    );
    if (p.safe > 0) label("保护中  " + p.safe.toFixed(1), x, y + 94, 14, lime);
    if (kill > 0) {
      rect(x - 98, y + 119, 196, 31, ink);
      text(banner, x, y + 141, 17, lime, "center");
    }
    if (p.alive) {
      const gap = (p.ground ? 6 : 13) + hypot(p.vx, p.vz) * 0.56 + p.fire * 24;
      for (let j = 0; j < 4; j++) {
        const a = (j * PI) / 2,
          u = cos(a),
          v = sin(a);
        if (!p.ads)
          for (const [s, c] of [
            [4, "#0008"],
            [2, white],
          ])
            line(
              x + u * gap,
              y + v * gap,
              x + u * (gap + 8),
              y + v * (gap + 8),
              c,
              s,
            );
        if (hit > 0)
          line(
            x + cos(a + 0.785) * 9,
            y + sin(a + 0.785) * 9,
            x + cos(a + 0.785) * 19,
            y + sin(a + 0.785) * 19,
            crit ? "#ffb61a" : white,
            3,
          );
      }
      rect(x - 3, y - 3, 6, 6, ink);
      rect(x - 2, y - 2, 4, 4, p.ads ? red : lime);
    } else {
      rect(x - 172, y - 58, 344, 115, ink);
      text("被 " + killed + " 击败", x, y - 8, 22, white, "center");
      text(
        "重新部署  /  " + Math.ceil(p.respawn),
        x,
        y + 27,
        16,
        lime,
        "center",
      );
    }
    if (score) {
      rect(x - 336, y - 215, 672, 430, ink);
      text(
        maps[w.map].name + "     /     团队死斗",
        x - 300,
        y - 169,
        22,
        lime,
      );
      const list = ranking(w, p);
      ["选手", "击败", "阵亡", "助攻", "伤害"].forEach((n, i) =>
        text(
          n,
          x + [-298, 10, 96, 183, 274][i],
          y - 128,
          14,
          white,
          i ? "right" : "left",
        ),
      );
      list.forEach((a, j) => {
        const v = y - 90 + j * 35 + (j > 3 ? 15 : 0);
        if (a === p) rect(x - 306, v - 23, 609, 32, "#ffffff24");
        [a.name, a.kills, a.deaths, a.assists, round(a.damage)].forEach(
          (n, i) =>
            text(
              n,
              x + [-298, 10, 96, 183, 274][i],
              v,
              17,
              a.team === p.team ? lime : red,
              i ? "right" : "left",
            ),
        );
      });
    }
  }
  return { draw, event, reset };
}
export const ranking = (w, p) =>
  [...w.players].sort(
    (a, b) =>
      (a.team === p.team ? 0 : 1) - (b.team === p.team ? 0 : 1) ||
      b.kills - a.kills ||
      b.damage - a.damage,
  );
