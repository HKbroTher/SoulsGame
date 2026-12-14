import { RoundedBoxGeometry } from "../lib/RoundedBoxGeometry.js";
import { contour, inlay } from "./surfaces.js";
import { finish, project, weave, glass } from "./finish.js";
import * as T from "../lib/three.module.js";
import { mergeGeometries } from "../lib/BufferGeometryUtils.js";
const ink = 0x181c22,
  dark = 0x303640,
  white = 0xe6e5e1,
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
  const radius = Math.min(b, w * 0.48, h * 0.48, d * 0.48);
  return mesh(
    p,
    new RoundedBoxGeometry(
      w,
      h,
      d,
      b >= 0.005 && Math.max(w, h, d) < 1 ? 3 : 1,
      radius,
    ),
    c,
    x,
    y,
    z,
  );
}
export function cylinder(p, c, x, y, z, r, h, ax = 0, n = 32) {
  const o = mesh(p, new T.CylinderGeometry(r, r, h, n), c, x, y, z);
  if (ax === 1) o.rotation.x = Math.PI / 2;
  if (ax === 2) o.rotation.z = Math.PI / 2;
  return o;
}
function oval(p, c, x, y, z, w, h, d) {
  return mesh(p, new T.SphereGeometry(1, 32, 20).scale(w, h, d), c, x, y, z);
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
export function pack(root, level = false) {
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
            : finish(src.color, level);
    const g = (
      m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    ).applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    if (mat.userData.period) project(g, mat);
    if (mat.vertexColors) {
      const buf = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < buf.length; i += 3) src.color.toArray(buf, i);
      g.setAttribute("color", new T.BufferAttribute(buf, 3));
    }
    if (!sets.has(mat)) sets.set(mat, []);
    sets.get(mat).push(g);
  });
  root.clear();
  for (const [m, geos] of sets) {
    const batch = mesh(root, mergeGeometries(geos), m);
    if (m.transparent) batch.castShadow = false;
  }
  return root;
}
const flat = new T.MeshBasicMaterial({ vertexColors: true });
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
const transferMaterials = new WeakMap();
export function decal(p, map, x, y, z, w, h, rot = 0, ground = false) {
  const m =
    transferMaterials.get(map) ??
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
  transferMaterials.set(map, m);
  const o = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z);
  o.rotation.order = "YXZ";
  o.rotation.y = rot;
  if (ground) o.rotation.x = -Math.PI / 2;
  o.castShadow = false;
  return o;
}
const lamp = glow(lime),
  rubber = 0x11151b;
