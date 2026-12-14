import * as T from "../lib/three.module.js";

// Meter-based texture coordinates are stored in the part's rest frame, so
// grain stays attached to moving parts. All finishes share the source scans.
const scans = new Map(),
  finishes = new Map();
const cloth = "denim_fabric_04",
  panel = "painted_concrete_02",
  alloy = "metal_plate_02",
  ground = "smooth_concrete_floor";
function tile(name, layer) {
  const id = name + "_" + layer;
  if (!scans.has(id)) {
    const map = new T.TextureLoader().load(
      new URL(id + ".jpg", import.meta.url).href,
    );
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    if (layer === "diff") map.colorSpace = T.SRGBColorSpace;
    scans.set(id, map);
  }
  return scans.get(id);
}
export function paving() {
  const map = tile(ground, "diff"),
    normalMap = tile(ground, "nor_gl"),
    roughnessMap = tile(ground, "rough");
  for (const t of [map, normalMap, roughnessMap]) t.repeat.set(7, 9);
  const mat = new T.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap,
    normalScale: new T.Vector2(0.6, 0.6),
    roughness: 0.95,
    color: 0xd9e3ed,
    metalness: 0.07,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
 float mineral = dot(texture2D(map,vMapUv).rgb,vec3(.27,.59,.14));
 diffuseColor.rgb*=vec3(.146+mineral*2.08);
 `,
    );
  };
  return mat;
}
const recipes = {
  ceramic: [alloy, 0.45, 0.14, 0.085, 0.43],
  graphite: [alloy, 0.62, 0.58, 0.22, 0.32],
  rubber: [alloy, 0.98, 0.055, 0.28, 0.23],
  textile: [cloth, 1, 0.02, 0.65, 0.16],
  visor: [null, 0.145, 0.73, 0, 1],
  facade: [panel, 0.98, 0.04, 0.32, 4.6],
  iron: [alloy, 0.85, 0.44, 0.48, 2.4],
};
export const weave = 0x242833,
  glass = 0x101929;
export function finish(color, level) {
  const hex = color.getHex();
  const type = level
    ? hex === 0x1b2229 || hex === 0x464d53
      ? "iron"
      : "facade"
    : hex === glass
      ? "visor"
      : hex === weave
        ? "textile"
        : hex === 0x11151b
          ? "rubber"
          : Math.max(color.r, color.g, color.b) > 0.45
            ? "ceramic"
            : "graphite";
  if (!finishes.has(type)) {
    const [scan, roughness, metalness, depth, period] = recipes[type];
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness,
      metalness,
    });
    if (scan) {
      mat.normalMap = tile(scan, "nor_gl");
      mat.normalScale.set(depth, depth);
      mat.roughnessMap = tile(scan, "rough");
      // Keep a satin baseline even over the polished areas of the scan.
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
 vec4 patina=texture2D(roughnessMap, vRoughnessMapUv);
 float roughnessFactor=roughness * (.47+.69*patina.g);
 diffuseColor.rgb*=1.055-.21*patina.g;
 `,
        );
      };
    }
    mat.userData.period = period;
    finishes.set(type, mat);
  }
  return finishes.get(type);
}
export function project(g, mat) {
  const { position: p, uv } = g.attributes;
  const u = new T.Vector3(),
    v = new T.Vector3(),
    a = new T.Vector3();
  const scale = 1 / mat.userData.period;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    u.fromBufferAttribute(p, i + 1).sub(a);
    v.fromBufferAttribute(p, i + 2).sub(a);
    u.cross(v);
    const x = Math.abs(u.x),
      y = Math.abs(u.y),
      z = Math.abs(u.z);
    for (let j = i; j < i + 3; j++) {
      const s = x > z && x > y ? p.getZ(j) : p.getX(j);
      const t = y > x && y > z ? p.getZ(j) : p.getY(j);
      uv.setXY(j, s * scale, t * scale);
    }
  }
}
// High dynamic range reflection studio. Narrow strips and the low dark band
// make curvature legible even on black parts against a bright sky.
export function reflections() {
  const w = 512,
    h = 256,
    data = new Uint16Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const y = j / h,
        x = i / w;
      let energy = y < 0.36 ? 0.24 : y < 0.54 ? 0.06 : y < 0.72 ? 0.93 : 1.47;
      if (
        y > 0.49 &&
        y < 0.68 &&
        ((x > 0.12 && x < 0.19) || (x > 0.67 && x < 0.76))
      )
        energy = 5.8;
      if (y > 0.73 && y < 0.77 && x < 0.66) energy = 8.5;
      if (y > 0.29 && y < 0.32) energy = 1.48;
      const rgb = y > 0.5 ? [0.76, 0.88, 1] : [1, 0.88, 0.76];
      for (let k = 0; k < 4; k++)
        data[(j * w + i) * 4 + k] = T.DataUtils.toHalfFloat(
          k === 3 ? 1 : energy * rgb[k],
        );
    }
  const map = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  return map;
}
