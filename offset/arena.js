import { paving } from "./finish.js";
import * as T from "../lib/three.module.js";
import {
  group,
  box,
  mesh,
  glow,
  cylinder,
  cable,
  texture,
  decal,
  pack,
} from "./models.js";
import { boxes, pads } from "./game.js";
const ink = 0x1b2229,
  metal = 0x464d53,
  ceramic = 0xdfe3df,
  stripe = 0xff501a,
  acid = 0xc3ff04;
const lamps = glow(0xeaffff),
  signal = glow(acid);
function sign(text, bg, fg, number) {
  return texture(1024, 512, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = fg;
    c.font = "bold 36px monospace";
    c.fillText(
      "OFFSET   /   " + number + "     +                       +",
      40,
      60,
    );
    c.fillRect(40, 80, 941, 4);
    c.font = "320px Anton, sans-serif";
    c.fillText(text, 35, 425, 930);
    for (let i = 0; i < 58; i++) c.fillRect(40 + i * 6, 453, (i % 4) + 1, 26);
    c.font = "bold 29px monospace";
    c.fillText("REFRACT  //  STATION", 633, 479);
  });
}
export function arena(scene, renderer) {
  scene.background = new T.Color(0xc6e4ed);
  scene.fog = new T.FogExp2(0xdce9e8, 0.014);
  const sun = new T.DirectionalLight(0xfff1dc, 2.1);
  sun.position.set(-24, 44, 18);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -44,
    right: 44,
    bottom: -44,
    top: 44,
    near: 0.2,
    far: 105,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.023;
  sun.shadow.bias = -0.00015;
  scene.add(sun, new T.HemisphereLight(0xc2deff, 0xd7c5b0, 0.68));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const g = group(scene);
  // Orbital receiver over the west parapet. Each ring is split by radial ribs.
  const halo = group(g, -14, 27, -26);
  halo.rotation.set(0.92, 0.15, -0.37);
  for (const [radius, width, color] of [
    [16, 0.53, ceramic],
    [15.35, 0.12, ink],
    [15.08, 0.074, signal],
    [17, 0.24, metal],
  ]) {
    mesh(halo, new T.TorusGeometry(radius, width, 8, 128), color);
  }
  for (let j = 0; j < 36; j++) {
    const a = (Math.PI * j) / 18;
    const strut = box(
      halo,
      j % 3 ? metal : stripe,
      Math.sin(a) * 16.2,
      Math.cos(a) * 16.2,
      0,
      0.31,
      2.37,
      0.58,
    );
    strut.rotation.z = -a;
  }
  const sky = mesh(
    scene,
    new T.SphereGeometry(146, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 vDir;void main(){vec3 d=normalize(vDir);float sun=pow(max(dot(d,normalize(vec3(-.6,.89,.4))),0.),28.);vec3 sky=mix(vec3(.92,.97,.97),vec3(.115,.46,.78),smoothstep(.08,.82,d.y));gl_FragColor=vec4(sky+sun*.4,1.);\n#include <colorspace_fragment>\n}",
    }),
  );
  sky.castShadow = false;
  const floor = texture(1024, 1024, (c, w, h) => {
    for (let i = 0; i < 25000; i++) {
      c.fillStyle = i % 2 ? "#ffffff12" : "#1213140c";
      c.fillRect(
        Math.random() * w,
        Math.random() * h,
        Math.random() * 4,
        Math.random() * 3,
      );
    }
    c.fillStyle = "#1b2028bb";
    c.fillRect(0, 0, w, 3);
    c.fillRect(0, 0, 3, h);
    c.fillStyle = "#c4c9c9";
    c.fillRect(0, 4, w, 2);
    c.fillRect(4, 0, 2, h);
    for (const x of [23, 1001])
      for (const y of [23, 1001]) {
        c.fillStyle = "#737778";
        c.beginPath();
        c.arc(x, y, 6, 0, 7);
        c.fill();
      }
  });
  floor.wrapS = floor.wrapT = T.RepeatWrapping;
  floor.repeat.set(12.5, 16);
  mesh(g, new T.PlaneGeometry(50, 64), paving()).rotation.x = -Math.PI / 2;
  decal(scene, floor, 0, 0.002, 0, 50, 64, 0, true);
  // Build a static soft contact layer in map space.
  const shadow = texture(1000, 1280, (c) => {
    c.translate(500, 640);
    c.scale(20, 20);
    for (const b of boxes)
      if (!b.base && b.kind !== "stair") {
        c.shadowColor = "#070d1eaa";
        c.shadowBlur = 29;
        c.fillStyle = "#000";
        c.fillRect(b.l + 0.05, b.n + 0.05, b.w - 0.1, b.d - 0.1);
      }
  });
  decal(scene, shadow, 0, 0.003, 0, 50, 64, 0, true);
  const signs = [
    sign("A—01", "#c7ff00", "#15191c", "01"),
    sign("B—02", "#ff4c12", "#111416", "02"),
    sign("RFT", "#171b20", "#eef2ed", "03"),
    sign("↑ ↑", "#15191f", "#c7ff00", "04"),
  ];
  const decals = group(scene);
  const stencil = texture(256, 256, (c) => {
    c.fillStyle = "#161b1f";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#f0f1e9";
    c.font = "145px Anton";
    c.fillText("07", 49, 169);
    for (let i = 0; i < 25; i++) c.fillRect(30 + i * 8, 193, (i % 3) + 1, 28);
  });
  // Screen printed access plates share one texture across all service bays.
  const serial = texture(1024, 512, (c, w, h) => {
    c.fillStyle = "#11171b";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#d3ff00";
    c.fillRect(28, 30, 45, 45);
    c.fillStyle = "#d9dfdb";
    c.font = "bold 42px monospace";
    c.fillText("SERVICE   /   REFRACT        +", 105, 70);
    c.fillRect(30, 96, 955, 3);
    c.font = "214px Anton";
    c.fillText("OS–07", 32, 367);
    c.font = "bold 34px monospace";
    c.fillText("OFFSET INDUSTRIES     //     026", 32, 458);
    for (let i = 0; i < 54; i++) c.fillRect(609 + i * 7, 154, 1 + (i % 4), 203);
  });
  const fields = ["A", "B"].map((tag) =>
    texture(768, 768, (c) => {
      c.fillStyle = "#121618";
      c.font = "530px Anton";
      c.fillText(tag, 30, 546);
      for (let j = 0; j < 8; j++) c.fillRect(395 + j * 32, 102, 13, 444);
      c.fillRect(35, 586, 660, 8);
      c.font = "bold 48px monospace";
      c.fillText("PLATFORM     /  0" + (tag === "A" ? 1 : 2), 43, 666);
    }),
  );
  const lattice = texture(1024, 256, (c, w, h) => {
    c.fillStyle = "#111620";
    c.fillRect(0, 0, w, h);
    for (let n = 0; n < 7; n++)
      for (let k = 0; k < 30; k++) {
        const x = k * 36 + (n % 2) * 18,
          y = n * 36;
        c.fillStyle = "#424951";
        c.beginPath();
        c.arc(x, y, 14, 0, 7);
        c.fill();
        c.fillStyle = "#080c0d";
        c.beginPath();
        c.arc(x, y - 1, 12, 0, 7);
        c.fill();
      }
  });
  function access(b, s) {
    const { x, z, w, h, d, kind, base } = b;
    const mount = group(g, x + s * (w / 2 + 0.008), base, z);
    mount.rotation.y = (s * Math.PI) / 2;
    const side = group(decals, x + s * (w / 2 + 0.016), base, z);
    side.rotation.y = mount.rotation.y;
    const span = d - 0.48;
    if (kind === "base" || kind === "white") {
      const size = Math.min(span, h * 0.51);
      decal(side, fields[+(z < 0)], 0, h * 0.44, 0.01, size, size);
      for (const u of [-1, 1]) {
        box(mount, ink, u * span * 0.536, h * 0.5, 0, 0.022, h - 0.38, 0.024);
        for (const y of [0.36, h * 0.65, h - 0.44])
          cylinder(
            mount,
            metal,
            u * span * 0.485,
            y,
            0.01,
            0.035,
            0.024,
            1,
            12,
          );
      }
      box(mount, ink, 0, 0.44, 0, span, 0.018, 0.023);
      box(mount, metal, 0, h - 0.92, 0.008, d - 0.31, 0.085, 0.085, 0.015);
      return;
    }
    const low = kind === "low";
    box(mount, ink, 0, h * 0.5, 0, span + 0.12, h - 0.38, 0.046, 0.02);
    box(mount, metal, 0, h * 0.5, 0.018, span, h - 0.46, 0.062, 0.026);
    for (const t of [-1, 1]) {
      const x = t * (span * 0.5 - 0.1);
      box(mount, ink, x, h * 0.5, 0.043, 0.094, h - 0.48, 0.055, 0.018);
      for (let j = 0; j < 3; j++)
        cylinder(
          mount,
          0x72777a,
          x,
          0.36 + (h - 0.72) * j * 0.5,
          0.079,
          0.029,
          0.018,
          1,
          8,
        );
    }
    if (!low) {
      for (let t = -1; t <= 1; t++) {
        const x = (t * (span - 0.46)) / 3;
        box(
          mount,
          ink,
          x,
          h * 0.52,
          0.048,
          (span - 0.58) / 3,
          h * 0.47,
          0.02,
          0.008,
        );
        box(
          mount,
          0x3a4249,
          x,
          h * 0.52,
          0.061,
          (span - 0.75) / 3,
          h * 0.455,
          0.028,
          0.012,
        );
        box(
          mount,
          metal,
          x,
          h * 0.52,
          0.075,
          (span - 0.93) / 3,
          h * 0.428,
          0.018,
          0.008,
        );
      }
      decal(side, lattice, 0, 0.405, 0.056, span - 0.46, 0.19);
      decal(
        side,
        serial,
        (span - 0.46) / 3,
        h * 0.53,
        0.079,
        Math.min(0.81, (span - 0.96) / 3),
        0.405,
      );
      for (let j = 0; j < 8; j++)
        box(
          mount,
          j < 5 ? ceramic : stripe,
          -span * 0.32 + j * 0.069,
          h - 0.415,
          0.057,
          0.035,
          0.105,
          0.024,
        ).rotation.z = -0.39;
    } else decal(side, lattice, 0, h * 0.5, 0.059, span - 0.43, 0.23);
  }
  for (const b of boxes) {
    const { x, z, h, w, d, base, kind, top } = b,
      y = base + h * 0.5;
    const short = kind === "box" || kind === "low";
    const wall = kind === "side" || kind === "end";
    const color =
      kind === "base"
        ? z > 0
          ? acid
          : stripe
        : short
          ? kind === "low"
            ? ceramic
            : metal
          : kind === "deck" || kind === "bridge" || wall
            ? metal
            : ceramic;
    box(g, color, x, y, z, w, h, d, kind === "stair" ? 0 : 0.055);
    if (kind === "stair") {
      box(g, ink, x, top + 0.004, z + Math.sign(z) * 0.23, w, 0.012, 0.095);
      continue;
    }
    if (wall) continue;
    box(g, ink, x, base + 0.08, z, w + 0.038, 0.16, d + 0.038);
    if (h > 1) box(g, ink, x, top - 0.195, z, w + 0.033, 0.045, d + 0.033);
    if ((short && d > 1.2) || kind === "base" || kind === "white")
      for (const side of [-1, 1]) access(b, side);
    if (kind === "deck" || kind === "pillar") {
      for (const side of [-1, 1]) {
        const z0 = z + side * (d / 2 + 0.034);
        for (let i = 0; i < 4; i++)
          box(g, ink, x, 0.47 + i * 0.118, z0, w - 0.57, 0.044, 0.043);
        if (kind === "deck")
          decal(
            decals,
            serial,
            x,
            1.81,
            z0,
            1.32,
            0.66,
            side === 1 ? 0 : Math.PI,
          );
      }
    }
    if (short) {
      for (const a of [-1, 1])
        for (const s of [-1, 1]) {
          box(
            g,
            ink,
            x + a * (w / 2 - 0.11),
            y,
            z + s * (d / 2 - 0.031),
            0.24,
            h + 0.018,
            0.17,
            0.026,
          );
          box(
            g,
            stripe,
            x + a * (w / 2 - 0.11),
            top - 0.23,
            z + s * (d / 2 - 0.031),
            0.246,
            0.24,
            0.18,
          );
        }
      for (const s of [-1, 1]) {
        box(
          g,
          kind === "low" ? metal : ceramic,
          x,
          y,
          z + s * (d / 2 + 0.012),
          w - 0.57,
          h * 0.69,
          0.035,
        );
        for (let j = 0; j < 6; j++)
          box(
            g,
            ink,
            x + (j - 2.5) * w * 0.083,
            y,
            z + s * (d / 2 + 0.041),
            0.055,
            h * 0.38,
            0.027,
          ).rotation.z = -0.28;
        decal(
          decals,
          stencil,
          x - s * w * 0.31,
          y,
          z + s * (d / 2 + 0.056),
          0.41,
          0.41,
          s === 1 ? 0 : Math.PI,
        );
      }
    } else if (kind === "base" || kind === "white") {
      for (const s of [-1, 1]) {
        const signId = kind === "base" ? +(z < 0) : 2;
        const size = Math.min(w * 0.81, h * 1.38);
        decal(
          decals,
          signs[signId],
          x,
          y,
          z + s * (d / 2 + 0.01),
          size,
          size / 2,
          s === 1 ? 0 : Math.PI,
        );
        box(
          g,
          ink,
          x,
          top + 0.12,
          z + s * (d / 2 - 0.22),
          w + 0.18,
          0.24,
          0.52,
        );
        box(
          g,
          lamps,
          x,
          top - 0.05,
          z + s * (d / 2 + 0.031),
          w * 0.45,
          0.065,
          0.051,
        );
        for (let j = 0; j < 6; j++)
          box(
            g,
            metal,
            x + s * (w / 2 + 0.01),
            top - 0.65 - j * 0.115,
            z,
            0.027,
            0.066,
            d * 0.66,
          );
      }
    } else if (kind === "deck") {
      for (const s of [-1, 1])
        box(
          g,
          s > 0 ? stripe : acid,
          x,
          top - 0.4,
          z + s * (d / 2 + 0.04),
          w,
          0.46,
          0.081,
        );
    } else if (kind === "bridge") {
      for (const s of [-1, 1]) {
        box(g, ink, x, y, z + s * 2.4, w, 0.48, 0.09);
        box(g, signal, x, y, z + s * 2.46, w, 0.055, 0.03);
      }
    }
  }
  for (const s of [-1, 1]) {
    const c = s > 0 ? acid : stripe;
    for (let i = -3; i <= 3; i++) {
      const x = i * 7.35;
      box(g, ceramic, x, 5.5, s * 32, 7.28, 11, 0.38);
      box(g, ink, x, 8.3, s * 31.76, 7.36, 2.9, 0.21);
      box(g, c, x, 4.2, s * 31.77, 7.36, 0.4, 0.11);
      box(g, metal, x + 3.5, 6, s * 31.46, 0.32, 12, 0.95);
      for (let j = 0; j < 5; j++)
        box(g, metal, x - 2.8 + j * 1.4, 8.3, s * 31.54, 0.06, 3, 0.21);
    }
    for (let i = -4; i <= 4; i++) {
      const z = i * 7;
      box(g, ceramic, s * 25, 5.6, z, 0.25, 11.2, 6.95);
      box(g, ink, s * 24.79, 1.08, z, 0.23, 2.16, 7);
      box(g, metal, s * 24.55, 7, z + 3.38, 0.92, 14, 0.22);
      for (const h of [2.32, 2.5, 6.9])
        box(g, metal, s * 24.84, h, z, 0.09, 0.045, 6.97);
      for (let j = 0; j < 7; j++)
        box(g, metal, s * 24.134, 9.12, z + j - 3, 0.052, 2.55, 0.048);
      box(g, s > 0 ? stripe : acid, s * 24.711, 1.9, z, 0.14, 0.18, 6.98);
      box(g, ink, s * 24.82, 4, z + 2.78, 0.108, 0.45, 0.45);
      box(g, lamps, s * 24.73, 4, z + 2.78, 0.12, 0.071, 0.25);
      box(g, ink, s * 24.53, 9.21, z, 0.74, 3, 6.87);
      box(g, lamps, s * 24.13, 7.82, z, 0.09, 0.1, 5.8);
      if (i % 3 === 0)
        decal(
          decals,
          signs[s > 0 ? 1 : 0],
          s * 24.84,
          5,
          z,
          6.74,
          3.37,
          (-s * Math.PI) / 2,
        );
    }
    for (const t of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        cylinder(
          g,
          j === 1 ? stripe : metal,
          t * (23.3 + j * 0.41),
          11.46,
          s * 16,
          0.185,
          31,
          1,
        );
      }
      decal(
        decals,
        signs[2],
        t * 14,
        5.8,
        s * 31.68,
        7,
        3.5,
        s > 0 ? Math.PI : 0,
      );
      // Floor track and wayfinding stencils.
      box(g, ceramic, t * 9, 0.007, s * 19, 0.16, 0.014, 25);
      box(g, ink, t * 9.27, 0.008, s * 19, 0.048, 0.014, 25);
      box(g, ceramic, t * 17.87, 0.007, s * 18, 0.17, 0.014, 28);
      for (let j = 0; j < 14; j++)
        box(
          g,
          ink,
          t * 8.65,
          0.008,
          s * (17.4 + 0.25 * j),
          0.42,
          0.016,
          0.09,
        ).rotation.y = 0.44;
      for (let j = 0; j < 3; j++)
        for (const a of [-1, 1])
          box(
            g,
            ceramic,
            t * 14 + a * 0.53,
            0.017,
            s * (16.4 + j * 0.75),
            1.35,
            0.021,
            0.23,
          ).rotation.y = -a * s * 0.5;
    }
    for (let j = 0; j < 8; j++) {
      const x = -49 + j * 14 + 5 * s,
        h = 22 + ((j * 19) % 27);
      box(g, ceramic, x, h / 2 - 1, 54 * s, 9, h, 7);
      box(g, metal, x, h - 4, 54 * s, 9.1, 5, 7.2);
      cylinder(g, ink, x, h + 3, 54 * s, 0.19, 10);
      for (let n = 0; n < 5; n++) {
        box(g, metal, x, h - 10 - n * 2, 54 * s, 9.04, 0.18, 7.11);
        box(g, metal, 49 * s, h * 0.77 - n * 1.2, x, 8.1, 0.34, 8.11);
      }
      box(g, metal, x + 2, h - 4, s * 50.4, 0.78, 11, 0.51);
      box(g, stripe, x + 2, h - 1, s * 50, 0.82, 3, 0.58);
      box(g, metal, 44.9 * s, h * 0.61, x + 2, 1.1, h * 0.57, 1.36);
      cylinder(g, ink, 49 * s, h * 1.32, x, 0.12, 8);
      box(g, ceramic, 49 * s, h * 0.64 - 1, x, 8, h * 1.28, 8);
      box(g, c, 49 * s, h * 0.8, x, 8.12, 6, 8.12);
    }
    // Overhead transit truss with suspended routing panels.
    const z = s * 16;
    box(g, ink, 0, 13, z, 53, 0.46, 1.6);
    box(g, ceramic, 0, 14.5, z, 53, 0.39, 1.51);
    for (let j = -12; j <= 12; j++)
      box(g, metal, j * 2, 13.76, z, 0.18, 2.52, 0.34).rotation.z =
        j % 2 ? 0.94 : -0.94;
    for (const x of [-8, 8]) cylinder(g, ink, x, 11, z, 0.057, 4);
    box(g, ink, 0, 10, z, 16.4, 2.5, 0.35);
    for (const dir of [-1, 1]) {
      decal(
        decals,
        signs[s > 0 ? 0 : 1],
        0,
        10,
        z + dir * 0.19,
        4.85,
        2.41,
        dir === 1 ? 0 : Math.PI,
      );
      for (const a of [-1, 1])
        for (let j = 0; j < 6; j++)
          box(
            g,
            a > 0 ? signal : lamps,
            (3.2 + j * 0.78) * a,
            10,
            z + dir * 0.19,
            0.31,
            1.35,
            0.03,
          ).rotation.z = -0.4;
    }
    cable(
      g,
      ink,
      [
        [-23, 13, z],
        [-12, 11, z + s * 2],
        [6, 12, z],
        [24, 14, z],
      ],
      0.064,
    );
  }
  for (const [x, z] of pads) {
    cylinder(g, ink, x, 0.035, z, 1.51, 0.07, 0, 32);
    cylinder(g, signal, x, 0.078, z, 1.35, 0.033, 0, 32);
    decal(
      decals,
      signs[3],
      x,
      0.11,
      z,
      2,
      1,
      (-Math.sign(x) * Math.PI) / 2,
      true,
    );
  }
  // Recessed joints and cable trays visually carry the bridge into the piers.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      cylinder(
        g,
        i === 1 ? stripe : metal,
        0,
        2.952,
        s * (1.84 + i * 0.16),
        0.077,
        17.25,
        2,
        16,
      );
    for (let j = -4; j <= 4; j++) {
      box(g, ink, j * 1.84, 2.898, 1.99 * s, 0.132, 0.12, 0.6, 0.029);
      box(g, metal, j * 1.84, 3.17, s * 2.465, 0.082, 0.424, 0.055, 0.011);
    }
    for (const a of [-1, 1]) {
      const x = s * 7.52,
        z = a * 19;
      box(g, metal, x, 0.006, z, 0.31, 0.01, 18);
      for (let k = 0; k < 6; k++)
        decal(
          decals,
          lattice,
          x,
          0.013,
          z + 3 * (k - 2.5),
          2.94,
          0.252,
          Math.PI / 2,
          true,
        );
      for (let i = 0; i < 4; i++) {
        box(
          g,
          ink,
          x - s * 0.27,
          0.013,
          z - a * (3 + 0.36 * i),
          0.101,
          0.012,
          0.213,
        );
      }
      for (const side of [-1, 1]) {
        box(
          g,
          metal,
          6 * s + side * 0.978,
          1.47,
          1.312 * a,
          0.096,
          2.77,
          0.073,
          0.013,
        );
        for (const y of [0.37, 2.56])
          box(g, ink, 6 * s + side * 0.978, y, 1.352 * a, 0.112, 0.093, 0.032);
      }
      decal(
        decals,
        fields[+(a < 0)],
        6 * s,
        1.55,
        1.321 * a,
        1.53,
        1.53,
        a === 1 ? 0 : Math.PI,
      );
    }
  }
  pack(decals, true);
  pack(g, true);
}
