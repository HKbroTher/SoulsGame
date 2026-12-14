import * as T from "../lib/three.module.js";
// A section is [height, half-width, half-depth, fore/aft offset, lateral offset].
// Interpolate the dimensions along each shell and round the corners in section.
export function contour(sections, power = 0.82, sides = 32, steps = 3) {
  const coords = [],
    uv = [],
    indices = [],
    count = (sections.length - 1) * steps;
  function blend(i, f, k) {
    const value = (j) =>
      sections[Math.max(0, Math.min(j, sections.length - 1))][k] || 0;
    const b = value(i),
      c = value(i + 1),
      m = (c - value(i - 1)) * 0.5,
      n = (value(i + 2) - b) * 0.5;
    return (
      b + f * (m + f * (3 * (c - b) - 2 * m - n + f * (m + n + 2 * (b - c))))
    );
  }
  const curve = (a) => Math.sign(a) * Math.abs(a) ** power;
  for (let j = 0; j <= count; j++) {
    const i = Math.min(sections.length - 2, Math.floor(j / steps)),
      f = j / steps - i;
    const [y, xr, zr, oz, ox] = [0, 1, 2, 3, 4].map((k) => blend(i, f, k));
    for (let k = 0; k < sides; k++) {
      const a = (2 * Math.PI * k) / sides;
      coords.push(
        ox + Math.max(0.0001, xr) * curve(Math.sin(a)),
        y,
        oz + Math.max(0.0001, zr) * curve(Math.cos(a)),
      );
      uv.push(k / sides, j / count);
      const a0 = j * sides + k,
        b = j * sides + ((k + 1) % sides);
      if (j < count) indices.push(a0, b, a0 + sides, b, b + sides, a0 + sides);
    }
  }
  for (let k = 1; k < sides - 1; k++) {
    const n = count * sides;
    indices.push(0, k + 1, k, n, n + k, n + k + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Conforming overlays follow the actual shell instead of floating flat labels.
// u and v are cross-section index and interpolated ring index, respectively.
export function inlay(base, sides, left, right, bottom, top, offset, lean = 0) {
  const { position, normal } = base.attributes;
  const coords = [],
    uv = [],
    indices = [];
  const cols = Math.ceil(right - left),
    rows = Math.ceil(top - bottom);
  const count = position.count / sides;
  const p = new T.Vector3(),
    n = new T.Vector3(),
    tmp = new T.Vector3();
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const u = left + ((right - left) * i) / cols + (lean * j) / rows,
        v = bottom + ((top - bottom) * j) / rows;
      const x = Math.floor(u),
        y = Math.floor(v);
      p.setScalar(0);
      n.setScalar(0);
      for (const du of [0, 1])
        for (const dv of [0, 1]) {
          const index =
            Math.min(count - 1, y + dv) * sides +
            ((((x + du) % sides) + sides) % sides);
          const w = (1 - Math.abs(u - x - du)) * (1 - Math.abs(v - y - dv));
          p.addScaledVector(tmp.fromBufferAttribute(position, index), w);
          n.addScaledVector(tmp.fromBufferAttribute(normal, index), w);
        }
      p.addScaledVector(n.normalize(), offset);
      coords.push(p.x, p.y, p.z);
      uv.push(i / cols, j / rows);
      const k = j * (cols + 1) + i;
      if (i < cols && j < rows)
        indices.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
