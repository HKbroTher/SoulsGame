import * as T from "../lib/three.module.js";
import { mergeGeometries } from "../lib/BufferGeometryUtils.js";
const ink = 0x181c22,
  dark = 0x303640,
  white = 0xeeeee8,
  lime = 0xcaff00,
  orange = 0xff4c13,
  blue = 0x12deff;
export const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
};
const palette = new Map();
function material(c) {
  if (c.isMaterial) return c;
  if (!palette.has(c))
    palette.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.54,
        metalness: 0.09,
      }),
    );
  return palette.get(c);
}
export const glow = (c) => new T.MeshBasicMaterial({ color: c });
export function mesh(parent, geo, c, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, material(c));
  parent.add(o);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
export function box(p, c, x, y, z, w, h, d, b = 0) {
  if (!b) return mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
  const r = Math.min(b, w * 0.48, h * 0.48, d * 0.48),
    a = w * 0.5 - r,
    f = h * 0.5 - r;
  const path = new T.Shape();
  path.moveTo(-a, -f);
  path.lineTo(a, -f);
  path.lineTo(a, f);
  path.lineTo(-a, f);
  path.closePath();
  const g = new T.ExtrudeGeometry(path, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelThickness: r,
    bevelSize: r,
  });
  return mesh(p, g.translate(0, 0, -d * 0.5 + r), c, x, y, z);
}
export function cylinder(p, c, x, y, z, r, h, ax = 0, n = 16) {
  const o = mesh(p, new T.CylinderGeometry(r, r, h, n), c, x, y, z);
  if (ax === 1) o.rotation.x = Math.PI / 2;
  if (ax === 2) o.rotation.z = Math.PI / 2;
  return o;
}
function oval(p, c, x, y, z, w, h, d) {
  return mesh(p, new T.SphereGeometry(1, 20, 14).scale(w, h, d), c, x, y, z);
}
export function cable(p, c, pts, r) {
  return mesh(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map((a) => new T.Vector3(...a))),
      20,
      r,
      8,
      false,
    ),
    c,
  );
}
// Combine the opaque surfaces of each animated part with vertex colours.
export function pack(root) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    sets = new Map();
  root.traverse((m) => {
    if (!m.isMesh) return;
    const src = m.material,
      mat =
        src.map || src.transparent
          ? src
          : src.isMeshBasicMaterial
            ? flat
            : paint;
    const g = (
      m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    ).applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    if (mat.vertexColors) {
      const buf = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < buf.length; i += 3) src.color.toArray(buf, i);
      g.setAttribute("color", new T.BufferAttribute(buf, 3));
    }
    if (!sets.has(mat)) sets.set(mat, []);
    sets.get(mat).push(g);
  });
  root.clear();
  for (const [m, geos] of sets) mesh(root, mergeGeometries(geos), m);
  return root;
}
const flat = new T.MeshBasicMaterial({ vertexColors: true }),
  paint = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.57,
    metalness: 0.1,
  });
export function texture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function decal(p, map, x, y, z, w, h, rot = 0, ground = false) {
  const m = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const o = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z);
  o.rotation.order = "YXZ";
  o.rotation.y = rot;
  if (ground) o.rotation.x = -Math.PI / 2;
  o.castShadow = false;
  return o;
}
const lamp = glow(lime),
  hot = glow(orange);
