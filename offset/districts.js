import * as T from "../lib/three.module.js";
import {
  group,
  mesh,
  box,
  cylinder,
  cable,
  texture,
  decal,
  glow,
  pack,
} from "./models.js";
import { paving } from "./finish.js";
const { PI, cos, sin } = Math,
  ink = 0x1b2229,
  steel = 0x464d53,
  ice = 0xe2e4dc;
const themes = [
  null,
  {
    panel: 0xe3b690,
    trim: 0xff5124,
    lit: 0xffefad,
    floor: 0xe1ba98,
    high: 0x954636,
    low: 0xffcf88,
    sun: 0xffdfb5,
    haze: 0.015,
  },
  {
    panel: 0x396077,
    trim: 0xfdb322,
    lit: 0x6ef8ff,
    floor: 0x708db0,
    high: 0x102145,
    low: 0x6198bc,
    sun: 0xcee6ff,
    haze: 0.018,
  },
  {
    panel: 0xd3dae2,
    trim: 0x974cd6,
    lit: 0x9cffe0,
    floor: 0xaca7c7,
    high: 0x472d85,
    low: 0xffcee0,
    sun: 0xffe1ed,
    haze: 0.016,
  },
];
function hoop(parent, c, r, width, x, y, z, flat = false) {
  const m = mesh(parent, new T.TorusGeometry(r, width, 8, 96), c, x, y, z);
  if (flat) m.rotation.x = -PI / 2;
  return m;
}
function emblem(label, color) {
  return texture(1024, 384, (c) => {
    c.fillStyle = "#0d121b";
    c.fillRect(0, 0, 1024, 384);
    c.fillStyle = color;
    c.fillRect(31, 25, 22, 330);
    c.font = "bold 33px monospace";
    c.fillText("O F F S E T     /     SERIES   0" + label[0], 88, 65);
    c.font = "210px Anton";
    c.fillText(label.slice(1), 81, 306, 794);
    for (let i = 0; i < 17; i++) c.fillRect(891 + i * 6, 90, 1 + (i % 3), 219);
    c.fillRect(90, 343, 886, 4);
  });
}
// The collector is outside the playable perimeter. Its lower arc frames the axis.
function array(g, lit, seed) {
  for (const s of [-1, 1]) {
    const disc = group(g, 0, 19, 44 * s);
    disc.rotation.y = s < 0 ? 0 : PI;
    cylinder(disc, ink, 0, 0, 0, 12, 0.9, 1, 96);
    for (const r of [6, 10, 12.4, 14.3, 16.4])
      hoop(
        disc,
        r === 12.4 ? lit : steel,
        r,
        r === 12.4 ? 0.19 : 0.34,
        0,
        0,
        0.67,
      );
    for (let i = 0; i < 48; i++) {
      const t = (i * PI) / 24,
        petal = group(disc);
      petal.rotation.z = t;
      box(petal, i % 4 === 0 ? 0xd85925 : ink, 0, 14.35, 0, 1.1, 3.7, 1, 0.13);
      box(petal, lit, 0, 13.12, 0.53, 0.15, 0.86, 0.08);
      for (let j = 0; j < 4; j++)
        box(petal, steel, 0, 14.19 + j * 0.42, 0.54, 0.91, 0.08, 0.11);
    }
    cylinder(disc, lit, 0, 0, 0.59, 2, 0.25, 1, 64);
    for (let j = 0; j < 13; j++) {
      const z = -44 + j * 7,
        h = 13 + seed() * 21,
        x = s * (34 + seed() * 11);
      const spire = group(g, x, h * 0.45, z);
      spire.rotation.z = s * 0.11;
      box(spire, 0xab5534, 0, 0, 0, 5, h, 6, 0.36);
      box(spire, 0x733929, 0, h * 0.18, 0, 5.14, 0.74, 6.1);
      box(spire, steel, 0, h * 0.48, 0, 5.19, 2.9, 6.18);
      cylinder(spire, ink, 0, h * 0.57, 0, 0.13, 7);
    }
    for (let j = -2; j <= 2; j++) {
      const x = s * 25.8,
        z = j * 12;
      const fan = group(g, x, 6.4, z);
      for (let i = -2; i < 3; i++) {
        const f = group(fan, i * s * 0.42, 0, 0);
        f.rotation.z = -s * (0.07 * i + 0.23);
        box(f, 0xda7443, 0, 0, 0, 0.28, 10.6, 6, 0.08);
        box(f, ink, 0, 4.64, 0, 0.31, 0.45, 6.1);
      }
    }
  }
}
function dock(g, lit) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const crane = group(g, s * (30 + i * 5), 0, (i - 1) * 26);
      const h = 17 + i * 4;
      for (const a of [-1, 1]) {
        box(crane, 0xf29d22, 0, h * 0.5, a * 3, 0.92, h, 1);
        for (let j = 1; j < h / 6; j++)
          box(crane, ink, 0, j * 5, a * 3, 1.04, 0.55, 1.08);
      }
      const boom = group(crane, -s * 7, h, 0);
      for (const side of [-1, 1]) {
        for (const y of [0, 2.2])
          box(boom, 0xf7a31e, 0, y, side * 1.5, 38, 0.38, 0.42);
        for (let j = 0; j < 19; j++)
          box(
            boom,
            0xc86922,
            -18 + j * 2,
            1.1,
            side * 1.5,
            0.21,
            3,
            0.27,
          ).rotation.z = (j % 2 ? 1 : -1) * 0.73;
        cable(
          crane,
          ink,
          [
            [s * 9, h + 2, side * 1.5],
            [0, h + 9, side * 1.5],
            [-s * 25, h + 2, side * 1.5],
          ],
          0.085,
        );
      }
      box(crane, steel, 0, h + 4.6, 0, 0.8, 9.2, 4);
      box(crane, 0xe87517, s * 7, h + 1, 0, 8, 4, 5);
      box(crane, ink, -s * 6, h - 1.5, 0, 3, 3, 4);
      box(crane, lit, -s * 6, h - 1.5, 0, 3.1, 1, 4.1);
      if (i === 1) {
        for (const a of [-1, 1])
          cylinder(crane, ink, -s * 18, h - 3.8, a * 1.1, 0.05, 8);
        box(crane, 0xb34b31, -s * 18, h - 8, 0, 7, 2.6, 2.8);
        for (let j = -4; j <= 4; j++)
          box(crane, ink, -s * 18 + j * 0.7, h - 8, 0, 0.08, 2.6, 2.9);
      }
    }
    for (let j = -3; j <= 3; j++) {
      const h = 12 + ((j * j) % 5) * 5,
        x = j * 10;
      box(g, ink, x, h * 0.45, s * 43, 9, h, 9);
      for (let k = 0; k < 4; k++)
        box(g, steel, x, h * 0.68 - k * 1.6, s * 43, 9.2, 1, 9.2);
      cylinder(g, steel, x, h + 2, s * 43, 0.5, 6);
      box(g, glow(0xff5138), x, h + 5, s * 43, 0.8, 0.38, 0.8);
    }
  }
}
function canopy(g, lit, seed) {
  // Ribbed greenhouse with suspended seed lamps.
  for (let i = 0; i < 24; i++) {
    const rib = group(g);
    rib.rotation.y = (i * PI) / 12;
    cable(
      rib,
      ice,
      [
        [0, 0, 35],
        [0, 14, 34],
        [0, 25, 26],
        [0, 30, 16],
        [0, 31, 6],
      ],
      0.24,
    );
    if (i % 2 === 0) {
      cylinder(rib, steel, 0, 21, 15, 0.05, 18);
      hoop(rib, lit, 1.26, 0.071, 0, 12, 15, true);
      mesh(
        rib,
        new T.SphereGeometry(0.64, 20, 12).scale(1, 1.8, 1),
        lit,
        0,
        12,
        15,
      );
    }
  }
  for (const [y, r] of [
    [14, 34],
    [25, 26],
    [30, 16],
    [31, 6],
  ])
    hoop(g, steel, r, 0.32, 0, y, 0, true);
  for (let i = 0; i < 36; i++) {
    const t = (i * PI) / 18,
      r = 40 + seed() * 12,
      h = 9 + seed() * 28;
    cylinder(
      g,
      i % 3 ? 0x5b5281 : ice,
      r * cos(t),
      h * 0.42,
      r * sin(t),
      4,
      h,
      0,
      22,
    );
    hoop(g, lit, 4.02, 0.12, r * cos(t), h * 0.81, r * sin(t), true);
  }
}
// Sweep a ribbed, folded blade from its root to a tapered tip. Ribs and
// edge markings use the same surface as the petal, including its twist.
function blade(parent, length, lift, width, phase, color, lit) {
  const U = 10,
    V = 22,
    vertices = [],
    uv = [],
    indices = [];
  function point(u, v) {
    const w =
      width * Math.pow(Math.max(0, sin(PI * v)), 0.62) * (0.67 + v * 0.67);
    const curl = sin(phase + v * 5);
    const x = w * u + 0.33 * curl * v;
    const y =
      lift * v +
      0.81 * sin(v * PI) +
      w * (0.32 * u * u + 0.14 * cos(phase + v * 4) * u) +
      0.07 * cos(phase + v * 20) * u * u;
    const z = length * v - 0.21 * w * u * u;
    return [x, y, z];
  }
  for (let j = 0; j <= V; j++)
    for (let i = 0; i <= U; i++) {
      const n = j * (U + 1) + i;
      vertices.push(...point((2 * i) / U - 1, j / V));
      uv.push(i / U, j / V);
      if (i < U && j < V)
        indices.push(n, n + U + 1, n + 1, n + 1, n + U + 1, n + U + 2);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  mesh(parent, geo, color);
  const underside = geo.clone();
  underside.setIndex(indices.reverse());
  underside.computeVertexNormals();
  mesh(parent, underside, 0x68295e);
  cable(
    parent,
    lit,
    Array.from({ length: 11 }, (_, i) => point(0, i / 10)),
    0.021,
  );
  for (const s of [-1, 1]) {
    cable(
      parent,
      0x361c54,
      Array.from({ length: 11 }, (_, i) => point(s, i / 10)),
      0.037,
    );
  }
}
function flower(g, b, seed, lit) {
  const plant = group(g, b.x, b.top, b.z),
    mid = b.base > 0;
  const n = mid ? 19 : 11,
    radius = Math.min(b.w, b.d) * 0.42;
  for (let j = 0; j < n; j++) {
    const petal = group(plant);
    petal.rotation.y = j * 2.4;
    const layer = j / n;
    const reach = (mid ? 5.6 : 3.3) * (1 - layer * 0.79);
    const height = (mid ? 4.6 : 2.98) * layer + 0.14 + seed() * 0.58;
    blade(
      petal,
      reach,
      height,
      (mid ? 1.13 : 0.79) * (1 - layer * 0.46),
      j,
      [0xb53187, 0x9d2085, 0xff578e, 0x6e2b90][j % 4],
      lit,
    );
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * PI) / 6;
    const stem = group(plant);
    stem.rotation.y = a;
    const h = (mid ? 5.3 : 3.7) + seed() * 0.6;
    cable(
      stem,
      0x512440,
      [
        [0, 0, 0.2],
        [0, h * 0.6, 0.28],
        [0, h, 0.61],
      ],
      0.042,
    );
    mesh(
      stem,
      new T.SphereGeometry(0.134, 12, 9).scale(1, 2.2, 1),
      lit,
      0,
      h,
      0.61,
    );
  }
  for (let i = 0; i < 3; i++)
    hoop(
      plant,
      i === 2 ? lit : steel,
      radius - i * 0.16,
      0.094,
      0,
      0.11 + i * 0.102,
      0,
      true,
    );
}
export function district(scene, renderer, map) {
  const { id, boxes, pads } = map,
    theme = themes[id],
    { panel, trim } = theme;
  let state = 18477 * id;
  const seed = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const g = group(scene),
    prints = group(scene),
    lit = glow(theme.lit);
  scene.background = new T.Color(theme.low);
  scene.fog = new T.FogExp2(theme.low, theme.haze);
  const key = new T.DirectionalLight(theme.sun, id === 2 ? 1.3 : 2.2);
  key.position.set(-22, 42, -18);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    left: -44,
    right: 44,
    top: 44,
    bottom: -44,
    near: 1,
    far: 112,
  });
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.025;
  scene.add(key, new T.HemisphereLight(theme.low, 0x726481, 0.85));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const sky = mesh(
    scene,
    new T.SphereGeometry(135, 36, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new T.Color(theme.high) },
        base: { value: new T.Color(theme.low) },
      },
      vertexShader:
        "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 ray;uniform vec3 top,base;void main(){vec3 d=normalize(ray);gl_FragColor=vec4(mix(base,top,smoothstep(.02,.72,d.y)),1.);\n#include <colorspace_fragment>\n}",
    }),
  );
  sky.castShadow = false;
  const floor = paving();
  floor.color.setHex(theme.floor);
  if (id === 2) {
    floor.roughness = 0.34;
    floor.metalness = 0.34;
  }
  mesh(scene, new T.PlaneGeometry(50, 64), floor).rotation.x = -PI / 2;
  const stamp = emblem(
    id + 1 + map.code,
    "#" + theme.lit.toString(16).padStart(6, "0"),
  );
  const lines = texture(1000, 1280, (c) => {
    c.translate(500, 640);
    c.scale(20, 20);
    c.strokeStyle = "#10152355";
    c.lineWidth = 0.024;
    for (let j = -32; j <= 32; j += 4) {
      c.beginPath();
      c.moveTo(j, -32);
      c.lineTo(j, 32);
      c.moveTo(-25, j);
      c.lineTo(25, j);
      c.stroke();
    }
    c.strokeStyle = "#f7f9e2b0";
    c.lineWidth = 0.12;
    if (id === 3)
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.arc(0, 0, 9 + j * 0.44, 0, 2 * PI);
        c.stroke();
      }
    for (const s of [-1, 1]) {
      c.fillStyle = "#" + theme.trim.toString(16).padStart(6, "0");
      c.fillRect(s * [0, 5, 14, 8][id], -32, 0.32, 64);
      for (let j = -31; j < 32; j += 1.2) c.fillRect(s * 23.7, j, 0.48, 0.17);
    }
    c.shadowColor = "#03091bcc";
    c.shadowBlur = 30;
    c.fillStyle = "#11141b";
    for (const b of boxes)
      if (!b.base && b.kind !== "stair")
        c.fillRect(b.l + 0.03, b.n + 0.03, b.w - 0.06, b.d - 0.06);
  });
  decal(scene, lines, 0, 0.003, 0, 50, 64, 0, true);
  for (const b of boxes) {
    const { x, z, w, d, h, top, base, kind } = b,
      y = base + h / 2;
    if (kind === "end" || kind === "side") {
      const boundary = group(g, x, 0, z),
        length = Math.max(w, d);
      if (kind === "side") boundary.rotation.y = PI / 2;
      box(boundary, ink, 0, 1.4, 0, length, 2.8, 1);
      for (let j = 0; j < 8; j++) {
        const a = length * ((j + 0.5) / 8 - 0.5);
        box(boundary, panel, a, 1.5, 0, length / 8 - 0.14, 2.12, 1.09);
        box(boundary, steel, a, 6, 0, 0.32, 12, 0.65);
        box(boundary, lit, a, 2.68, 0, length / 8 - 0.48, 0.065, 1.04);
        for (let k = 0; k < 4; k++)
          box(boundary, steel, a, 3.5 + 2 * k, 0, length / 8, 0.045, 0.09);
      }
      box(boundary, trim, 0, 10.6, 0, length, 0.52, 0.5);
      continue;
    }
    if (kind === "stair") {
      box(g, steel, x, y, z, w, h, d);
      box(
        g,
        lit,
        x,
        top + 0.005,
        z + Math.sign(z) * 0.22,
        w - 0.12,
        0.015,
        0.075,
      );
      continue;
    }
    const cargo = kind === "cargo",
      span = kind === "span",
      tree = kind === "tree";
    const tint = cargo
      ? x * z > 0
        ? trim
        : panel
      : span
        ? ink
        : tree
          ? 0x463968
          : kind === "fin"
            ? 0xac5039
            : panel;
    box(g, tint, x, y, z, w, h, d, 0.065);
    box(g, ink, x, base + 0.094, z, w + 0.046, 0.185, d + 0.046);
    box(g, span ? lit : trim, x, top - 0.16, z, w + 0.052, 0.12, d + 0.052);
    if (tree) {
      flower(g, b, seed, lit);
      for (let j = 0; j < 5; j++)
        box(g, steel, x, y - 0.63 + j * 0.25, z, w + 0.07, 0.072, d + 0.07);
      hoop(g, lit, Math.min(w, d) * 0.43, 0.08, x, top + 0.07, z, true);
    }
    if (span || kind === "garden") {
      for (const s of [-1, 1]) {
        box(g, steel, x + s * (w / 2 - 0.12), top + 0.012, z, 0.19, 0.024, d);
        box(g, ice, x, top + 0.013, z + s * (d / 2 - 0.14), w, 0.027, 0.176);
      }
      continue;
    }
    for (const side of [-1, 1]) {
      if (cargo) {
        for (const sign of [-1, 1]) {
          const px = x + sign * (w / 2 - 0.21);
          box(
            g,
            ink,
            px,
            y,
            z + side * (d / 2 + 0.045),
            0.092,
            h - 0.14,
            0.103,
          );
          for (const v of [-1, 1]) {
            box(
              g,
              steel,
              px,
              y + v * (h / 2 - 0.23),
              z + side * (d / 2 + 0.08),
              0.242,
              0.23,
              0.116,
            );
            box(
              g,
              lit,
              px,
              y + v * (h / 2 - 0.23),
              z + side * (d / 2 + 0.141),
              0.112,
              0.051,
              0.022,
            );
          }
        }
      }
      if (kind === "gate" || tree) {
        for (let j = 0; j < 5; j++) {
          box(
            g,
            steel,
            x + w * 0.5 - 0.35 - j * 0.19,
            base + 0.46,
            z + side * (d / 2 + 0.034),
            0.069,
            0.29,
            0.062,
          ).rotation.z = -0.42;
        }
        box(
          g,
          ink,
          x,
          base + 0.78,
          z + side * (d / 2 + 0.014),
          w,
          0.065,
          0.044,
        );
      }
      if (cargo || kind === "fin") {
        for (let i = 0.21; i < w - 0.11; i += 0.39)
          box(
            g,
            steel,
            x - w / 2 + i,
            y,
            z + (side * d) / 2,
            0.063,
            h - 0.39,
            0.09,
          );
        for (let i = 0.21; i < d - 0.11; i += 0.39)
          box(
            g,
            steel,
            x + (side * w) / 2,
            y,
            z - d / 2 + i,
            0.09,
            h - 0.39,
            0.063,
          );
      }
      if (kind === "fin") {
        for (let j = 0; j < 4; j++)
          box(g, ink, x, y - 0.8 + 0.43 * j, z + (side * d) / 2, w, 0.15, 0.12);
      }
      for (const a of [-1, 1])
        box(
          g,
          ink,
          x + a * (w / 2 - 0.065),
          y,
          z + side * (d / 2 - 0.05),
          0.17,
          h,
          0.17,
        );
      if (w > 2.3 && h > 1.5) {
        const size = Math.min(w * 0.71, 3.27);
        decal(
          prints,
          stamp,
          x,
          y,
          z + side * (d * 0.5 + 0.068),
          size,
          size * 0.375,
          side > 0 ? 0 : PI,
        );
      }
      if (d > 2.2 && h > 1.4) {
        for (let i = 0; i < 4; i++)
          box(
            g,
            i === 0 ? lit : ink,
            x + side * (w / 2 + 0.048),
            y,
            z + (i - 1.5) * 0.32,
            0.055,
            h * 0.46,
            0.13,
          ).rotation.x = 0.33;
      }
    }
  }
  for (const [x, z] of pads) {
    cylinder(g, ink, x, 0.032, z, 1.46, 0.064, 0, 48);
    for (let j = 0; j < 3; j++)
      hoop(g, lit, 0.62 + j * 0.35, 0.057, x, 0.086, z, true);
  }
  if (id === 1) array(g, lit, seed);
  if (id === 2) dock(g, lit);
  if (id === 3) canopy(g, lit, seed);
  pack(g, true);
  pack(prints, true);
  const rain = id === 2,
    count = rain ? 1850 : 610,
    stride = rain ? 6 : 3,
    positions = new Float32Array(count * stride);
  for (let i = 0; i < count; i++)
    positions.set(
      [seed() * 50 - 25, seed() * 23, seed() * 64 - 32],
      i * stride,
    );
  const geom = new T.BufferGeometry(),
    attr = new T.BufferAttribute(positions, 3);
  geom.setAttribute("position", attr);
  const motes = rain
    ? new T.LineSegments(
        geom,
        new T.LineBasicMaterial({
          color: 0xc5edff,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        }),
      )
    : new T.Points(
        geom,
        new T.PointsMaterial({
          color: theme.lit,
          size: 0.045,
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
        }),
      );
  scene.add(motes);
  return (dt) => {
    for (let i = 0; i < positions.length; i += stride) {
      positions[i + 1] =
        (positions[i + 1] + 23 + dt * (rain ? -16 : id === 1 ? -0.65 : 0.49)) %
        23;
      positions[i] =
        ((positions[i] + 25 + dt * (rain ? 1.24 : 0.33)) % 50) - 25;
      if (rain) {
        positions[i + 3] = positions[i] - 0.036;
        positions[i + 4] = positions[i + 1] + 0.44;
        positions[i + 5] = positions[i + 2];
      }
    }
    attr.needsUpdate = true;
  };
}