function shell(p, c, sections, power, sides, steps) {
  return mesh(p, contour(sections, power, sides, steps), c);
}
function overlay(
  base,
  sides,
  c,
  left,
  right,
  bottom,
  top,
  offset = 0.002,
  lean = 0,
) {
  return mesh(
    base,
    inlay(base.geometry, sides, left, right, bottom, top, offset, lean),
    c,
  );
}
function helmet(armor, paint, light) {
  const head = group(armor, 0, 0.687, -0.075);
  const jaw = shell(
    head,
    0xcecfc8,
    [
      [-0.203, 0.056, 0.075, -0.119],
      [-0.177, 0.107, 0.137, -0.073],
      [-0.116, 0.158, 0.205, -0.018],
      [-0.03, 0.183, 0.222, 0.012],
      [0.075, 0.18, 0.221, 0.026],
      [0.152, 0.139, 0.18, 0.052],
      [0.19, 0.077, 0.108, 0.068],
      [0.202, 0.012, 0.022, 0.08],
    ],
    0.84,
    48,
  );
  overlay(jaw, 48, rubber, 0, 48, 1, 2, 0.0025);
  for (const s of [-1, 1]) {
    const u = s * 14;
    overlay(jaw, 48, ink, u - 2, u + 2, 3.6, 6, 0.003, 0.62 * s);
    for (let j = -1; j <= 1; j++)
      overlay(
        jaw,
        48,
        0x7b858c,
        u + j - 0.17,
        u + j + 0.17,
        4,
        5.7,
        0.005,
        0.44 * s,
      );
  }
  // Single wraparound shield and a curved luminous inlay following the brow.
  shell(
    head,
    glass,
    [
      [-0.182, 0.035, 0.031, -0.192],
      [-0.149, 0.088, 0.058, -0.184],
      [-0.073, 0.14, 0.08, -0.16],
      [0.003, 0.167, 0.097, -0.147],
      [0.066, 0.158, 0.081, -0.143],
      [0.103, 0.129, 0.062, -0.134],
      [0.129, 0.053, 0.039, -0.123],
    ],
    0.82,
    48,
  );
  cable(
    head,
    light,
    [
      [-0.142, 0.028, -0.209],
      [-0.092, 0.014, -0.236],
      [0, 0.008, -0.246],
      [0.092, 0.014, -0.236],
      [0.142, 0.028, -0.209],
    ],
    0.0044,
  );
  const crest = shell(
    head,
    paint,
    [
      [0.043, 0.138, 0.146, 0.072],
      [0.08, 0.17, 0.216, 0.068],
      [0.124, 0.175, 0.243, 0.058],
      [0.155, 0.156, 0.239, 0.091],
      [0.184, 0.119, 0.225, 0.145],
      [0.201, 0.069, 0.202, 0.187],
      [0.217, 0.019, 0.087, 0.297],
      [0.225, 0.003, 0.012, 0.384],
    ],
    0.79,
    48,
  );
  overlay(crest, 48, rubber, 0, 48, 2, 3.3, 0.002);
  for (const s of [-1, 1]) {
    const k = s * 13;
    overlay(crest, 48, 0xbec2c2, k - 1.85, k + 1.85, 3.55, 12, 0.002, -s * 3);
    overlay(crest, 48, rubber, k - 1.7, k + 1.7, 3.9, 11.5, 0.004, -s * 2.7);
    for (let i = 0; i < 5; i++) {
      const d = i * 0.48 - 0.9;
      overlay(
        crest,
        48,
        0x87919c,
        k - 0.21 + d,
        k + 0.04 + d,
        5,
        9.5,
        0.006,
        -s * 1.68,
      );
    }
    overlay(
      crest,
      48,
      ink,
      s * 18 - 0.12,
      s * 18 + 0.12,
      4.5,
      16,
      0.0025,
      -s * 4,
    );
    overlay(
      crest,
      48,
      white,
      s * 19 - 0.29,
      s * 19 + 0.29,
      5.4,
      13,
      0.002,
      -s * 2.5,
    );
    const ear = group(head, 0.166 * s, 0.01, 0.025);
    for (const [r, x, c] of [
      [0.098, 0, rubber],
      [0.081, 0.014, 0x646971],
      [0.074, 0.019, orange],
      [0.066, 0.024, ink],
      [0.041, 0.031, dark],
      [0.027, 0.034, glass],
    ]) {
      cylinder(ear, c, x * s, 0, 0, r, 0.028, 2, 36);
    }
    for (let j = 0; j < 18; j++) {
      const t = (Math.PI * j) / 9;
      box(
        ear,
        dark,
        0.042 * s,
        0.054 * Math.sin(t),
        0.054 * Math.cos(t),
        0.006,
        0.005,
        0.021,
      ).rotation.x = 0.45 - t;
    }
    for (let j = 0; j < 2; j++)
      cable(
        head,
        j ? lamp : rubber,
        [
          [0.125 * s, 0.095, 0.115],
          [0.162 * s, 0.065, 0.274 + j * 0.035],
          [0.146 * s, -0.066, 0.347 + j * 0.035],
          [0.103 * s, -0.238, 0.289],
        ],
        j ? 0.009 : 0.014,
      );
    cable(
      head,
      ink,
      [
        [0.147 * s, -0.067, -0.092],
        [0.136 * s, -0.099, -0.112],
        [0.113 * s, -0.123, -0.147],
        [0.082 * s, -0.164, -0.175],
      ],
      0.009,
    );
    for (let j = 0; j < 6; j++)
      box(
        head,
        ink,
        s * (0.155 - j * 0.002),
        0.135 + j * 0.003,
        0.113 + j * 0.013,
        0.009,
        0.022,
        0.005,
      ).rotation.z = s * 0.39;
  }
}
export function runner(parent, enemy) {
  const paint = enemy ? 0xf5451b : white,
    light = glow(enemy ? 0xff3049 : blue);
  const root = group(parent),
    body = group(root, 0, 1, 0),
    armor = group(body);
  shell(armor, weave, [
    [-0.129, 0.16, 0.098, 0],
    [-0.064, 0.232, 0.164],
    [0.12, 0.182, 0.129],
    [0.264, 0.221, 0.146, -0.018],
    [0.38, 0.294, 0.156, -0.023],
    [0.456, 0.219, 0.137],
    [0.523, 0.124, 0.123, -0.021],
    [0.606, 0.114, 0.096, -0.048],
  ]);
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const band = oval(
      armor,
      rubber,
      0,
      0.462 + t * 0.096,
      -0.032,
      0.154 - 0.02 * t,
      0.023,
      0.14,
    );
    band.rotation.x = 0.15 * Math.sin(i);
  }
  for (let j = 0; j < 3; j++) {
    const y = 0.012 + j * 0.061,
      r = 0.184 + j * 0.008;
    shell(
      armor,
      j === 0 ? rubber : dark,
      [
        [y, r, 0.132],
        [y + 0.022, r + 0.009, 0.151],
        [y + 0.054, r, 0.142],
      ],
      0.75,
      24,
      2,
    );
  }
  shell(
    armor,
    paint,
    [
      [0.169, 0.095, 0.048, -0.114],
      [0.234, 0.193, 0.073, -0.125],
      [0.352, 0.264, 0.09, -0.13],
      [0.404, 0.263, 0.085, -0.108],
      [0.458, 0.148, 0.058, -0.071],
    ],
    0.68,
  );
  for (let j = 0; j < 4; j++)
    box(
      armor,
      ink,
      0.052,
      0.22 + j * 0.016,
      -0.198 - j * 0.004,
      0.069,
      0.007,
      0.012,
      0.003,
    );
  for (const s of [-1, 1]) {
    const hinge = group(armor, s * 0.134, 0.339, -0.216);
    hinge.rotation.y = -s * 0.19;
    cylinder(hinge, ink, 0, 0, 0, 0.034, 0.011, 1);
    cylinder(hinge, 0x8f9290, 0, 0, -0.007, 0.026, 0.01, 1);
    cylinder(hinge, rubber, 0, 0, -0.013, 0.015, 0.01, 1, 6);
  }
  box(armor, rubber, 0, 0.341, -0.225, 0.159, 0.069, 0.024, 0.011);
  box(armor, light, 0, 0.351, -0.238, 0.117, 0.009, 0.005);
  const packShell = group(armor, 0, 0.278, 0.169);
  packShell.rotation.x = -0.09;
  shell(
    packShell,
    paint,
    [
      [-0.216, 0.107, 0.062],
      [-0.16, 0.183, 0.123],
      [0.11, 0.196, 0.131],
      [0.197, 0.169, 0.107],
      [0.215, 0.093, 0.056],
    ],
    0.53,
  );
  box(packShell, ink, 0, 0.012, 0.132, 0.19, 0.25, 0.041, 0.018);
  for (let j = 0; j < 7; j++)
    box(
      packShell,
      dark,
      0,
      -0.07 + j * 0.024,
      0.154,
      0.155,
      0.014,
      0.021,
      0.005,
    ).rotation.x = 0.27;
  box(packShell, light, 0, 0.105, 0.16, 0.15, 0.017, 0.019);
  for (const s of [-1, 1]) {
    cable(
      armor,
      rubber,
      [
        [s * 0.122, 0.157, -0.142],
        [s * 0.199, 0.315, -0.198],
        [s * 0.207, 0.448, -0.127],
        [s * 0.175, 0.468, 0.081],
        [s * 0.189, 0.33, 0.223],
      ],
      0.024,
    );
    box(
      armor,
      0x676769,
      s * 0.182,
      0.285,
      -0.218,
      0.063,
      0.066,
      0.02,
      0.007,
    ).rotation.z = -s * 0.42;
    box(armor, light, s * 0.18, 0.29, -0.231, 0.041, 0.013, 0.005).rotation.z =
      -s * 0.42;
    box(armor, ink, s * 0.212, 0.018, 0.053, 0.109, 0.157, 0.205, 0.028);
    box(armor, paint, s * 0.247, 0.033, 0.053, 0.06, 0.111, 0.18, 0.02);
  }
  helmet(armor, paint, light);
  pack(armor);
  const arms = group(body, 0, 0.395, 0);
  for (const s of [-1, 1]) {
    const arm = group(arms, s * 0.299, 0, 0);
    shell(arm, weave, [
      [-0.242, 0.071, 0.074, -0.195],
      [-0.2, 0.096, 0.101, -0.158],
      [-0.075, 0.098, 0.126, -0.056],
      [0.017, 0.102, 0.109],
      [0.07, 0.063, 0.075],
    ]);
    const guard = shell(
      arm,
      paint,
      [
        [-0.077, 0.082, 0.125, -0.035, s * 0.035],
        [-0.045, 0.104, 0.148, -0.027, s * 0.038],
        [0.019, 0.113, 0.152, -0.008, s * 0.024],
        [0.078, 0.09, 0.114, 0.005],
        [0.104, 0.047, 0.065, 0, -s * 0.028],
      ],
      0.69,
    );
    overlay(guard, 32, ink, 0, 32, 1, 2.8, 0.002);
    overlay(guard, 32, 0xc6c9c2, 0, 32, 3, 3.56, 0.002);
    overlay(guard, 32, rubber, 15, 17.7, 3.9, 10.4, 0.003, s * 1.3);
    for (let j = 0; j < 4; j++)
      overlay(
        guard,
        32,
        j === 3 ? light : 0x777f87,
        15.5 + j * 0.19 * s,
        17.4 + j * 0.19 * s,
        4.8 + j,
        5.25 + j,
        0.005,
      );
    cylinder(arm, ink, 0.132 * s, 0.009, 0, 0.067, 0.019, 2, 28);
    cylinder(arm, light, 0.144 * s, 0.009, 0, 0.042, 0.01, 2, 28);
    cylinder(arm, ink, 0.151 * s, 0.009, 0, 0.034, 0.009, 2, 28);
    const gauntlet = group(arm, 0, -0.203, -0.19);
    gauntlet.rotation.order = "YXZ";
    gauntlet.rotation.y = s * 0.47;
    gauntlet.rotation.x = -1.36;
    shell(gauntlet, ink, [
      [0, 0.08, 0.079],
      [0.12, 0.097, 0.098],
      [0.31, 0.066, 0.069],
      [0.37, 0.068, 0.067],
    ]);
    const gaunt = shell(
      gauntlet,
      paint,
      [
        [0.04, 0.088, 0.086],
        [0.072, 0.11, 0.103],
        [0.14, 0.103, 0.102],
        [0.282, 0.071, 0.084],
        [0.308, 0.069, 0.07],
      ],
      0.71,
    );
    overlay(gaunt, 32, ink, 0, 32, 0.9, 2.6, 0.002);
    overlay(gaunt, 32, 0xc5c7bf, 0, 32, 7.55, 10, 0.002);
    overlay(gaunt, 32, ink, 0, 32, 9.1, 9.46, 0.004);
    const badge = 8 * s - 3;
    overlay(gaunt, 32, dark, badge, badge + 5, 3.2, 7.09, 0.003);
    for (let j = 0; j < 5; j++)
      overlay(
        gaunt,
        32,
        ink,
        badge + 0.55 + j * 0.81,
        badge + 0.98 + j * 0.81,
        3.8,
        6.5,
        0.005,
        0.3,
      );
    for (let j = 0; j < 3; j++)
      cylinder(gauntlet, dark, 0, 0.313 + j * 0.014, 0, 0.077, 0.009, 0, 24);
    oval(gauntlet, weave, 0, 0.407, 0, 0.072, 0.094, 0.079);
  }
  const held = group(arms, 0.064, -0.107, -0.48);
  held.rotation.x = -Math.PI / 2;
  shell(
    held,
    ink,
    [
      [-0.32, 0.057, 0.069],
      [-0.29, 0.092, 0.092],
      [0.182, 0.084, 0.091],
      [0.244, 0.053, 0.062],
      [0.352, 0.047, 0.049],
    ],
    0.52,
  );
  shell(
    held,
    white,
    [
      [-0.159, 0.093, 0.088],
      [-0.123, 0.102, 0.109],
      [0.144, 0.092, 0.104],
      [0.191, 0.081, 0.068],
    ],
    0.63,
  );
  for (let j = 0; j < 7; j++)
    cylinder(
      held,
      j === 3 ? light : dark,
      0,
      0.218 + j * 0.019,
      0,
      0.063,
      0.015,
    );
  cylinder(held, light, 0, 0.351, 0, 0.046, 0.011);
  pack(arms);
  const legs = [-1, 1].map((s) => {
    const leg = group(root, s * 0.127, 0.96, 0),
      thigh = group(leg);
    shell(thigh, weave, [
      [-0.453, 0.078, 0.08],
      [-0.339, 0.092, 0.093],
      [-0.189, 0.116, 0.128, -0.021],
      [-0.064, 0.122, 0.135],
      [0.036, 0.084, 0.099],
    ]);
    for (let i = 0; i < 2; i++)
      cylinder(thigh, ink, 0, -0.159 - i * 0.052, -0.009, 0.134, 0.034);
    shell(
      thigh,
      dark,
      [
        [-0.34, 0.047, 0.08, 0, s * 0.075],
        [-0.239, 0.059, 0.127, 0, s * 0.082],
        [-0.112, 0.048, 0.103, 0.032, s * 0.094],
        [-0.083, 0.025, 0.065, 0.031, s * 0.087],
      ],
      0.67,
    );
    pack(thigh);
    const knee = group(leg, 0, -0.43, 0);
    shell(knee, weave, [
      [-0.404, 0.069, 0.077],
      [-0.239, 0.079, 0.106, 0.03],
      [-0.134, 0.094, 0.11, 0.026],
      [0, 0.088, 0.096],
    ]);
    shell(
      knee,
      paint,
      [
        [-0.33, 0.045, 0.035, -0.053],
        [-0.233, 0.084, 0.054, -0.064],
        [-0.098, 0.092, 0.079, -0.069],
        [-0.015, 0.107, 0.084, -0.081],
        [0.062, 0.071, 0.042, -0.079],
      ],
      0.66,
    );
    box(knee, light, 0, -0.017, -0.167, 0.089, 0.014, 0.006);
    for (let i = 0; i < 3; i++)
      cylinder(knee, rubber, 0, -0.327 - i * 0.028, 0, 0.091, 0.019);
    shell(
      knee,
      ink,
      [
        [-0.521, 0.091, 0.169, -0.057],
        [-0.477, 0.1, 0.189, -0.072],
        [-0.429, 0.096, 0.165, -0.056],
        [-0.37, 0.078, 0.09],
      ],
      0.63,
    );
    box(knee, dark, 0, -0.502, -0.071, 0.192, 0.052, 0.38, 0.023);
    for (let j = 0; j < 4; j++)
      box(
        knee,
        paint,
        0,
        -0.482,
        -0.244 + j * 0.033,
        0.193,
        0.019,
        0.014,
        0.005,
      );
    pack(knee);
    return { leg, knee };
  });
  body.name = "torso";
  arms.name = "arms";
  legs.forEach(({ leg, knee }, i) => {
    leg.name = "hip" + i;
    knee.name = "knee" + i;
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
  // The shell flares around a recessed spine and tapers to the front.
  const chassis = group(p, 0, 0.012, 0);
  chassis.rotation.x = -Math.PI / 2;
  const width = [1, 0.93, 0.95, 0.87][id];
  chassis.scale.x = width;
  shell(
    chassis,
    rubber,
    [
      [-0.064, 0.057, 0.047],
      [-0.044, 0.084, 0.074],
      [a * 0.23, 0.093, 0.088],
      [a * 0.65, 0.087, 0.084],
      [a * 0.89, 0.065, 0.06],
    ],
    0.44,
    40,
  );
  shell(
    chassis,
    0xc9c7bf,
    [
      [0.012, 0.081, 0.069],
      [0.048, 0.101, 0.081],
      [a * 0.25, 0.106, 0.083],
      [a * 0.47, 0.101, 0.082],
      [a * 0.58, 0.096, 0.079],
      [a * 0.62, 0.079, 0.07],
    ],
    0.51,
    48,
  );
  shell(
    chassis,
    0x373d44,
    [
      [a * 0.61, 0.083, 0.066],
      [a * 0.64, 0.097, 0.083],
      [a * 0.72, 0.094, 0.082],
      [a * 0.91, 0.075, 0.07],
    ],
    0.56,
    48,
  );
  for (let j = 0; j < 6; j++) {
    const u = 0.65 + j * 0.035,
      r = 0.106 - j * 0.0036;
    shell(
      chassis,
      j === 1 ? tint : ink,
      [
        [a * u, r - 0.005, 0.082],
        [a * (u + 0.005), r, 0.092],
        [a * (u + 0.016), r, 0.092],
        [a * (u + 0.021), r - 0.005, 0.082],
      ],
      0.65,
      24,
      1,
    );
  }
  const serial = texture(1024, 256, (c, w, h) => {
    c.fillStyle = "#16191c";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#dddcd6";
    c.font = "bold 125px Arial";
    c.fillText(["VECTOR", "FLUX", "PRISM", "DOT"][id], 24, 129, 500);
    c.font = "bold 46px monospace";
    c.fillText("OS   /   SERIAL   0178", 30, 215, 482);
    for (let j = 0; j < 38; j++) c.fillRect(555 + j * 9, 47, 2 + (j % 5), 161);
    c.fillStyle = "#ff5414";
    c.fillRect(926, 43, 56, 169);
  });
  const mark = texture(512, 192, (c) => {
    c.fillStyle = "#15181b";
    c.fillRect(0, 0, 512, 192);
    c.fillStyle = "#d2ff00";
    c.font = "bold 44px monospace";
    c.fillText("OFFSET   //   " + (id + 1), 22, 67);
    c.fillStyle = "#e8e8e0";
    for (let j = 0; j < 26; j++)
      c.fillRect(24 + j * 18, 102, 4, j % 5 === 0 ? 61 : 31);
  });
  for (const s of [-1, 1]) {
    box(
      p,
      dark,
      s * 0.102 * width,
      0.019,
      -a * 0.308,
      0.012,
      0.074,
      a * 0.42,
      0.005,
    );
    decal(
      p,
      serial,
      s * 0.109 * width,
      0.019,
      -a * 0.302,
      a * 0.339,
      0.051,
      (s * Math.PI) / 2,
    );
    for (const z of [0.11, 0.505]) {
      cylinder(p, 0x747b82, s * 0.107 * width, 0.018, -a * z, 0.013, 0.009, 2);
      cylinder(p, ink, s * 0.113 * width, 0.018, -a * z, 0.009, 0.005, 2, 6);
    }
    for (let i = 0; i < 5; i++)
      box(
        p,
        ink,
        s * 0.071,
        0.09,
        -a * (0.43 + i * 0.028),
        0.029,
        0.011,
        0.008,
        0.002,
      ).rotation.y = 0.28 * s;
    box(p, rubber, s * 0.071, 0.088, -a * 0.286, 0.03, 0.016, a * 0.209, 0.006);
    for (let i = 0; i < 5; i++)
      box(
        p,
        i === 0 ? orange : 0x88919a,
        s * 0.071,
        0.097,
        -a * (0.217 + i * 0.035),
        0.024,
        0.004,
        0.008,
        0.001,
      );
  }
  box(p, 0x25292f, 0, 0.071, 0.027, 0.129, 0.047, 0.141, 0.013);
  decal(p, mark, 0, 0.095, 0.028, 0.095, 0.033, 0, true);
  cylinder(p, ink, 0, 0.01, -a * 0.93, 0.066, 0.206, 1);
  cylinder(p, light, 0, 0.01, -a - 0.024, 0.07, 0.02, 1);
  cylinder(p, dark, 0, 0.01, -a - 0.062, 0.073, 0.062, 1);
  cylinder(p, ink, 0, 0.01, -a - 0.095, 0.055, 0.02, 1);
  box(p, ink, 0, 0.097, -a * 0.38, 0.096, 0.034, a * 0.58, 0.01);
  for (let i = 0; i < 9; i++)
    box(p, dark, 0, 0.118, -0.07 - i * a * 0.045, 0.128, 0.014, 0.016, 0.004);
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
  if (id !== 2) {
    const curve = [
      [-0.072, 0.121, -0.108],
      [-0.07, 0.176, -0.108],
      [-0.053, 0.21, -0.108],
      [0, 0.218, -0.108],
      [0.053, 0.21, -0.108],
      [0.07, 0.176, -0.108],
      [0.072, 0.121, -0.108],
    ];
    cable(p, 0x535960, curve, 0.011);
    cable(
      p,
      rubber,
      curve.map(([x, y, z]) => [x, y, z + 0.012]),
      0.008,
    );
    for (const side of [-1, 1]) {
      for (let j = 0; j < 10; j++) {
        const t = (j * Math.PI) / 5;
        box(
          p,
          ink,
          side * 0.082,
          0.15 + 0.016 * Math.cos(t),
          -0.11 + 0.016 * Math.sin(t),
          0.017,
          0.004,
          0.004,
        ).rotation.x = t;
      }
      box(p, 0x8c9799, 0.063 * side, 0.148, -0.076, 0.012, 0.044, 0.007, 0.003);
      cylinder(p, ink, 0.064 * side, 0.156, -0.071, 0.004, 0.005, 1, 12);
    }
    const pane = new T.MeshPhysicalMaterial({
      color: 0x7bdcff,
      transparent: true,
      opacity: 0.085,
      roughness: 0.12,
      metalness: 0.4,
      depthWrite: false,
    });
    mesh(p, new T.PlaneGeometry(0.109, 0.077), pane, 0, 0.162, -0.113);
  }
  if (id !== 3) {
    cable(
      p,
      ink,
      [
        [-0.077, 0.04, -0.09],
        [-0.142, 0.008, -0.17],
        [-0.113, 0.071, -a * 0.62],
      ],
      0.011,
    );
    cable(
      p,
      light,
      [
        [-0.088, 0.054, -0.09],
        [-0.149, 0.021, -0.17],
        [-0.115, 0.047, -a * 0.62],
      ],
      0.006,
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
  // A flexing, textile-backed overglove with independently curved fingers.
  const arm = group(p, -0.115, -0.099, -a * 0.551);
  shell(
    arm,
    weave,
    [
      [-0.121, 0.047, 0.059, 0.021],
      [-0.072, 0.067, 0.087, 0.012],
      [-0.012, 0.069, 0.106],
      [0.016, 0.066, 0.105],
      [0.051, 0.038, 0.078],
    ],
    0.76,
  );
  for (let i = 0; i < 4; i++) {
    const z = -0.078 + i * 0.044;
    const digit = group(arm, 0.007, -0.002, z);
    digit.rotation.z = -0.23 + i * 0.063;
    cable(
      digit,
      weave,
      [
        [0.002, -0.016, 0],
        [0.018, 0.018, 0],
        [0.07, 0.021, 0],
        [0.105, 0.044, 0],
      ],
      0.023,
    );
    for (let j = 0; j < 2; j++)
      oval(
        digit,
        rubber,
        0.018 + j * 0.039,
        0.033 + j * 0.004,
        0,
        0.023,
        0.015,
        0.022,
      );
  }
  const thumb = group(arm, -0.036, 0.004, 0.059);
  thumb.rotation.x = -0.51;
  const thumbSkin = shell(
    thumb,
    weave,
    [
      [-0.071, 0.052, 0.052],
      [-0.009, 0.046, 0.052],
      [0.049, 0.034, 0.036, -0.01],
      [0.108, 0.029, 0.032, -0.023, 0.019],
      [0.14, 0.014, 0.015, -0.034, 0.032],
    ],
    0.86,
  );
  overlay(thumbSkin, 32, rubber, -6, 4, 1, 6.85, 0.002, 0.65);
  for (let j = 0; j < 5; j++)
    overlay(
      thumbSkin,
      32,
      j === 4 ? orange : 0x424850,
      -5.1,
      3.3,
      1.5 + j,
      1.93 + j,
      0.004,
      0.38,
    );
  shell(thumb, rubber, [
    [0.088, 0.031, 0.034, -0.018, 0.011],
    [0.113, 0.033, 0.033, -0.024, 0.019],
    [0.136, 0.026, 0.025, -0.032, 0.028],
    [0.147, 0.009, 0.014, -0.036, 0.034],
  ]);
  box(
    thumb,
    0x4a535c,
    -0.027,
    0.033,
    0.028,
    0.031,
    0.063,
    0.025,
    0.012,
  ).rotation.z = -0.27;
  for (let j = 0; j < 4; j++)
    cylinder(thumb, dark, 0.002, 0.044 + j * 0.008, -0.008, 0.037, 0.004);
  for (let j = 0; j < 3; j++) {
    const pad = group(arm, -0.062, -0.021, -0.057 + j * 0.05);
    pad.rotation.z = 0.36;
    box(pad, rubber, 0, 0, 0, 0.023, 0.077, 0.046, 0.011);
    box(pad, dark, -0.011, 0.008, 0.001, 0.012, 0.046, 0.034, 0.005);
    box(
      pad,
      j === 0 ? orange : 0x74787e,
      -0.018,
      0.012,
      0.002,
      0.005,
      0.01,
      0.023,
      0.002,
    );
  }
  cable(
    arm,
    rubber,
    [
      [-0.061, -0.054, -0.071],
      [-0.083, -0.063, 0.006],
      [-0.066, -0.055, 0.069],
      [-0.056, -0.022, 0.099],
    ],
    0.007,
  );
  cable(
    arm,
    0x7d8489,
    [
      [-0.063, -0.057, -0.07],
      [-0.086, -0.067, 0.006],
      [-0.069, -0.06, 0.068],
      [-0.06, -0.023, 0.1],
    ],
    0.002,
  );
  const sleeve = group(arm, -0.022, -0.054, 0.003);
  sleeve.rotation.order = "YXZ";
  sleeve.rotation.y = -0.83;
  sleeve.rotation.x = 0.375;
  const cuff = group(sleeve);
  cuff.rotation.x = Math.PI / 2;
  shell(cuff, weave, [
    [0, 0.078, 0.069],
    [0.086, 0.082, 0.079],
    [0.22, 0.098, 0.097],
    [0.39, 0.108, 0.106],
    [0.56, 0.125, 0.123],
  ]);
  for (let i = 0; i < 13; i++) {
    const r = 0.085 + i * 0.0012;
    cylinder(
      sleeve,
      i === 5 ? tint : i === 6 ? orange : rubber,
      0,
      0,
      0.053 + i * 0.014,
      r,
      0.011,
      1,
    );
  }
  shell(
    cuff,
    0xc9c7bf,
    [
      [0.207, 0.099, 0.092],
      [0.237, 0.114, 0.108],
      [0.39, 0.126, 0.118],
      [0.447, 0.125, 0.117],
    ],
    0.69,
  );
  for (let i = 0; i < 3; i++)
    box(sleeve, ink, 0, 0.105, 0.242 + i * 0.023, 0.14, 0.013, 0.011, 0.003);
  oval(p, weave, 0.036, -0.123, 0.055, 0.086, 0.122, 0.105);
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
