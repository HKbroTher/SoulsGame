import * as T from "./lib/three.module.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";

// A fluted, layered wool collar drapes around the pauldrons. Geometry is
// authored in bind-pose metres and follows the upper torso, not the camera.
export function vestments(body) {
  const wrap = new T.Group();
  body.add(wrap);
  wrap.matrixAutoUpdate = false;
  const gold = new T.MeshStandardMaterial({
    color: 0xb78b48,
    roughness: 0.39,
    metalness: 0.76,
  });
  const velvet = new T.MeshStandardMaterial({
    color: 0x4c1115,
    roughness: 0.94,
    side: T.DoubleSide,
  });
  const metal = [],
    cloth = [];
  const point = (t, v) => {
    const front = Math.max(0, -Math.cos(t)),
      side = Math.sin(t);
    const fold =
      0.01 * Math.sin(28 * v + 2.2 * Math.cos(t * 3)) +
      0.005 * Math.sin(t * 17 + v * 4);
    const r = 0.155 + 0.17 * v + fold;
    return new T.Vector3(
      side * (r + 0.055 * v),
      0.723 -
        0.13 * v -
        0.087 * front * v +
        0.021 * Math.sin(3 * t + v) -
        0.028 * v * Math.cos(t * 2),
      Math.cos(t) * (0.167 + 0.095 * v + fold) + 0.006,
    );
  };
  const shawl = new T.PlaneGeometry(1, 1, 112, 24);
  const pos = shawl.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const p = point((2 * Math.PI * (i % 113)) / 112, Math.floor(i / 113) / 24);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  shawl.computeVertexNormals();
  cloth.push(shawl.toNonIndexed());
  const band = Array.from({ length: 96 }, (_, i) =>
    point((Math.PI * i) / 48, 1),
  );
  metal.push(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(band, true),
      144,
      0.004,
      5,
      true,
    ).toNonIndexed(),
  );
  for (const s of [-1, 1]) {
    const p = point(Math.PI + s * 0.76, 0.94);
    const brooch = new T.TorusGeometry(0.046, 0.009, 8, 28);
    brooch.rotateY(s * 0.54).translate(p.x, p.y, p.z - 0.016);
    metal.push(brooch.toNonIndexed());
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      metal.push(
        new T.SphereGeometry(0.0065, 6, 5)
          .translate(
            p.x + 0.034 * Math.sin(a),
            p.y + 0.034 * Math.cos(a),
            p.z - 0.029,
          )
          .toNonIndexed(),
      );
    }
  }
  for (let j = 0; j < 2; j++)
    for (let i = -12; i <= 12; i++) {
      let t = i / 12;
      const link = new T.TorusGeometry(0.012, 0.0028, 5, 12);
      link
        .scale(1.38, 1, 1)
        .rotateX(i % 2 ? 0.99 : 0)
        .rotateZ(t * 0.62);
      link.translate(
        0.244 * t,
        0.413 - 0.056 * j + (0.135 + 0.056 * j) * t * t,
        -0.282 + 0.064 * t * t,
      );
      metal.push(link.toNonIndexed());
    }
  for (const [pieces, material] of [
    [cloth, velvet],
    [metal, gold],
  ]) {
    const mesh = new T.Mesh(mergeGeometries(pieces), material);
    mesh.castShadow = mesh.receiveShadow = true;
    wrap.add(mesh);
  }
  return wrap;
}
