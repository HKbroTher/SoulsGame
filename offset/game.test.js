import test from "node:test";
import assert from "node:assert/strict";
import {
  step,
  world,
  spawn,
  sight,
  assist,
  limit,
  travel,
  gun,
  boxes,
} from "./game.js";
import { axes, bind, prefs } from "./input.js";
const dt = 1 / 60;
function setup() {
  const w = world();
  for (const p of w.players) {
    p.bot = false;
    p.safe = 0;
  }
  const [a, b] = w.players;
  Object.assign(a, { x: 8, z: 24, pitch: 0, yaw: 0 });
  Object.assign(b, { x: 8, z: 16, pitch: 0, yaw: Math.PI });
  return { w, a, b };
}
function frames(w, n, cmd = {}) {
  for (let j = 0; j < n; j++) step(w, [cmd], dt);
}
test("slide initiates from sprint, retains momentum into jump and cannot chain from rest", () => {
  const { w, a } = setup();
  frames(w, 23, { run: true, z: 1 });
  const fast = -a.vz;
  assert.ok(fast > 9);
  frames(w, 2, { z: 1, duck: true });
  assert.ok(a.slide > 0 && -a.vz > fast);
  frames(w, 1, { z: 1, jump: true });
  assert.ok(!a.ground && a.vy > 0 && -a.vz > fast);
  frames(w, 90);
  assert.ok(a.ground);
  frames(w, 1, { duck: true });
  assert.equal(a.slide, 0);
});
test("stairs lead to bridge, lower tunnel stays open, pads launch upward", () => {
  let { w, a } = setup();
  a.x = 14;
  a.z = 16.5;
  frames(w, 85, { z: 1, run: true });
  assert.ok(a.y > 3.3 && a.z < 6);
  a.x = 0;
  a.z = 3;
  a.y = 0;
  a.vx = a.vz = a.vy = 0;
  frames(w, 53, { z: 1 });
  assert.ok(a.z < 0 && a.y === 0);
  a.x = 19.7;
  a.z = 5.9;
  frames(w, 4);
  assert.ok(a.vy > 10 && a.y > 0);
});
test("controller filtering, duplicate binding exchange, assist respects cover and strength", () => {
  assert.deepEqual(axes(0.09, 0.09), [0, 0]);
  assert.ok(Math.hypot(...axes(1, 1)) <= 1);
  bind("skill", 1, "KeyC");
  assert.equal(prefs.keys.duck[1], "KeyQ");
  bind("jump", 2, 1);
  assert.equal(prefs.keys.duck[2], 0);
  const { a, b } = setup();
  const aim = (k = 1) => assist(a, [a, b], 0.028, 0, dt, k, true);
  assert.ok(sight(a, b) && aim().yaw < 0.028 && aim().slow < 1);
  assert.equal(aim(0).yaw, 0.028);
  b.safe = 1;
  assert.equal(aim().slow, 1);
  b.safe = 0;
  a.x = b.x = 0;
  a.z = 28;
  b.z = 18;
  assert.equal(sight(a, b), false);
  assert.equal(aim().slow, 1);
});
test("spawn protection, no friendly fire, criticals, score and loadout on respawn", () => {
  const { w, a, b } = setup();
  const mate = w.players[2];
  mate.x = 8;
  mate.z = 21;
  b.safe = 0.25;
  frames(w, 10, { fire: true, ads: true });
  assert.equal(b.shield, 75);
  frames(w, 52, { fire: true, ads: true });
  assert.equal(mate.shield, 75);
  assert.ok(w.events.some((e) => e.crit && e.hit === 1));
  assert.equal(a.kills, 1);
  assert.equal(w.score[0], 1);
  assert.equal(b.alive, false);
  frames(w, 200);
  assert.equal(b.alive, false);
  step(w, [{}, { deploy: 2 }], dt);
  assert.ok(b.alive && b.hp === 100 && b.kit === 2 && b.ammo[0] === 10);
});
test("reload, weapon swap, cooldown and three distinct abilities", () => {
  const { w, a } = setup();
  a.ammo[0] = 0;
  frames(w, 105);
  assert.equal(a.ammo[0], gun(a).size);
  frames(w, 1, { swap: true });
  assert.equal(a.slot, 1);
  for (let i = 0; i < 3; i++) {
    spawn(w, a, i);
    a.shield = 0;
    a.hurt = 1;
    frames(w, 1, { skill: true });
    assert.ok(a.skill > 0);
    assert.ok([a.dash > 0, a.vy > 14, a.shield === 55][i]);
  }
});
test("complete autonomous match reaches score limit, no escaped or invalid positions", () => {
  const w = world();
  let played = 0;
  while (!w.over && played < 29000) {
    step(w, [], dt);
    played++;
    if (played % 60 === 0)
      for (const p of w.players)
        assert.ok(
          Math.abs(p.x) < 25 && Math.abs(p.z) < 32 && p.y >= 0 && p.y < 12,
        );
    w.events.length = 0;
  }
  assert.equal(Math.max(...w.score), limit);
  assert.equal(
    w.score[0] + w.score[1],
    w.players.reduce((s, p) => s + p.deaths, 0),
  );
});
test("time limit freezes score and prevents simulation beyond results", () => {
  const { w } = setup();
  w.clock = 0.001;
  frames(w, 1);
  assert.ok(w.over);
  const before = structuredClone(w);
  frames(w, 5, { fire: true });
  assert.deepEqual(w, before);
});
test("team marks have an expiry, a cooldown and stop at walls", () => {
  const { w, a } = setup();
  a.x = 0;
  a.z = 27;
  frames(w, 3, { ping: true });
  assert.equal(w.marks.length, 1);
  assert.equal(w.marks[0].team, a.team);
  assert.equal(w.marks[0].z, 24);
  frames(w, 302);
  assert.equal(w.marks.length, 0);
});

test("air momentum survives neutral input and holding crouch buffers a landing slide", () => {
  const { w, a } = setup();
  Object.assign(a, { x: 23, z: 20 });
  frames(w, 20, { z: 1, run: true });
  frames(w, 1, { z: 1, duck: true });
  frames(w, 1, { jump: true, z: 1 });
  const initial = -a.vz;
  frames(w, 18);
  assert.ok(-a.vz > initial * 0.9);
  frames(w, 62, { duck: true });
  assert.ok(a.ground && a.low);
});
test("landing slide engages directly from an airborne sprint", () => {
  const { w, a } = setup();
  Object.assign(a, { x: 23, z: 20, y: 0.1, ground: false, vy: -8, vz: -9 });
  frames(w, 2, { duck: true });
  assert.ok(a.slide > 0 && a.vz < -10);
});
for (const [id, x, z, h] of [
  [1, 0, 19.6, 3.6],
  [2, 17, 17.5, 3.3],
  [3, 5, 13, 2.6],
]) {
  test(
    "map " + id + " has a climbable upper route and a complete bot match",
    () => {
      const w = world(id),
        p = w.players[0];
      Object.assign(p, { bot: false, x, z, yaw: 0 });
      frames(w, 66, { run: true, z: 1 });
      assert.ok(p.y >= h - 0.01);
      p.bot = true;
      let elapsed = 0;
      while (!w.over && elapsed++ < 28810) {
        step(w, [], dt);
        w.events.length = 0;
        if (elapsed % 120 === 0)
          for (const q of w.players) {
            assert.ok(
              q.map === id &&
                Math.abs(q.x) < 25 &&
                Math.abs(q.z) < 32 &&
                q.y >= 0 &&
                q.y < 15,
            );
          }
      }
      assert.equal(Math.max(...w.score), limit);
    },
  );
}