export function runner(parent, enemy) {
  const shell = enemy ? 0xff461f : white,
    accent = enemy ? 0xff2858 : blue,
    light = glow(accent);
  const root = group(parent),
    body = group(root, 0, 1, 0),
    armor = group(body);
  oval(armor, ink, 0, 0.21, 0, 0.288, 0.4, 0.18);
  box(armor, dark, 0, 0.03, 0, 0.48, 0.21, 0.36, 0.07);
  box(armor, shell, 0, 0.35, -0.05, 0.6, 0.38, 0.39, 0.09);
  box(armor, ink, 0, 0.37, -0.24, 0.39, 0.18, 0.055, 0.02);
  box(armor, light, 0, 0.38, -0.27, 0.32, 0.047, 0.02);
  box(armor, shell, 0, 0.35, 0.2, 0.48, 0.52, 0.26, 0.06);
  box(armor, ink, 0, 0.35, 0.331, 0.27, 0.34, 0.024, 0.01);
  for (let j = 0; j < 5; j++)
    box(armor, dark, 0, 0.27 + j * 0.044, 0.349, 0.235, 0.022, 0.026);
  box(armor, light, 0, 0.48, 0.354, 0.207, 0.021, 0.018);
  for (const s of [-1, 1]) {
    box(armor, dark, s * 0.19, 0.35, -0.25, 0.036, 0.365, 0.043).rotation.z =
      -s * 0.32;
    box(armor, accent, s * 0.22, 0.29, -0.279, 0.044, 0.09, 0.02);
  }
  for (const s of [-1, 1]) {
    box(armor, ink, s * 0.19, 0.34, 0.31, 0.08, 0.43, 0.08, 0.021);
    box(armor, light, s * 0.19, 0.34, 0.36, 0.033, 0.34, 0.02);
    box(armor, white, s * 0.22, 0.02, 0.01, 0.15, 0.18, 0.39, 0.034);
    cable(
      armor,
      lamp,
      [
        [s * 0.15, 0.7, 0.04],
        [s * 0.23, 0.73, 0.28],
        [s * 0.18, 0.4, 0.36],
      ],
      0.021,
    );
  }
  cylinder(armor, ink, 0, 0.53, 0, 0.145, 0.19);
  oval(armor, shell, 0, 0.702, 0, 0.216, 0.242, 0.247).rotation.x = -0.35;
  oval(armor, ink, 0, 0.679, -0.119, 0.208, 0.185, 0.172);
  box(armor, light, 0, 0.696, -0.28, 0.217, 0.028, 0.022, 0.008);
  box(armor, shell, 0, 0.877, 0.102, 0.28, 0.079, 0.42, 0.036).rotation.x =
    -0.19;
  for (const s of [-1, 1]) {
    cylinder(armor, ink, 0.19 * s, 0.7, 0.012, 0.1, 0.09, 2);
    cylinder(armor, light, 0.238 * s, 0.7, 0.012, 0.063, 0.012, 2);
    cylinder(armor, dark, 0.247 * s, 0.7, 0.012, 0.04, 0.013, 2);
  }
  pack(armor);
  const arms = group(body, 0, 0.39, 0);
  for (const s of [-1, 1]) {
    oval(arms, ink, 0.327 * s, 0.012, 0, 0.134, 0.158, 0.152);
    box(arms, shell, 0.35 * s, 0.057, 0, 0.228, 0.185, 0.322, 0.075);
    box(arms, dark, 0.466 * s, 0.041, 0, 0.016, 0.095, 0.18, 0.006);
    box(arms, light, 0.476 * s, 0.055, 0, 0.011, 0.02, 0.164);
    box(
      arms,
      ink,
      s * 0.33,
      -0.118,
      -0.129,
      0.185,
      0.215,
      0.399,
      0.07,
    ).rotation.x = -0.65;
    box(
      arms,
      shell,
      s * 0.226,
      -0.162,
      -0.392,
      0.163,
      0.19,
      0.392,
      0.052,
    ).rotation.y = s * 0.5;
    oval(arms, ink, s * 0.137, -0.13, -0.543, 0.104, 0.115, 0.13);
  }
  box(arms, ink, 0.09, -0.08, -0.48, 0.18, 0.22, 0.83, 0.036);
  box(arms, white, 0.09, -0.052, -0.51, 0.194, 0.154, 0.55, 0.032);
  box(arms, light, 0.09, -0.07, -0.9, 0.112, 0.105, 0.03);
  pack(arms);
  const legs = [-1, 1].map((s) => {
    const leg = group(root, s * 0.155, 0.96, 0),
      thigh = group(leg);
    box(thigh, ink, 0, -0.215, 0, 0.245, 0.48, 0.27, 0.076);
    box(thigh, dark, s * 0.081, -0.203, -0.04, 0.124, 0.334, 0.28, 0.043);
    box(thigh, shell, 0, -0.39, -0.08, 0.21, 0.196, 0.2, 0.041);
    pack(thigh);
    const knee = group(leg, 0, -0.43, 0);
    box(knee, ink, 0, -0.225, 0, 0.175, 0.47, 0.183, 0.055);
    box(knee, shell, 0, -0.185, -0.036, 0.192, 0.3, 0.223, 0.044);
    box(knee, light, 0, -0.245, -0.144, 0.128, 0.028, 0.02);
    box(knee, ink, 0, -0.444, -0.042, 0.199, 0.16, 0.38, 0.04);
    pack(knee);
    return { leg, knee };
  });
  return { root, body, arms, legs };
}
// Original arcade emitters share a visual design system with the arena.
export function emitter(parent, id) {
  const rig = group(parent),
    p = group(rig),
    length = [0.74, 0.54, 0.93, 0.34][id],
    tint = [lime, orange, 0x6dcaff, white][id],
    light = glow(tint);
  const a = length;
  box(p, ink, 0, 0, -a * 0.4, 0.144, 0.17, a * 0.92, 0.019);
  box(p, white, 0, 0.027, -a * 0.47, 0.178, 0.133, a * 0.83, 0.023);
  box(p, dark, 0, -0.064, -a * 0.32, 0.149, 0.084, a * 0.78, 0.016);
  box(p, tint, 0, 0.034, -a * 0.69, 0.184, 0.135, 0.135, 0.018);
  cylinder(p, ink, 0, 0.01, -a * 0.93, 0.066, 0.206, 1);
  cylinder(p, light, 0, 0.01, -a - 0.024, 0.07, 0.02, 1);
  cylinder(p, dark, 0, 0.01, -a - 0.062, 0.073, 0.062, 1);
  cylinder(p, ink, 0, 0.01, -a - 0.095, 0.055, 0.02, 1);
  box(p, ink, 0, 0.097, -a * 0.38, 0.107, 0.034, a * 0.58, 0.01);
  for (let i = 0; i < 9; i++)
    box(p, dark, 0, 0.118, -0.07 - i * a * 0.045, 0.128, 0.014, 0.016, 0.004);
  for (const s of [-1, 1]) {
    box(p, ink, s * 0.087, 0.042, -a * 0.41, 0.012, 0.041, 0.174, 0.004);
    box(p, light, s * 0.094, 0.044, -a * 0.37, 0.005, 0.009, 0.071);
    for (let i = 0; i < 5; i++)
      box(
        p,
        ink,
        s * 0.091,
        0.045,
        -a * 0.65 - i * 0.016,
        0.009,
        0.048,
        0.008,
        0.003,
      ).rotation.x = 0.28;
    for (let i = 0; i < 3; i++)
      cylinder(
        p,
        dark,
        s * 0.09,
        -0.01,
        -a * (0.12 + 0.16 * i),
        0.008,
        0.008,
        2,
        8,
      );
  }
  box(p, dark, 0, 0.006, 0.013, 0.164, 0.168, 0.162, 0.024);
  box(p, white, 0, 0.014, 0.063, 0.178, 0.128, 0.071, 0.016);
  for (const s of [-1, 1]) {
    box(p, dark, s * 0.064, 0.084, 0.028, 0.041, 0.025, 0.121, 0.009);
    box(p, tint, s * 0.064, 0.097, 0.029, 0.019, 0.004, 0.087);
    cylinder(p, ink, s * 0.075, 0.033, 0.099, 0.007, 0.01, 1, 8);
    cylinder(p, 0x677077, s * 0.075, 0.033, 0.105, 0.003, 0.003, 1, 6);
    box(p, ink, s * 0.089, 0.017, 0.052, 0.01, 0.077, 0.046, 0.004);
  }
  for (let i = 0; i < 4; i++)
    box(p, 0x677077, 0, 0.089, 0.037 - i * 0.022, 0.071, 0.005, 0.009);

  box(p, ink, 0, 0.014, 0.101, 0.142, 0.092, 0.02, 0.008);
  for (let i = 0; i < 4; i++)
    box(p, light, -0.043 + i * 0.028, -0.011, 0.113, 0.021, 0.009, 0.004);
  if (id === 2) {
    for (const z of [-0.13, -0.36]) {
      mesh(p, new T.TorusGeometry(0.083, 0.016, 10, 32), ink, 0, 0.207, z);
      mesh(
        p,
        new T.TorusGeometry(0.069, 0.003, 6, 32),
        light,
        0,
        0.207,
        z + 0.014,
      );
    }
  } else {
    for (const s of [-1, 1]) {
      box(
        p,
        ink,
        s * 0.06,
        0.157,
        -0.11,
        0.018,
        0.105,
        0.056,
        0.007,
      ).rotation.z = 0.16 * s;
      box(p, light, s * 0.044, 0.136, -0.078, 0.017, 0.011, 0.008);
    }
    box(p, ink, 0, 0.21, -0.11, 0.126, 0.018, 0.056, 0.007);
    box(p, dark, 0, 0.216, -0.11, 0.092, 0.01, 0.047, 0.004);
    for (let j = -2; j <= 2; j++)
      box(p, ink, j * 0.014, 0.222, -0.11, 0.007, 0.004, 0.032);
    for (const s of [-1, 1]) {
      box(p, dark, s * 0.068, 0.155, -0.11, 0.017, 0.056, 0.04, 0.006);
      cylinder(p, tint, s * 0.08, 0.15, -0.11, 0.014, 0.017, 2);
      cylinder(p, ink, s * 0.09, 0.15, -0.11, 0.009, 0.005, 2);
    }
  }
  if (id !== 3) {
    cable(
      p,
      ink,
      [
        [-0.077, 0.04, -0.09],
        [-0.136, 0.072, -0.17],
        [-0.113, 0.071, -a * 0.62],
      ],
      0.014,
    );
    cable(
      p,
      light,
      [
        [-0.088, 0.054, -0.09],
        [-0.142, 0.087, -0.17],
        [-0.116, 0.084, -a * 0.62],
      ],
      0.008,
    );
  }
  // Interchangeable cartridge shrouds, each with a distinct silhouette.
  if (id === 1) {
    for (const side of [-1, 1]) {
      const cell = group(p, side * 0.122, 0.006, -0.34);
      cylinder(cell, ink, 0, 0, 0, 0.061, 0.294, 1, 12);
      cylinder(cell, orange, 0, 0, -0.015, 0.062, 0.196, 1, 12);
      for (let j = 0; j < 5; j++)
        cylinder(cell, dark, 0, 0, -0.11 + 0.034 * j, 0.064, 0.009, 1, 12);
      cylinder(cell, light, 0, 0, 0.146, 0.044, 0.009, 1, 12);
      cylinder(cell, ink, 0, 0, 0.151, 0.031, 0.01, 1, 12);
    }
  } else if (id === 2) {
    for (const side of [-1, 1]) {
      box(p, dark, side * 0.092, 0.085, -0.56, 0.033, 0.1, 0.62, 0.013);
      box(p, light, side * 0.092, 0.135, -0.56, 0.012, 0.003, 0.46);
      box(p, white, side * 0.113, 0.006, -0.45, 0.052, 0.16, 0.29, 0.022);
      for (let i = 0; i < 4; i++)
        box(
          p,
          ink,
          side * 0.124,
          0.089,
          -0.41 - i * 0.024,
          0.021,
          0.007,
          0.009,
        );
    }
  } else if (id === 3) {
    box(p, white, 0, -0.035, -0.13, 0.203, 0.114, 0.212, 0.024);
    box(p, tint, 0, 0.024, -0.05, 0.182, 0.102, 0.04, 0.012);
  }
  const stamp = texture(384, 132, (c) => {
    c.fillStyle = "#14161a";
    c.fillRect(0, 0, 384, 132);
    c.fillStyle = "#e9ede8";
    c.font = "bold 74px Arial";
    c.fillText(["V/09", "F/22", "P/07", "D/04"][id], 12, 85);
    for (let j = 0; j < 24; j++) c.fillRect(202 + j * 7, 15, (j % 3) + 2, 98);
    c.fillStyle = "#caff00";
    c.fillRect(13, 101, 162, 9);
  });
  decal(p, stamp, 0, 0.028, 0.112, 0.119, 0.041);
  // Segmented gauntlets and fabric underlayer.
  const arm = group(p, -0.115, -0.138, -a * 0.54);
  oval(arm, ink, 0.03, 0.03, 0, 0.088, 0.089, 0.122);
  for (let j = 0; j < 4; j++)
    box(arm, dark, 0.04, 0.064, -0.081 + j * 0.046, 0.155, 0.068, 0.042, 0.012);
  box(arm, ink, -0.044, 0.072, 0.045, 0.066, 0.13, 0.068, 0.022).rotation.x =
    -0.4;
  const sleeve = group(arm, -0.037, -0.02, 0.032);
  sleeve.rotation.order = "YXZ";
  sleeve.rotation.y = -0.78;
  sleeve.rotation.x = 0.71;
  cylinder(sleeve, ink, 0, 0, 0.27, 0.083, 0.56, 1);
  for (let j = 0; j < 10; j++)
    cylinder(
      sleeve,
      j === 3 ? tint : dark,
      0,
      0,
      0.07 + j * 0.022,
      0.091,
      0.014,
      1,
    );
  box(sleeve, white, 0, 0, 0.38, 0.185, 0.182, 0.29, 0.048);
  oval(p, ink, 0.036, -0.123, 0.055, 0.086, 0.122, 0.105);
  pack(p);
  const gauge = group(rig, 0, 0.011, 0.118);
  const display = texture(256, 128, () => {});
  const c = display.image.getContext("2d");
  decal(gauge, display, 0, 0, 0, 0.119, 0.059);
  let prior = -1;
  rig.readout = (n, capacity) => {
    if (prior === n) return;
    prior = n;
    c.fillStyle = "#111719";
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = n / capacity > 0.2 ? "#caff00" : "#ff5424";
    c.font = "bold 94px monospace";
    c.fillText(String(n).padStart(2, "0"), 7, 91);
    c.fillRect(12, 103, (230 * n) / capacity, 12);
    c.font = "bold 24px monospace";
    c.fillText(["VX09", "FX22", "PR07", "D004"][id], 155, 44);
    for (let i = 0; i < 15; i++) c.fillRect(148 + i * 6, 60, (i % 3) + 1, 26);
    display.needsUpdate = true;
  };
  return rig;
}
