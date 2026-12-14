import { maps, mapID } from "./maps.js";
// Coordinates in metres. Positive yaw turns right from the negative Z axis.
const { hypot, cos, sin, abs, min, max, random, PI } = Math;
export const clamp = (n, a, b) => max(a, min(n, b)),
  angle = (a) => Math.atan2(sin(a), cos(a));
export const guns = [
  {
    name: "VECTOR / 09",
    size: 30,
    delay: 0.094,
    damage: 17,
    spread: 0.018,
    load: 1.47,
    zoom: 1.36,
  },
  {
    name: "FLUX / 22",
    size: 36,
    delay: 0.065,
    damage: 13,
    spread: 0.031,
    load: 1.28,
    zoom: 1.19,
  },
  {
    name: "PRISM / 7",
    size: 10,
    delay: 0.39,
    damage: 54,
    spread: 0.046,
    load: 1.78,
    zoom: 1.88,
  },
  {
    name: "DOT / 4",
    size: 14,
    delay: 0.18,
    damage: 24,
    spread: 0.02,
    load: 1.06,
    zoom: 1.25,
  },
];
export const kits = [
  { name: "突击", type: "脉冲步枪", skill: "相位冲刺", wait: 7 },
  { name: "游击", type: "速射冲锋枪", skill: "跃升", wait: 6 },
  { name: "侦察", type: "精确步枪", skill: "修复护盾", wait: 12 },
];
export const limit = 40,
  duration = 480;
