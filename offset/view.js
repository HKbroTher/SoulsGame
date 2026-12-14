import { maps } from "./maps.js";
import { district } from "./districts.js";
import { reflections } from "./finish.js";
import * as T from "../lib/three.module.js";
import { arena } from "./arena.js";
import { runner, emitter, texture, group, glow, mesh } from "./models.js";
import { eye, vector, gun, clamp, angle, sight } from "./game.js";
import { prefs } from "./input.js";
const { sin, cos, max, min, hypot, PI, random } = Math;
export function createView(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.autoClear = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(84, 1, 0.045, 185);
  let active = -1,
    level,
    animate,
    landing = 0,
    lastVy = 0,
    grounded = true;
  function loadMap(id) {
    if (id === active) return;
    if (level) {
      scene.remove(level);
      level.traverse((o) => {
        o.geometry?.dispose();
        o.shadow?.dispose();
        // Shared finishes and the scan atlas live for the duration of the client.
        if (o.material && !o.material.vertexColors) {
          if (o.material.map?.isCanvasTexture) o.material.map.dispose();
          o.material.dispose();
        }
      });
    }
    level = new T.Scene();
    animate =
      id === 0 ? arena(level, renderer) : district(level, renderer, maps[id]);
    scene.background = level.background;
    scene.fog = level.fog;
    scene.add(level);
    key.color.setHex([0xfff6e9, 0xffd4a1, 0xbcd6ff, 0xffdef6][id]);
    rim.color.setHex([0xb6d8ff, 0xffb05e, 0x6ce7ff, 0xff73da][id]);
    active = id;
    landing = lastVy = 0;
    grounded = true;
    alt = null;
    ads = roll = kick = running = swayYaw = 0;
    for (const effect of [...tracers, ...bits]) effect.visible = false;
  }
  const hand = new T.Scene(),
    near = new T.PerspectiveCamera(61, 1, 0.014, 4);
  scene.environment = hand.environment = reflections();
  scene.environmentIntensity = 0.45;
  hand.environmentIntensity = 0.63;
  const rim = new T.DirectionalLight(0xb6d8ff, 2.35);
  rim.position.set(4, 1, -4);
  hand.add(rim);
  const key = new T.DirectionalLight(0xfff6e9, 1.86);
  key.position.set(-3, 6, 2);
  hand.add(key, new T.HemisphereLight(0xeaf5ff, 0xaeb3bf, 0.52));
  const rigs = [0, 1, 2, 3].map((n) => emitter(hand, n));
  const flash = mesh(hand, new T.OctahedronGeometry(0.08), glow(0xffe34e));
  function resize() {
    renderer.setPixelRatio(min(window.devicePixelRatio, 1.45));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = near.aspect = innerWidth / innerHeight;
    near.updateProjectionMatrix();
  }
  resize();
  addEventListener("resize", resize);
  const bodies = [],
    templates = new Map();
  // One buffer set per team. Clone only the independent transforms.
  function cloneRunner(template) {
    const root = template.root.clone();
    scene.add(root);
    const part = (name) => root.getObjectByName(name);
    return {
      root,
      body: part("torso"),
      arms: part("arms"),
      legs: [0, 1].map((i) => ({
        leg: part("hip" + i),
        knee: part("knee" + i),
      })),
    };
  }
  const blob = texture(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 1, 48, 48, 47);
    g.addColorStop(0, "#000a");
    g.addColorStop(1, "#0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });
  const tracers = Array.from({ length: 48 }, () => {
    const beam = mesh(
      scene,
      new T.BoxGeometry(0.023, 0.023, 1),
      glow(0xffffff),
    );
    beam.visible = false;
    beam.castShadow = false;
    return beam;
  });
  const bits = Array.from({ length: 120 }, () => {
    const dot = mesh(
      scene,
      new T.BoxGeometry(0.05, 0.05, 0.05),
      glow(0xffffff),
    );
    dot.visible = false;
    dot.castShadow = false;
    dot.vel = new T.Vector3();
    return dot;
  });
  let running = 0,
    swayYaw = 0,
    beamId = 0,
    part = 0,
    phase = 0,
    ads = 0,
    kick = 0,
    roll = 0,
    alt = null,
    last = 0;
  function effect(e, w, p) {
    if (e.type !== "shot") return;
    const a = w.players[e.id],
      me = a === p,
      enemy = a.team !== p.team;
    if (me) kick = 1;
    const [x, y, z] = vector(a.yaw, a.pitch);
    const origin = new T.Vector3(
      a.x + x * 0.76,
      eye(a) + y * 0.76 - 0.23,
      a.z + z * 0.76,
    );
    if (me) {
      origin.addScaledVector(
        new T.Vector3(cos(a.yaw), 0, sin(a.yaw)),
        0.28 * (1 - ads),
      );
      origin.y += 0.17 * ads;
    }
    const end = new T.Vector3(...e.to);
    const beam = tracers[beamId++ % tracers.length];
    beam.position.copy(origin).lerp(end, 0.5);
    beam.lookAt(end);
    beam.scale.z = origin.distanceTo(end);
    beam.material.color.setHex(enemy ? 0xff5426 : 0xeeff87);
    beam.visible = true;
    beam.ttl = 0.061;
    for (let j = 0; j < (e.kill ? 26 : 5); j++) {
      const dot = bits[part++ % bits.length];
      dot.position.copy(end);
      dot.vel.set(random() * 6 - 3, random() * 5, random() * 6 - 3);
      dot.scale.setScalar(e.kill ? 3 : 1);
      dot.ttl = 0.09 + random() * (e.kill ? 0.39 : 0.17);
      dot.visible = true;
      dot.material.color.setHex(e.hit != null ? 0x19faff : 0xffb719);
    }
  }
  const pos = new T.Vector3();
  function project(x, y, z) {
    pos.set(x, y, z).project(camera);
    if (pos.z > 1 || pos.z < 0) return null;
    return [((1 + pos.x) * innerWidth) / 2, ((1 - pos.y) * innerHeight) / 2];
  }
  function draw(w, p, dt, t) {
    loadMap(w.map);
    animate?.(dt);
    const damp = (a, b, s) => T.MathUtils.damp(a, b, s, dt);
    for (const q of w.players) {
      if (!bodies[q.id] || bodies[q.id].enemy !== (q.team !== p.team)) {
        const old = bodies[q.id];
        if (old) scene.remove(old.root);
        const enemy = q.team !== p.team;
        if (!templates.has(enemy))
          templates.set(enemy, runner(new T.Group(), enemy));
        const model = cloneRunner(templates.get(enemy));
        const shadow =
          old?.shadow ??
          mesh(
            scene,
            new T.PlaneGeometry(1.74, 1.45),
            new T.MeshBasicMaterial({
              map: blob,
              transparent: true,
              depthWrite: false,
            }),
          );
        shadow.rotation.x = -PI / 2;
        shadow.castShadow = false;
        bodies[q.id] = { ...model, enemy: q.team !== p.team, shadow, phase: 0 };
        model.root.traverse((m) => (m.castShadow = false));
      }
      const r = bodies[q.id];
      r.shadow.visible = r.root.visible = q.alive && q !== p;
      if (!r.root.visible) continue;
      const { root, body, legs, arms } = r;
      pos.set(q.x, q.y, q.z);
      if (root.position.distanceTo(pos) > 2) root.position.copy(pos);
      root.position.lerp(pos, 1 - Math.exp(-dt * 46));
      root.rotation.y = -q.yaw;
      let floor = 0;
      for (const b of maps[w.map].boxes)
        if (
          b.top <= q.y + 0.05 &&
          q.x > b.l &&
          q.x < b.r &&
          q.z > b.n &&
          q.z < b.f
        )
          floor = max(floor, b.top);
      r.shadow.position.set(q.x, floor + 0.022, q.z);
      const speed = hypot(q.vx, q.vz);
      r.phase += speed * dt * 2.3;
      const stride = sin(r.phase) * min(1, speed / 6);
      body.position.y = damp(
        body.position.y,
        q.low ? 0.48 : 1 - 0.04 * Math.abs(stride),
        22,
      );
      body.rotation.x = q.run ? -0.21 : 0;
      arms.rotation.x = q.pitch + (q.run ? 0.12 : 0) + (q.reload ? -0.65 : 0);
      for (let j = 0; j < 2; j++) {
        const a = j ? -1 : 1,
          k = legs[j];
        k.leg.position.y = body.position.y - 0.04;
        k.leg.rotation.x = q.low
          ? 1.24 + a * 0.25
          : q.ground
            ? stride * 0.72 * a
            : 0.62 + a * 0.36;
        k.knee.rotation.x = q.low
          ? -1.67
          : q.ground
            ? -max(0, -a * cos(r.phase)) * 0.82 * min(1, speed / 6)
            : -0.97;
      }
    }
    for (const part of [...tracers, ...bits])
      if (part.visible) {
        part.ttl -= dt;
        if (part.ttl <= 0) part.visible = false;
        if (part.vel) {
          part.vel.y -= 15 * dt;
          part.position.addScaledVector(part.vel, dt);
          part.rotation.x += dt * 8;
        }
      }
    const speed = hypot(p.vx, p.vz),
      g = gun(p);
    phase += speed * dt * 2.36;
    ads = damp(ads, p.ads ? 1 : 0, 18);
    if (alt == null || Math.abs(alt - eye(p)) > 2) alt = eye(p);
    alt = damp(alt, p.alive ? eye(p) : p.y + 0.42, 23);
    if (p.ground && !grounded && lastVy < -5)
      landing = Math.min(0.125, -lastVy * 0.009);
    grounded = p.ground;
    lastVy = p.vy;
    landing = damp(landing, 0, 13);
    const walk = p.ground ? min(1, speed / 8) * (1 - ads) : 0;
    const lateral = clamp((cos(p.yaw) * p.vx + sin(p.yaw) * p.vz) / 9, -1, 1);
    roll = damp(
      roll,
      (p.slide > 0 ? -0.061 : p.dash > 0 ? 0.04 : -lateral * 0.018) * (1 - ads),
      12,
    );
    camera.fov = damp(
      camera.fov,
      prefs.fov / (1 + ads * (g.zoom - 1)) +
        (p.dash > 0 ? 12 : ads < 0.15 ? clamp((speed - 6.4) * 1.3, 0, 8) : 0),
      14,
    );
    camera.updateProjectionMatrix();
    camera.position.set(
      p.x,
      alt - landing * (1 - ads * 0.75) + sin(phase * 2) * 0.019 * walk,
      p.z,
    );
    camera.rotation.set(p.pitch + kick * 0.009, -p.yaw, roll, "YXZ");
    renderer.clear();
    renderer.render(scene, camera);
    if (!p.alive) return;
    const idx = p.slot ? 3 : p.kit;
    for (let i = 0; i < 4; i++) rigs[i].visible = i === idx;
    const rig = rigs[idx],
      reload = sin((PI * p.reload) / g.load),
      run = (running = damp(running, p.run ? 1 : 0, 15));
    rig.readout(p.ammo[p.slot], g.size);
    swayYaw = damp(swayYaw, clamp(angle(p.yaw - last), -0.08, 0.08), 14);
    const sway = swayYaw * (1 - ads * 0.8);
    last = p.yaw;
    const swing = 0.018 * walk * (1 + run);
    rig.position.set(
      (0.29 + sin(phase) * swing) * (1 - ads) - reload * 0.066,
      -0.247 +
        cos(phase * 2) * swing * 0.51 +
        ads * (idx === 2 ? 0.04 : 0.078) -
        reload * 0.085 -
        p.swap * 0.67 -
        kick * 0.004 +
        sin(t * 2) * 0.002,
      -0.509 + ads * 0.196 + kick * 0.045,
    );
    rig.rotation.set(
      (1 - ads) * (0.044 + run * -0.19) + kick * 0.061 + reload * 0.49,
      (1 - ads) * 0.192 + sway * 0.32 + reload * 0.42,
      (1 - ads) * (-0.046 + walk * sin(phase) * 0.034) + reload * 0.89,
    );
    flash.visible = kick > 0.59;
    if (flash.visible) {
      flash.position
        .copy(rig.position)
        .add(
          pos
            .set(0, 0.01, -[0.89, 0.71, 1.06, 0.51][idx])
            .applyEuler(rig.rotation),
        );
      flash.rotation.z = t * 90;
      flash.scale.set(0.64, 0.74, 1.68);
    }
    kick = damp(kick, 0, 19);
    renderer.clearDepth();
    renderer.render(hand, near);
  }
  return { draw, project, effect };
}
