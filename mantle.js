import { vestments } from "./vestments.js";
import * as T from "./lib/three.module.js";

// Tailored mesh, with two shoulder pins and progressively delayed hem motion.
export function mantle(body, spine) {
  const cols = 52,
    rows = 50,
    g = new T.PlaneGeometry(1, 1, cols, rows);
  const pos = g.attributes.position;
  const cloth = new T.MeshStandardMaterial({
    map: brocade(),
    roughness: 0.87,
    side: T.DoubleSide,
  });
  const cloak = new T.Mesh(g, cloth);
  cloak.name = "Vesper mantle";
  cloak.castShadow = true;
  cloak.receiveShadow = true;
  cloak.frustumCulled = false;
  body.add(cloak);
  const threads = [];
  for (let i = 0; i < pos.count; i++) {
    const u = ((i % (cols + 1)) / cols) * 2 - 1,
      v = Math.floor(i / (cols + 1)) / rows;
    const edge = Math.abs(u);
    const fray =
      Math.pow(v, 10) *
      (0.04 * Math.sin(18 * u) +
        0.08 * Math.sin(38 * u) ** 6 +
        0.23 * edge ** 4);
    threads.push({ u, v, edge, fray });
  }

  const matrix = new T.Matrix4(),
    bind = new T.Matrix4(),
    p = new T.Vector3();
  function relative() {
    spine.updateWorldMatrix(true, false);
    return matrix.copy(body.matrixWorld).invert().multiply(spine.matrixWorld);
  }
  bind.copy(relative()).invert();
  const collar = vestments(body);
  let sway = 0,
    lift = 0,
    flutter = 0;
  return (dt, time, velocity, turn, tuck, cut) => {
    relative().multiply(bind);
    collar.matrix.copy(matrix);
    collar.matrixWorldNeedsUpdate = true;
    sway = T.MathUtils.damp(sway, T.MathUtils.clamp(turn, -1, 1), 6, dt);
    lift = T.MathUtils.damp(lift, velocity, 5, dt);
    flutter += dt * (2.8 + velocity * 6);
    for (let i = 0; i < pos.count; i++) {
      const { u, v, edge, fray } = threads[i];
      const fold =
        Math.sin(13 * u + v * 1.9 + v * Math.sin(flutter - v * 5)) * 0.036 +
        Math.sin(23 * u) * 0.014;
      const gust = Math.sin(flutter - v * 5 + u * 2);
      const wide = 0.245 + 0.21 * v + 0.06 * lift * v;
      const trail = 0.12 + lift * 0.59 + tuck * 0.15;
      const x = u * wide + v * v * (0.055 * gust + 0.31 * sway + 0.09 * cut);
      const y =
        0.61 -
        0.053 * edge -
        v * (1.23 - 0.13 * tuck) +
        fray +
        v * v * (0.34 * lift + 0.075 * gust * lift);
      const z =
        0.233 +
        fold -
        0.073 * edge * edge +
        trail * v +
        0.05 * v * gust +
        0.095 * Math.sin(v * Math.PI);
      p.set(x, y, z).applyMatrix4(matrix);
      const weight = (1 - v) ** 4;
      pos.setXYZ(
        i,
        x + (p.x - x) * weight,
        y + (p.y - y) * weight,
        z + (p.z - z) * weight,
      );
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
  };
}
// Keep the metal embroidery independent of the simulation grid.
function brocade() {
  const w = 512,
    h = 768,
    pixels = new Uint8Array(w * h * 4);
  let seed = 67;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = ((i + 0.5) / w) * 2 - 1,
        y = 1 - (j + 0.5) / h,
        d = Math.abs(x);
      const r = Math.hypot(x, (y - 0.345) * 3.58);
      const ray = Math.atan2((y - 0.345) * 3.58, x) * 12;
      const border = Math.min(1 - d, Math.abs(0.886 - y) * 3.58);
      const edge =
        (border > 0.043 && border < 0.067) ||
        (border > 0.096 && border < 0.104);
      const crest =
        Math.abs(r - 0.338) < 0.015 ||
        Math.abs(r - 0.296) < 0.006 ||
        (r > 0.354 &&
          r < 0.405 + 0.059 * Math.cos(ray) &&
          Math.cos(ray) > 0.95) ||
        (d < 0.013 && y > 0.17 && y < 0.67) ||
        (d < 0.022 && y > 0.32 && y < 0.39) ||
        (Math.abs(d - 0.145) < 0.009 && y > 0.306 && y < 0.415) ||
        d + 3.58 * Math.abs(y - 0.69) < 0.062;
      seed = (seed * 16807) % 2147483647;
      const grain = seed / 2147483647;
      const gold = (edge || crest) && grain > 0.09;
      const diffuse =
        (0.63 + 0.32 * grain + 0.05 * Math.sin(i * 2 + j)) * (1 - 0.46 * y * y);
      const k = (j * w + i) * 4;
      pixels[k] = diffuse * (gold ? 231 : 131);
      pixels[k + 1] = diffuse * (gold ? 186 : 29);
      pixels[k + 2] = diffuse * (gold ? 105 : 36);
      pixels[k + 3] = 255;
    }
  const map = new T.DataTexture(pixels, w, h);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