export const { boxes, pads } = maps[0];
export const eye = (p) => p.y + (p.low ? 1 : 1.62);
export const vector = (yaw, pitch) => [
  sin(yaw) * cos(pitch),
  sin(pitch),
  -cos(yaw) * cos(pitch),
];
// Ray against an axis-aligned volume. Non-hits use Infinity.
function cast(x, y, z, u, v, w, l, r, b, t, n, f) {
  const a = (l - x) * u,
    c = (r - x) * u,
    d = (b - y) * v,
    e = (t - y) * v,
    g = (n - z) * w,
    h = (f - z) * w;
  const start = max(0, min(a, c), min(d, e), min(g, h));
  return start <= min(max(a, c), max(d, e), max(g, h)) ? start : Infinity;
}
export function wall(x, y, z, dx, dy, dz, map = 0) {
  let dist = dy < 0 ? -y / dy : 100;
  const u = 1 / (dx || 1e-8),
    v = 1 / (dy || 1e-8),
    w = 1 / (dz || 1e-8);
  for (const b of maps[map].boxes)
    dist = min(dist, cast(x, y, z, u, v, w, b.l, b.r, b.base, b.top, b.n, b.f));
  return dist;
}
export function sight(p, q) {
  const x = q.x - p.x,
    z = q.z - p.z,
    y = eye(q) - 0.13 - eye(p),
    d = hypot(x, y, z) || 0.001;
  return wall(p.x, eye(p), p.z, x / d, y / d, z / d, p.map) >= d - 0.05;
}
export function assist(p, players, yaw, pitch, dt, amount, moving) {
  let best = 0.105,
    adjust;
  for (const q of players) {
    if (!q.alive || p.team === q.team || q.safe > 0) continue;
    const x = q.x - p.x,
      z = q.z - p.z,
      d = hypot(x, z);
    const dx = angle(Math.atan2(x, -z) - yaw),
      dy = Math.atan2(eye(q) - 0.25 - eye(p), d) - pitch;
    const error = hypot(dx, dy);
    if (d < 48 && error < best && sight(p, q)) {
      adjust = [dx, dy];
      best = error;
    }
  }
  const weight = amount * (1 - best / 0.105);
  const pull = moving
    ? 1 - Math.exp(-min(dt, 0.04) * weight * (p.ads ? 7 : 3))
    : 0;
  return {
    yaw: yaw + (adjust?.[0] || 0) * pull,
    pitch: pitch + (adjust?.[1] || 0) * pull,
    slow: 1 - 0.53 * weight,
  };
}
const radius = 0.37;
function overlap(x, z, b) {
  return (
    x > b.l - radius && x < b.r + radius && z > b.n - radius && z < b.f + radius
  );
}
function moveAxis(p, axis, d, jump) {
  if (!d) return;
  const start = p[axis];
  p[axis] += d;
  for (const b of maps[p.map].boxes) {
    if (
      b.top <= p.y + 0.001 ||
      b.base >= p.y + (p.low ? 1.3 : 1.95) ||
      !overlap(p.x, p.z, b)
    )
      continue;
    if (
      (p.ground && b.top - p.y < 0.34) ||
      (jump && b.top - p.y < 0.8 && p.vy >= -2)
    ) {
      p.y = b.top;
      p.vy = 0;
      p.ground = true;
    } else {
      p[axis] = start;
      if (p.vy <= 0) p[axis === "x" ? "vx" : "vz"] = 0;
      break;
    }
  }
}
function vertical(p, dt) {
  const before = p.y;
  p.vy -= 24 * dt;
  p.y += p.vy * dt;
  p.ground = false;
  let floor = 0;
  for (const b of maps[p.map].boxes) {
    if (!overlap(p.x, p.z, b)) continue;
    if (b.top <= before + 0.001) floor = max(floor, b.top);
    if (b.base >= before + 1.95 - 0.001 && p.y + 1.95 > b.base) {
      p.y = b.base - 1.95;
      p.vy = 0;
    }
  }
  if (p.y <= floor) {
    p.y = floor;
    p.vy = 0;
    p.ground = true;
    p.coyote = 0.095;
  }
}
export function travel(p, i, dt, events) {
  const x = clamp(+i.x || 0, -1, 1),
    z = clamp(+i.z || 0, -1, 1),
    len = hypot(x, z);
  const norm = max(1, len);
  const u = (cos(p.yaw) * x + sin(p.yaw) * z) / norm,
    v = (sin(p.yaw) * x - cos(p.yaw) * z) / norm;
  p.ads = !!i.ads && p.reload <= 0 && p.swap <= 0;
  p.run = !!i.run && z > 0.15 && !p.ads && !i.fire && len > 0.35 && !i.duck;
  const speed = p.ads ? 3.8 : i.duck ? 3 : p.run ? 9.55 : 6.35;
  if (
    i.duck &&
    (!p.low || p.justLanded) &&
    p.ground &&
    hypot(p.vx, p.vz) > 7 &&
    p.slideCd <= 0 &&
    !p.dash
  ) {
    p.slide = 0.72;
    p.slideCd = 1.18;
    const boost = min(1.4, 14 / hypot(p.vx, p.vz));
    p.vx *= boost;
    p.vz *= boost;
  }
  if (!i.duck) p.slide = 0;
  p.low = !!i.duck;
  if (i.jump) p.jump = 0.15;
  if (p.jump > 0 && p.coyote > 0) {
    p.vy = 8.7;
    p.ground = false;
    p.coyote = p.jump = p.slide = 0;
  }
  if (i.skill && p.skill <= 0 && (p.kit !== 2 || p.shield < 75)) {
    p.skill = kits[p.kit].wait;
    if (p.kit === 0) {
      p.dash = 0.21;
      p.vx = 26 * (len > 0.3 ? u / max(0.01, min(len, 1)) : sin(p.yaw));
      p.vz = 26 * (len > 0.3 ? v / max(0.01, min(len, 1)) : -cos(p.yaw));
    } else if (p.kit === 1) {
      p.vy = 15.8;
      p.ground = false;
      p.coyote = 0;
    } else p.shield = min(75, p.shield + 55);
    events.push({ type: "skill", id: p.id });
  }
  // In flight only accelerate along the requested direction. Releasing
  // the stick no longer brakes a slide-jump to walking speed in midair.
  if (!p.dash && !p.ground) {
    const along = p.vx * u + p.vz * v;
    const gain = clamp(speed - along, 0, dt * (along < 0 ? 24 : 13));
    const drag = Math.exp(-dt * 0.26);
    p.vx = (p.vx + u * gain) * drag;
    p.vz = (p.vz + v * gain) * drag;
    const cap = min(1, 14.5 / (hypot(p.vx, p.vz) || 1));
    p.vx *= cap;
    p.vz *= cap;
  } else if (p.dash <= 0) {
    const k = 1 - Math.exp(-dt * (p.slide > 0 ? 1.12 : len > 0.01 ? 19 : 24));
    p.vx += (u * speed - p.vx) * k;
    p.vz += (v * speed - p.vz) * k;
  }
  const airborne = !p.ground;
  moveAxis(p, "x", p.vx * dt, i.jump || p.jump > 0 || p.vy > 0);
  moveAxis(p, "z", p.vz * dt, i.jump || p.jump > 0 || p.vy > 0);
  vertical(p, dt);
  p.justLanded = airborne && p.ground;
  if (
    p.ground &&
    p.pad <= 0 &&
    maps[p.map].pads.some(([x, z]) => hypot(x - p.x, z - p.z) < 1.42)
  ) {
    p.vy = 16;
    p.ground = false;
    p.coyote = 0;
    p.pad = 1.1;
    p.vx = -Math.sign(p.x) * 7.1;
    events.push({ type: "launch", id: p.id });
  }
}
// Navigation field on the lower level. Bots can take stairs or launch pads.
const navigation = maps.map(({ boxes }) => {
  const nodes = [],
    routes = new Map();
  for (let x = -24; x <= 24; x += 2)
    for (let z = -30; z <= 30; z += 2) {
      if (
        !boxes.some(
          (b) =>
            !b.base &&
            x > b.l - 0.5 &&
            x < b.r + 0.5 &&
            z > b.n - 0.5 &&
            z < b.f + 0.5,
        )
      )
        nodes.push({ x, z, links: [], id: nodes.length });
    }
  for (const a of nodes)
    for (const b of nodes)
      if (abs(a.x - b.x) + abs(a.z - b.z) === 2) a.links.push(b);
  return { nodes, routes };
});
function closest(p, map = p.map) {
  const { nodes } = navigation[map];
  let best = Infinity,
    node;
  for (const a of nodes) {
    const d = (a.x - p.x) ** 2 + (a.z - p.z) ** 2;
    if (d < best) {
      best = d;
      node = a;
    }
  }
  return node;
}
function path(p, goal) {
  const { routes } = navigation[p.map];
  const end = closest(goal, p.map);
  if (!routes.has(end)) {
    const next = [],
      queue = [end];
    next[end.id] = end;
    for (const a of queue)
      for (const b of a.links)
        if (!next[b.id]) {
          next[b.id] = a;
          queue.push(b);
        }
    routes.set(end, next);
  }
  const from = closest(p);
  return routes.get(end)[from.id] || end;
}
const names = ["NOVA", "RIFT", "KOI", "AXIS", "HEX", "YUKI", "ION", "ECHO"];
export function world(id = 0) {
  const w = {
    map: mapID(id),
    clock: duration,
    score: [0, 0],
    players: [],
    events: [],
    marks: [],
    over: false,
  };
  for (let id = 0; id < 8; id++) {
    const p = {
      id,
      name: names[id],
      bot: true,
      team: id % 2,
      kills: 0,
      deaths: 0,
      assists: 0,
      damage: 0,
      kit: id % 3,
    };
    w.players.push(p);
    spawn(w, p, p.kit);
  }
  return w;
}
export function spawn(w, p, kit) {
  const sign = p.team ? -1 : 1;
  const candidates = [-20, -9, 8, 20, 0];
  let x = candidates[Math.floor(random() * 5)],
    best = -Infinity;
  for (const px of candidates) {
    let score = random() * 3;
    for (const other of w.players)
      if (other !== p && other.alive) {
        const d = hypot(other.x - px, other.z - sign * 28);
        if (d < 3) score -= 90;
        if (other.team !== p.team) score -= max(0, 23 - d);
      }
    if (score > best) {
      x = px;
      best = score;
    }
  }
  Object.assign(p, {
    map: w.map,
    kit,
    x,
    z: sign * 28,
    y: 0,
    yaw: p.team ? PI : 0,
    pitch: 0,
    hp: 100,
    shield: 75,
    alive: true,
    ground: true,
    justLanded: false,
    safe: 1.6,
    ammo: [guns[kit].size, 14],
    slot: 0,
    low: false,
    ads: false,
    run: false,
    coyote: 0.1,
    respawn: 0,
    hurt: 0,
    slide: 0,
    slideCd: 0,
    skill: 0,
    reload: 0,
    swap: 0,
    fire: 0,
    jump: 0,
    dash: 0,
    pad: 0,
    ping: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    think: 0,
    target: -1,
    ascend: random() < 0.5,
    side: Math.sign(x) || sign,
    contributors: {},
    burst: 0,
  });
}
function brain(w, p, dt) {
  p.think -= dt;
  if (p.think <= 0) {
    p.think = 0.11 + 0.095 * random();
    let enemy,
      near = Infinity,
      seen = Infinity,
      chosen = -1;
    for (const q of w.players)
      if (q.team !== p.team && q.alive) {
        const d = hypot(p.x - q.x, p.z - q.z);
        if (d < near) {
          near = d;
          enemy = q;
        }
        if (q.safe <= 0 && d < seen && d < 41 && sight(p, q)) {
          chosen = q.id;
          seen = d;
        }
      }
    if (chosen !== p.target) p.burst = 0.32 + 0.38 * random();
    p.target = chosen;
    if (enemy) {
      const layout = maps[p.map],
        lane = layout.lanes[p.id >> 1];
      const patrol =
        abs(p.z) > 17 && abs(p.z - enemy.z) > 20 ? { x: lane, z: 0 } : enemy;
      const node = path(p, patrol);
      p.tx = node.x;
      p.tz = node.z;
      if (p.y > 2 || node === closest(p)) {
        p.tx = patrol.x;
        p.tz = patrol.z;
      }
      if (p.ascend) {
        const home = p.team ? -1 : 1;
        const goal = {
          x: (p.map === 3 ? home : p.side) * layout.climb,
          z: home * layout.approach,
        };
        const corner = path(p, goal);
        if (p.z * home > layout.approach - 1 && abs(p.x - goal.x) > 1.35) {
          p.tx = corner.x;
          p.tz = corner.z;
        } else if (abs(p.x - goal.x) < 2.1 && p.z * home > layout.crest) {
          p.tx = goal.x;
          p.tz = home * (layout.crest - 2);
        } else p.ascend = false;
      }
    } else {
      p.tx = 0;
      p.tz = 0;
    }
    p.error = (random() - 0.5) * 0.153;
    p.hop = random() < 0.04;
  }
  const q = w.players[p.target],
    fight = q?.alive;
  const dx = (fight ? q.x : p.tx) - p.x,
    dz = (fight ? q.z : p.tz) - p.z,
    d = hypot(dx, dz);
  const da = angle(Math.atan2(dx, -dz) - p.yaw + (fight ? p.error : 0));
  p.yaw += clamp(da, -dt * 5.4, dt * 5.4);
  const target = fight
    ? Math.atan2(eye(q) - 0.38 - eye(p), d) + p.error * 0.67
    : 0;
  p.pitch += (target - p.pitch) * min(1, dt * 10);
  return {
    z: fight ? (d > 14 ? 0.7 : d < 6 ? -0.6 : 0.1) : 1,
    x: fight ? 0.72 * sin(w.clock * 2 + p.id) : 0,
    run: !fight,
    fire: fight && abs(da) < 0.11 && p.burst <= 0,
    ads: fight && d > 12,
    reload: !fight && p.ammo[0] < guns[p.kit].size * 0.45,
    jump: p.hop && p.ground,
    skill: fight && p.shield < 30 && random() < dt * 0.68,
  };
}
export const gun = (p) => guns[p.slot ? 3 : p.kit];
function fire(w, p) {
  const g = gun(p);
  p.fire = g.delay * (p.bot ? 1.48 : 1);
  p.ammo[p.slot]--;
  p.safe = 0;
  const spread =
    g.spread * (p.ads ? 0.14 : p.low ? 0.65 : 1) * (p.ground ? 1 : 1.8);
  const [dx, dy, dz] = vector(
    p.yaw + (random() - 0.5) * spread,
    p.pitch + (random() - 0.5) * spread,
  );
  let distance = wall(p.x, eye(p), p.z, dx, dy, dz, p.map),
    hit;
  for (const q of w.players)
    if (q.team !== p.team && q.alive && q.safe <= 0) {
      const t = cast(
        p.x,
        eye(p),
        p.z,
        1 / (dx || 1e-8),
        1 / (dy || 1e-8),
        1 / (dz || 1e-8),
        q.x - 0.41,
        q.x + 0.41,
        q.y,
        eye(q) + 0.27,
        q.z - 0.41,
        q.z + 0.41,
      );
      if (t < distance) {
        distance = t;
        hit = q;
      }
    }
  const e = {
    type: "shot",
    id: p.id,
    to: [p.x + dx * distance, eye(p) + dy * distance, p.z + dz * distance],
  };
  w.events.push(e);
  if (!hit) return;
  e.hit = hit.id;
  e.crit = e.to[1] > eye(hit) - 0.16;
  const amount = (e.amount = min(
    hit.hp + hit.shield,
    Math.round(g.damage * (e.crit ? 1.45 : 1)),
  ));
  e.break = hit.shield > 0 && amount >= hit.shield;
  hit.hurt = 4.2;
  hit.hp -= max(0, amount - hit.shield);
  hit.shield = max(0, hit.shield - amount);
  hit.contributors[p.id] = w.clock;
  p.damage += amount;
  if (hit.hp <= 0) {
    e.kill = true;
    hit.alive = false;
    hit.deaths++;
    hit.respawn = 2.5;
    p.kills++;
    w.score[p.team]++;
    e.assists = [];
    for (const a of w.players)
      if (a !== p && hit.contributors[a.id] - w.clock < 6) {
        a.assists++;
        e.assists.push(a.id);
      }
  }
}
const timers = [
  "safe",
  "hurt",
  "slide",
  "slideCd",
  "skill",
  "swap",
  "fire",
  "jump",
  "dash",
  "pad",
  "coyote",
  "burst",
  "ping",
];
export function step(w, inputs, dt) {
  if (w.over) return;
  w.clock = max(0, w.clock - dt);
  w.marks = w.marks.filter((mark) => w.clock > mark.end);
  for (const p of w.players) {
    const i = inputs[p.id] || {};
    if (!p.alive) {
      p.respawn = max(0, p.respawn - dt);
      if (
        p.respawn <= 0 &&
        (p.bot || (Number.isInteger(i.deploy) && i.deploy >= 0 && i.deploy < 3))
      )
        spawn(w, p, p.bot ? p.kit : i.deploy);
      continue;
    }
    const cmd = p.bot ? brain(w, p, dt) : i;
    if (!p.bot) {
      if (Number.isFinite(cmd.yaw)) p.yaw = angle(cmd.yaw);
      if (Number.isFinite(cmd.pitch)) p.pitch = clamp(cmd.pitch, -1.48, 1.48);
    }
    for (const key of timers) p[key] = max(0, p[key] - dt);
    if (!p.hurt) {
      p.shield = min(75, p.shield + dt * 23);
      p.hp = min(100, p.hp + dt * 12);
    }
    if (cmd.ping && !p.ping) {
      p.ping = 0.9;
      const [dx, dy, dz] = vector(p.yaw, p.pitch);
      const length = min(45, wall(p.x, eye(p), p.z, dx, dy, dz, p.map));
      w.marks = w.marks.filter((mark) => mark.id !== p.id);
      w.marks.push({
        x: p.x + dx * length,
        y: eye(p) + dy * length,
        z: p.z + dz * length,
        id: p.id,
        team: p.team,
        end: w.clock - 5,
      });
      w.events.push({ type: "ping", id: p.id });
    }
    if (cmd.swap && !p.swap) {
      p.slot = 1 - p.slot;
      p.swap = 0.26;
      p.reload = 0;
    }
    const g = gun(p);
    if (p.reload > 0) {
      p.reload = max(0, p.reload - dt);
      if (!p.reload) p.ammo[p.slot] = g.size;
    }
    travel(p, cmd, dt, w.events);
    if (!p.reload && !p.swap) {
      if ((cmd.reload || !p.ammo[p.slot]) && p.ammo[p.slot] < g.size)
        p.reload = g.load;
      else if (cmd.fire && p.fire <= 0) fire(w, p);
    }
    if (w.score[p.team] >= limit) break;
  }
  w.over = w.clock <= 0 || Math.max(...w.score) >= limit;
}
