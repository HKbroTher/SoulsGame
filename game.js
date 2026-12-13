import * as T from "./lib/three.module.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";
import { districts } from "./districts.js";
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(61, 1, 0.08, 190),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
function minRatio() {
  return Math.min(1, 1600 / innerWidth);
}
function resize() {
  renderer.setPixelRatio(minRatio());
  renderer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
onresize = resize;
resize();
const { sin, cos, abs, min, max, hypot, PI } = Math,
  V = T.Vector3,
  tex = new T.TextureLoader();
let seed = 439;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function texture(name, color = true) {
  const t = tex.load("assets/" + name + ".jpg");
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  if (color) t.colorSpace = T.SRGBColorSpace;
  return t;
}
const sky = texture("sky");
sky.mapping = T.EquirectangularReflectionMapping;
scene.background = sky;
scene.environment = sky;
scene.environmentIntensity = 0.72;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.17;
scene.backgroundIntensity = 0.88;
scene.fog = new T.FogExp2(0x727f87, 0.031);
scene.add(new T.HemisphereLight(0xaac2db, 0x675844, 0.85));
const sun = new T.DirectionalLight(0xffdfae, 3.6);
sun.position.set(-28, 42, -32);
scene.add(sun);
// Blend the lower sky with the current fog so distant masonry dissolves
// into the same horizon even during a transition between districts.
const horizon = new T.Mesh(
  new T.SphereGeometry(156, 40, 24),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      panorama: { value: sky },
      mist: { value: scene.fog.color },
      strength: { value: 1 },
    },
    vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D panorama;uniform vec3 mist;uniform float strength;varying vec3 ray;
 void main(){
 vec3 d=normalize(ray);
 vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(d.y)*.31830989+.5);
 vec3 skyLight=texture2D(panorama,uv).rgb*strength;
 vec3 clouds=skyLight*vec3(.64,.73,.95)+.18*mist;
 gl_FragColor=vec4(mix(mist,clouds,smoothstep(.015,.44,d.y)),1.);
 #include <colorspace_fragment>
 }`,
  }),
);
scene.add(horizon);
const districtLight = new T.PointLight(0xff9633, 0, 14);
scene.add(districtLight);

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -49,
  right: 49,
  bottom: -49,
  top: 49,
  far: 130,
});
sun.shadow.mapSize.setScalar(2048);
sun.shadow.normalBias = 0.045;
const mat = (color, extra = {}) =>
  new T.MeshStandardMaterial({ color, ...extra });
function stone(n, c, normal = true) {
  return mat(c, {
    map: texture(n),
    normalMap: texture(n + (normal ? "-n" : "-nor_gl"), false),
    aoMap: texture(n + "-ao", false),
    aoMapIntensity: 1.25,
    roughnessMap: texture(n + "-rough", false),
    roughness: 0.89,
  });
}
const wall = stone("medieval_blocks_02", 0x938b80),
  floor = stone("cobblestone_floor_08", 0xaca79d),
  trim = stone("stone_floor", 0xaaa08c, false),
  rock = stone("rock_wall_02", 0x635e59, false),
  iron = mat(0x282527),
  gold = mat(0xac7737, { metalness: 0.37, roughness: 0.4 }),
  cloth = mat(0x561617),
  black = mat(0x110f10),
  glow = (c) => new T.MeshBasicMaterial({ color: c }),
  fire = glow(0xffba46),
  white = glow(0xffefbe),
  red = glow(0xff3717);
let world = new T.Group();
scene.add(world);
function group(p, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  p.add(g);
  g.position.set(x, y, z);
  return g;
}
function mesh(p, g, m, x, y, z) {
  let o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  p.add(o);
  o.castShadow = o.receiveShadow = true;
  return o;
}
function box(p, m, x, y, z, w, h, d) {
  let g = new T.BoxGeometry(w, h, d),
    uv = g.attributes.uv;
  if (m.map)
    for (let i = 0; i < 24; i++)
      uv.setXY(
        i,
        (uv.getX(i) * (i < 8 ? d : w)) / 3,
        (uv.getY(i) * (i >= 8 && i < 16 ? d : h)) / 3,
      );
  return mesh(p, g, m, x, y, z);
}
const cyl = (p, m, x, y, z, r, h, t = r, n = 10) => {
  let g = new T.CylinderGeometry(t, r, h, n),
    uv = g.attributes.uv;
  if (m.map && h > 2)
    for (let i = 0; i < 2 * (n + 1); i++)
      uv.setXY(i, uv.getX(i) * r * 2, (uv.getY(i) * h) / 3);
  return mesh(p, g, m, x, y, z);
};
function orb(p, m, x, y, z, a, b = a, c = a) {
  let o = mesh(p, new T.SphereGeometry(1, 10, 7), m, x, y, z);
  o.scale.set(a, b, c);
  return o;
}
function batch(p) {
  p.updateWorldMatrix(true, true);
  const inv = p.matrixWorld.clone().invert(),
    sets = new Map();
  p.traverse((o) => {
    if (o.isMesh) {
      if (!sets.has(o.material)) sets.set(o.material, []);
      // Preserve shared vertices on curved stonework when batching by material.
      const part = o.geometry.clone();
      if (!part.index) {
        const count = part.attributes.position.count;
        part.setIndex(Array.from({ length: count }, (_, i) => i));
      }
      part.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      sets.get(o.material).push(part);
    }
  });
  p.clear();
  sets.forEach((gs, m) => mesh(p, mergeGeometries(gs), m, 0, 0, 0));
}
const districtPaving = [floor.clone(), floor.clone(), trim.clone()];
districtPaving[0].color.setHex(0x668781);
districtPaving[0].roughness = 0.31;
districtPaving[1].color.setHex(0x806057);
districtPaving[1].metalness = 0.25;
districtPaving[2].color.setHex(0x827d93);
districtPaving[2].roughness = 0.43;
let paving = floor;
const paths = [],
  solids = [];
// Each strip carries its own height, including the two overlapping routes.
function path(
  x,
  z,
  w,
  d,
  y,
  end = y,
  axis = "z",
  name = "守夜庭",
  foundation = true,
) {
  const slope = (end - y) / (axis == "z" ? d : w);
  paths.push({
    x,
    z,
    w,
    d,
    name,
    h: (a, b) => (y + end) / 2 + slope * (axis == "z" ? b - z : a - x),
  });
  let count = max(1, Math.ceil(abs(end - y) * 4));
  for (let i = 0; i < count; i++) {
    let u = (i + 0.5) / count - 0.5,
      a = x + (axis == "x" ? u * w : 0),
      b = z + (axis == "z" ? u * d : 0),
      h = y + (end - y) * (u + 0.5);
    box(
      world,
      paving,
      a,
      h - 0.52,
      b,
      axis == "x" ? w / count : w,
      1.04,
      axis == "z" ? d / count : d,
    );
  }
  if (foundation && count == 1 && w >= 8 && d >= 8)
    box(world, wall, x, y - 12, z, w - 0.4, 22, d - 0.4);
}
path(0, 24, 14, 12, 0);
path(0, 15, 6, 6, 0);
path(0, 6, 12, 12, 0);
path(-11, 6, 10, 5, 0, 0, "x", "忏悔桥");
path(-22, 6, 12, 12, 0);
path(-22, -4, 6, 8, 6, 0, "z", "殉道长阶");
path(-22, -14, 12, 12, 6, 6, "z", "西廊");
path(-11, -14, 10, 6, 6, 6, "x", "列王廊");
path(0, -14, 12, 12, 6, 6, "z", "钟门");
path(0, -4, 5, 8, 6, 0, "z", "归途");
path(0, -23, 6, 6, 6);
path(0, -38, 26, 24, 6, 6, "z", "无声大殿");
path(13, 24, 12, 5, 0, -5, "x", "沉骨径");
path(22, 24, 6, 9, -5, -5, "z", "沉骨径");
path(22, 9, 6, 21, -5, -5, "z", "沉骨径");
path(22, -5, 10, 7, -5, -5, "z", "灰墓");
path(0, -5, 34, 5, -5, -5, "x", "灰墓");
path(-22, -5, 10, 6, -5, -5, "z", "灰墓");
function ground(x, z, y, margin = 0) {
  return paths.find(
    (p) =>
      abs(p.x - x) <= p.w / 2 + margin + 0.001 &&
      abs(p.z - z) <= p.d / 2 + margin + 0.001 &&
      abs(p.h(x, z) - y) < 0.72,
  );
}
function column(x, y, z, h, r = 0.46) {
  solids.push([x, z, y, y + h, r]);
  cyl(world, trim, x, y + h / 2, z, r, h, r * 0.8);
  for (let [v, s] of [
    [0.15, 1.6],
    [0.42, 1.32],
    [0.63, 1.1],
    [h - 0.55, 1.2],
    [h - 0.3, 1.5],
    [h - 0.08, 1.7],
  ])
    cyl(world, trim, x, y + v, z, s * r, 0.21);
  for (let j of [-1, 1])
    cyl(world, wall, x + r * j * 0.84, y + h / 2, z, r * 0.27, h);
}
function arch(x, y, z, w, h, rot = 0) {
  let a = group(world, x, y, z);
  a.rotation.y = rot;
  // Twin mouldings flank each arch. The key repeats the broken bell sigil.
  const crown = h + w * 0.66;
  box(a, trim, 0, crown, 0, 0.72, 0.72, 1).rotation.z = PI / 4;
  for (const face of [-1, 1]) {
    mesh(
      a,
      new T.TorusGeometry(0.225, 0.025, 4, 16, PI * 1.84),
      gold,
      0,
      crown,
      0.51 * face,
    ).rotation.z = PI * 0.58;
    box(a, gold, 0, crown - 0.085, 0.51 * face, 0.048, 0.62, 0.048);
  }
  for (let s of [-1, 1]) {
    for (const face of [-1, 1]) {
      const line = new T.QuadraticBezierCurve3(
        new V(s * (w * 0.5 - 0.18), h, 0.39 * face),
        new V(s * (w * 0.5 - 0.18), h + w * 0.33, 0.39 * face),
        new V(0, crown - 0.23, 0.39 * face),
      );
      mesh(a, new T.TubeGeometry(line, 11, 0.095, 5, false), trim, 0, 0, 0);
      cyl(a, trim, s * w * 0.5, h / 2, 0.44 * face, 0.117, h, 0.095, 8);
      cyl(a, gold, s * w * 0.5, h - 0.43, 0.44 * face, 0.16, 0.08);
    }
    column(x + ((s * w) / 2) * cos(rot), y, z - ((s * w) / 2) * sin(rot), h);
    for (let i = 0; i < 11; i++) {
      const point = (t) => [s * w * 0.5 * (1 - t * t), h + w * 0.66 * t],
        [u, v] = point(i / 11),
        [l, k] = point((i + 1) / 11);
      box(
        a,
        trim,
        (u + l) / 2,
        (v + k) / 2,
        0,
        0.62,
        hypot(l - u, k - v) + 0.03,
        0.75,
      ).rotation.z = -Math.atan2(l - u, k - v);
    }
  }
}
function tower(x, z, r, h) {
  solids.push([x, z, -24, h, r]);
  cyl(world, wall, x, h / 2 - 12, z, r, h + 24, r, 12);
  for (let y = h; y > 0; y -= 6) {
    cyl(world, trim, x, y, z, r * 1.1, 0.52, r * 1.05, 12);
    for (let j = 0; j < 12; j++) {
      let a = (j * PI) / 6;
      box(
        world,
        iron,
        x + sin(a) * r * 0.97,
        y - 2.6,
        z + cos(a) * r * 0.97,
        0.55,
        3,
        0.16,
      ).rotation.y = a;
    }
  }
  cyl(world, iron, x, h + r * 1.7, z, r * 1.14, r * 3.4, 0.04, 12);
  cyl(world, gold, x, h + r * 3.4, z, 0.1, 3);
  for (let j = 0; j < 6; j++)
    cyl(
      world,
      trim,
      x + r * sin((j * PI) / 3),
      h + 1,
      z + r * cos((j * PI) / 3),
      0.46,
      4,
      0,
    );
}
for (let i = 0; i < 62; i++) {
  let a = i * 2.4,
    r = 230 + rnd() * 42,
    x = sin(a) * r,
    z = cos(a) * r - 10;
  tower(x, z, 2 + rnd() * 5, rnd() * 35);
  let o = mesh(world, new T.DodecahedronGeometry(1, 0), rock, x, -18, z);
  o.scale.set(17, 15 + rnd() * 28, 15);
}
for (let s of [-1, 1]) {
  for (let z of [29, 18, 11, 1, -10, -19, -28, -48])
    tower(
      s * (z < -24 ? 16 : z == 29 ? 14 : 10),
      z,
      2.65,
      z < -24 ? 25 : 5 + rnd() * 11,
    );
  for (let z = -49; z < -25; z += 6) {
    arch(s * 13, 6, z + 3, 6, 10, PI / 2);
    box(world, wall, s * 14, 9, z + 3, 2, 9, 6);
  }
  if (s == 1)
    for (let x of [-28, -16])
      for (let z of [-18, -10, 2, 10])
        column(x, z < 0 ? 6 : 0, z, 4 + rnd() * 6);
  for (let x of [-16, -10, -4, 2, 8, 14]) arch(x + 3, -5, -5 + s * 2.6, 6, 3);
  if (s == 1) for (let z = 1; z < 20; z += 6) arch(22, -5, z, 6, 4);
  if (s == 1) for (let x = -16; x <= -6; x += 5) arch(x, 6, -14, 6, 5, PI / 2);
  for (let z of [18, 15, 12, -20, -23, -26])
    column(s * 3.2, z > 0 ? 0 : 6, z, 2.3);
}
for (let z of [18, 12, 0, -8, -20, -26])
  arch(0, z > -8 ? 0 : 6, z, 6, z == -26 ? 10 : 5);
for (let x of [-16, -6]) arch(x, 0, 6, 5, 4, PI / 2);
box(world, wall, 22, -0.3, 9, 8, 1, 22);
box(world, wall, 0, -0.65, -5, 35, 0.6, 6);
for (let x of [-9, 9]) tower(x, -54, 5, 34);
arch(0, 6, -50, 14, 18);
box(world, wall, 0, 13, -52, 17, 20, 3);
cyl(world, gold, 0, 22, -40, 3, 5, 1.4);
cyl(world, gold, 0, 19.5, -40, 3.5, 0.6, 3);
cyl(world, iron, 0, 30, -40, 0.23, 14);
orb(world, iron, 0, 19, -40, 0.64);
for (let x of [-13, 13]) arch(x, 6, -40, 26, 15, PI / 2);
for (let i = 0; i < 650; i++) {
  let p = paths[Math.floor(rnd() * paths.length)],
    x = p.x + (rnd() - 0.5) * p.w,
    z = p.z + (rnd() - 0.5) * p.d,
    r = rnd() ** 4 * 0.23 + 0.025;
  box(world, trim, x, p.h(x, z), z, r, r * 0.5, r * 0.76).rotation.y = i;
}

const flames = [];
const cv = document.createElement("canvas");
cv.width = cv.height = 128;
const ctx = cv.getContext("2d"),
  grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
grad.addColorStop(0, "#ffaf58");
grad.addColorStop(0.27, "#ff761736");
grad.addColorStop(1, "#ff6b0000");
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 128, 128);
const haloMat = new T.SpriteMaterial({
  map: new T.CanvasTexture(cv),
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
// View-facing flames. Different world positions sample different sections
// of the same advected noise field, so torches never flare in lockstep.
const emberMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  uniforms: { clock: { value: 0 } },
  vertexShader: `
 varying vec2 vUv;
 varying float phase;
 void main(){
  vUv=uv;
  vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
  phase=modelMatrix[3].x+modelMatrix[3].z*1.23;
  center.xy+=position.xy*vec2(.78,1.);
  gl_Position=projectionMatrix*center;
 }`,
  fragmentShader: `
 varying vec2 vUv;
 varying float phase;
 uniform float clock;
 float hash(vec2 p){return fract(sin(dot(p,vec2(98.31,12.439)))*4358.3);}
 float noise(vec2 p){
  vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }
 void main(){
  float t=clock*3.1+phase;
  vec2 p=vec2(vUv.x-.5,vUv.y);
  p.x+=.105*sin(6.*p.y-t)*p.y;
  float n=noise(vec2(10.*p.x,4.*p.y-t))+.48*noise(vec2(17.*p.x,7.*p.y-1.65*t));
  float f=(1.-p.y)*.47-abs(p.x)*1.58-.34+.31*n;
  float alpha=smoothstep(.06,.19,p.y)*(1.-smoothstep(.76,.99,p.y))*smoothstep(.01,.16,f);
  gl_FragColor=vec4(mix(vec3(1.,.18,.012),vec3(1.,.91,.42),smoothstep(.12,.39,f)),alpha);
 }`,
});
const emberPlane = new T.PlaneGeometry();
function lamp(x, y, z, lit = false) {
  const f = group(scene, x, y + 1, z);
  const plume = new T.Mesh(emberPlane, emberMat);
  plume.position.y = 0.42;
  f.add(plume);
  const halo = new T.Sprite(haloMat);
  halo.scale.set(3, 3, 1);
  f.add(halo);
  flames.push(f);
  if (lit) {
    let l = new T.PointLight(0xff802d, 22, 9);
    l.position.set(x, y + 1.65, z);
    scene.add(l);
  }
}
for (let s of [-1, 1]) {
  for (let z of [18, 12, 1, -9, -21, -27, -46])
    lamp(2 * s, z < 0 ? 6 : 0, z, (z == 18 && s == 1) || (z == -27 && s == -1));
  for (let x of [-18, -7]) lamp(x, 6, -14 + 2 * s);
  for (let z of [18, 7, -4]) lamp(22 + 2 * s, -5, z, s == 1);
  for (let x of [12, 0, -12]) lamp(x, -5, -5 + s * 2, s == -1);
}
lamp(-1, 0, 23, true);
// Set the western stair inside a ruined buttressed arcade.
for (let side of [-1, 1]) {
  const x = -22 + side * 3.5;
  for (let i = 0; i < 8; i++) {
    const h = (i + 1) * 0.75;
    box(world, wall, x, h / 2, -i - 0.5, 1, h + 1, 1);
    box(world, trim, x, h + 0.58, -i - 0.5, 1.16, 0.21, 1.05);
  }
  for (let i = 0; i < 3; i++) lamp(x, 0.78 + 2.25 * i, -0.5 - 3 * i, i === 0);
  for (let i = 0; i < 5; i++) {
    const x = -15 + 2 * i;
    box(world, wall, x, 0.27, 6 + 2.54 * side, 1.94, 0.64, 0.38);
    box(world, trim, x, 0.62, 6 + 2.54 * side, 1.97, 0.11, 0.47);
    box(world, wall, x, 6.22, -14 + side * 3, 1.95, 0.48, 0.45);
  }
}
for (let i = 0; i < 4; i++) {
  const z = 7 - i * 6;
  arch(-29, 0, z, 6, 9 + i * 0.8, PI / 2);
  box(world, wall, -30, -6, z, 2, 18, 6);
}
const gate = group(scene, 0, 0, 0);
for (let i = -6; i <= 6; i++) cyl(gate, iron, i * 0.4, 2.4, 0, 0.075, 5);
for (let i = 1; i < 5; i++) box(gate, gold, 0, i, 0, 5.3, 0.09, 0.18);
for (let i = 0; i < 27; i++)
  box(world, iron, -22, -5 + i * 0.4, -5.85, 1, 0.09, 0.1);
for (let x of [-22.5, -21.5]) box(world, iron, x, 0.35, -5.85, 0.09, 11, 0.1);
// Torn votive standards and a sunburst stitched into each banner.
for (let s of [-1, 1])
  for (let [z, y, x] of [
    [18, 0, 4.35],
    [0, 0, 4.4],
    [-20, 6, 4.3],
    [-27, 6, 8],
    [-48, 6, 7],
  ]) {
    let a = group(world, x * s, y, z);
    cyl(a, iron, 0, 3, 0, 0.06, 6);
    box(a, gold, 0, 5.9, 0, 1.9, 0.07, 0.07);
    for (let i = -7; i <= 7; i++) {
      let h = 3.6 + rnd() * 0.45 - 0.12 * abs(i);
      box(
        a,
        cloth,
        i * 0.1,
        5.85 - h / 2,
        0.08 + 0.05 * sin(i),
        0.105,
        h,
        0.04,
      );
    }
    mesh(a, new T.TorusGeometry(0.4, 0.027, 4, 28), gold, 0, 4.68, 0.17);
    box(a, gold, 0, 4.43, 0.17, 0.042, 2, 0.05);
    for (let i = 0; i < 8; i++)
      box(
        a,
        gold,
        sin((i * PI) / 4) * 0.54,
        4.68 + cos((i * PI) / 4) * 0.54,
        0.17,
        0.023,
        0.16,
        0.035,
      ).rotation.z = (-i * PI) / 4;
  }
// Recessed lancets behind the high altar.
for (let x of [-10, -5, 0, 5, 10]) {
  arch(x, 6, -49.7, 4.7, 6);
  box(world, iron, x, 9.1, -50.32, 3.7, 6, 0.3);
}
for (let j = 0; j < 3; j++) {
  mesh(
    world,
    new T.TorusGeometry(4 + j * 0.35, 0.042, 6, 72),
    gold,
    0,
    6.03,
    -40,
  ).rotation.x = PI / 2;
}
const altarLight = new T.PointLight(0xff9b43, 95, 16);
altarLight.position.set(0, 10, -42);
scene.add(altarLight);
const rim = new T.DirectionalLight(0xbddafa, 1.05);
rim.position.set(4, 5, 8);
scene.add(rim);
const chapel = new T.PointLight(0xffbf79, 150, 14);
chapel.position.set(3, 10, -34);
scene.add(chapel);
const ring = orb(scene, white, 22, -4, -5, 0.21),
  seal = orb(scene, white, -26, 7, -17, 0.2);
function knight(x, y, z, type) {
  const lord = type === "lord",
    heavy = lord || type === "guard",
    hero = type === "hero";
  const root = group(scene, x, y, z),
    body = group(root, 0, 1, 0);
  root.scale.setScalar(lord ? 2.2 : heavy ? 1.21 : hero ? 1 : 0.92);
  const shadow = mesh(
    root,
    new T.CircleGeometry(0.91, 20),
    new T.MeshBasicMaterial({
      color: 0x040301,
      map: haloMat.map,
      depthWrite: false,
      transparent: true,
      opacity: 0.96,
    }),
    0,
    0.038,
    0,
  );
  shadow.rotation.x = -PI / 2;
  shadow.castShadow = false;
  let life = lord ? 740 : heavy ? 150 : hero ? 100 : 75;
  return {
    root,
    body,
    p: root.position,
    home: root.position.clone(),
    hp: life,
    life,
    type,
    heavy,
    lord,
    yaw: 0,
    cd: 0,
    hit: 0,
    atk: null,
    walk: 0,
  };
}
const traps = [];
const nodes = [],
  links = [],
  markers = [],
  barriers = [],
  rooms = {},
  landscapes = [],
  artSites = [],
  extraFoes = [],
  bosses = [];
const unlocked = (i) => save[i + (i === 0 ? "f" : "d")] && save[i + "k"];
const defenders = (n) => n.foes.some((a) => a.hp > 0);
const home = {
  id: "home",
  name: "守夜庭",
  pos: new V(-1, 0, 23),
  kind: "fire",
  i: -1,
  foes: [],
};
const fires = [home];
const byId = (id) => (id === "home" ? home : rooms[id]);
function areaMarker(n) {
  const { x, y, z } = n.pos;
  const c =
    n.kind === "fire"
      ? 0xffad46
      : n.kind === "cache" || n.kind === "relic"
        ? 0xffecbb
        : districts[n.i].color;
  const groupObj = group(scene, x, y, z);
  const m = glow(c);
  const halo = new T.Sprite(haloMat.clone());
  halo.material.color.setHex(c);
  halo.position.y = 1.48;
  halo.scale.setScalar(3);
  groupObj.add(halo);
  if (n.kind === "switch" || n.kind === "lever" || n.kind === "ladder") {
    cyl(groupObj, trim, 0, 0.55, 0, 0.65, 1.1, 0.39);
    for (let j = 0; j < 2; j++)
      mesh(
        groupObj,
        new T.TorusGeometry(0.73 - j * 0.22, 0.045, 8, 40),
        j ? m : gold,
        0,
        1.65,
        0,
      ).rotation.y = (j * PI) / 2;
    for (let j = 0; j < 6; j++)
      box(groupObj, gold, 0, 1.65, 0, 0.038, 1.38, 0.038).rotation.z =
        (j * PI) / 6;
  } else if (n.kind === "fire") {
    cyl(groupObj, iron, 0, 0.32, 0, 0.8, 0.64, 0.55);
    cyl(groupObj, gold, 0, 0.71, 0, 0.5, 0.14, 0.76);
    const flame = new T.Mesh(emberPlane, emberMat);
    flame.position.y = 1.08;
    groupObj.add(flame);
  } else {
    box(groupObj, trim, 0, 0.23, 0, 1, 0.46, 0.75);
    box(groupObj, gold, 0, 0.48, 0, 0.92, 0.06, 0.66);
  }
  n.token = mesh(groupObj, new T.OctahedronGeometry(0.23), m, 0, 1.46, 0);
  n.token.scale.y = 1.8;
  n.marker = groupObj;
  markers.push(n);
}
function lane(a, b, gateKey, width = 6) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    axis = dx ? "x" : "z",
    k = dx || dz,
    sign = Math.sign(k),
    d = abs(k) - a.rad - b.rad;
  if ((dx && dz) || d < 0.1) throw Error("Invalid crossing " + a.id + b.id);
  let x = (a.x + b.x + (dx ? sign * (a.rad - b.rad) : 0)) / 2,
    z = (a.z + b.z + (dz ? sign * (a.rad - b.rad) : 0)) / 2;
  const h = (a.y + b.y) / 2;
  path(
    x,
    z,
    dx ? d : width,
    dz ? d : width,
    sign > 0 ? a.y : b.y,
    sign > 0 ? b.y : a.y,
    axis,
    a.name + " · " + b.name,
  );
  links.push({ a, b, gateKey });
  const rot = dx ? PI / 2 : 0;
  if (
    a.i === 1 &&
    b.i === 1 &&
    !gateKey &&
    a.kind !== "fire" &&
    b.kind !== "fire" &&
    d > 12
  ) {
    const g = group(scene, x, h + 0.09, z),
      m = new T.MeshBasicMaterial({
        color: 0xff5f16,
        transparent: true,
        side: T.DoubleSide,
      });
    const disk = mesh(g, new T.RingGeometry(1.91, 2.48, 34), m, 0, 0.02, 0);
    disk.rotation.x = -PI / 2;
    g.rotation[dx ? "z" : "x"] =
      (dx ? 1 : -1) * Math.atan(((b.y - a.y) * sign) / d);
    for (let j = -2; j <= 2; j++) box(g, m, j * 0.63, 0, 0, 0.22, 0.1, 3);
    const plume = cyl(g, m, 0, 0.05, 0, 2.45, 1.55, 0.4);
    traps.push({
      g,
      m,
      plume,
      key: z > 24 ? "1d" : "1k",
      next: 0,
      offset: rnd() * 4,
    });
  }

  if (gateKey) {
    const door = group(scene, x, h, z);
    door.rotation.y = rot;
    for (let j = -6; j <= 6; j++)
      cyl(door, iron, (j * width) / 12, 2, 0, 0.09, 5.7);
    for (let j = 0; j < 4; j++)
      box(door, gold, 0, j * 1.26, 0, width, 0.1, 0.17);
    batch(door);
    barriers.push({ key: gateKey, x, y: h, z, axis, width, door });
    arch(x, h, z, width + 0.45, 5, rot);
  }
  if (d > 10) {
    for (let j = 0; j < d; j += 3) {
      const t = (j + 1.5) / d,
        top = a.y + (b.y - a.y) * t;
      for (const s of [-1, 1]) {
        const u = dx ? a.x + sign * (a.rad + j + 1.5) : x + s * width * 0.5,
          v = dz ? a.z + sign * (a.rad + j + 1.5) : z + s * width * 0.5;
        if (j + 1.5 > d) continue;
        box(
          world,
          wall,
          u,
          top - 0.3,
          v,
          dx ? 2.94 : 0.36,
          1.43,
          dx ? 0.36 : 2.94,
        );
        box(
          world,
          trim,
          u,
          top + 0.45,
          v,
          dx ? 2.95 : 0.45,
          0.13,
          dx ? 0.45 : 2.95,
        );
        if (!j || j + 4 >= d)
          cyl(world, trim, u, top + 0.8, v, 0.31, 1.7, 0.14);
      }
    }
  }
}
function closed(b) {
  if (b.key === "final") return !bosses.every((o) => save[o.id]);
  if (b.key.endsWith("boss")) return !unlocked(+b.key[0]);
  return !save[b.key];
}
function blocked(p) {
  return barriers.some(
    (b) =>
      abs(p.y - b.y) < 3.3 &&
      abs(p[b.axis] - b[b.axis]) < 0.38 &&
      abs(p[b.axis === "x" ? "z" : "x"] - b[b.axis === "x" ? "z" : "x"]) <
        b.width / 2 + 0.18 &&
      closed(b),
  );
}
function decorate(n, D) {
  const { x, y, z, rad: r, i } = n,
    c = D.color,
    h = n.kind === "boss" ? 11 : 5;
  const accent = glow(c);
  for (let s of [-1, 1])
    for (let t of [-1, 1]) {
      const X = x + s * (r - 0.7),
        Z = z + t * (r - 0.7);
      column(X, y, Z, h + 0.8);
      if (i === 0) {
        cyl(world, trim, X, y + h + 1.8, Z, 0.82, 2, 0);
        if (s === t) artSites.push(["tree", X, y - 0.8, Z, 8, x * 0.1]);
      } else if (i === 1) {
        cyl(world, iron, X, y + h + 1, Z, 1.1, 3, 0.78);
        cyl(world, accent, X, y + h + 2.51, Z, 0.74, 0.09);
        for (let j = 1; j <= 3; j++) cyl(world, gold, X, y + j, Z, 0.62, 0.15);
      } else {
        cyl(world, gold, X, y + h + 2, Z, 0.46, 3.2, 0.02);
        mesh(
          world,
          new T.TorusGeometry(0.91, 0.047, 6, 28),
          accent,
          X,
          y + h + 1,
          Z,
        );
      }
      if (s !== t) orb(world, accent, X, y + h + 0.82, Z, 0.26);
    }
  // Each guardian is framed by a different skyline, away from the two approaches.
  if (n.kind === "boss") {
    for (let step = -2; step <= 2; step++) {
      const a = step * 0.43,
        X = x + 18 * sin(a),
        Z = z - 18 * cos(a);
      const h = 13 - abs(step) * 1.5;
      arch(X, y - 2, Z, 7.65, h, -a);
      if (i !== 1) artSites.push(["lancet", X, y - 1, Z, 10, -a]);
      else {
        cyl(world, wall, X, y + 2, Z, 2.85, 28, 2.35);
        cyl(world, iron, X, y + 16, Z, 2.9, 1.3);
        for (let j = 0; j < 5; j++)
          cyl(world, accent, X, y + 4 + j * 2.5, Z, 2.82, 0.16);
        for (let j = -1; j <= 1; j++)
          box(world, accent, X + j, y + 3, Z + 2.65, 0.16, 7, 0.11);
      }
    }
    for (let s of [-1, 1]) {
      for (let j = -1; j <= 1; j++)
        arch(x + s * 14, y - 1, z + j * 8, 8, 10, PI / 2);
      artSites.push(["saint", x + s * 11.5, y, z - 10, 8, -s * 0.48]);
      for (let j = -3; j < 4; j++) {
        const a = j * 0.15;
        const xx = x + s * 12.7 * cos(a),
          zz = z + 12.7 * sin(a);
        if (abs(j) > 1) {
          cyl(world, trim, xx, y + 0.3, zz, 0.45, 0.6);
          orb(world, accent, xx, y + 0.79, zz, 0.115);
        }
      }
    }
    if (i === 2) artSites.push(["rose", x, y + 11, z - 17.5, 12, 0]);
  }
  if (n.kind === "boss" || n.kind === "switch") {
    for (let j = 0; j < 3; j++)
      mesh(
        world,
        new T.TorusGeometry(r - 2 - j * 0.32, 0.056, 6, 76),
        j === 1 ? accent : gold,
        x,
        y + 0.035,
        z,
      ).rotation.x = PI / 2;
    if (i === 0 && n.kind === "switch")
      for (let s of [-1, 1])
        artSites.push(["saint", x + s * (r - 1), y, z - r + 2, 8, -s * 0.3]);
    if (i === 1)
      for (let s of [-1, 1])
        for (let t of [-1, 1]) {
          const wheel = group(
            world,
            x + s * (r - 0.7),
            y + 5,
            z + t * (r - 0.7),
          );
          wheel.rotation.y = t * s * 0.8;
          mesh(wheel, new T.TorusGeometry(3, 0.31, 8, 48), iron, 0, 0, 0);
          for (let j = 0; j < 16; j++)
            box(
              wheel,
              gold,
              3 * cos((j * PI) / 8),
              3 * sin((j * PI) / 8),
              0,
              0.89,
              0.45,
              0.62,
            ).rotation.z = (j * PI) / 8;
        }
    if (i === 2)
      for (let j = 0; j < 5; j++) {
        const ring = mesh(
          world,
          new T.TorusGeometry(r - 1 + j * 0.35, 0.11, 6, 80),
          j === 3 ? accent : gold,
          x,
          y + 21,
          z,
        );
        ring.rotation.set(0.28 * j, j * 0.47, j * 0.32);
      }
  }
  // A few halls have intact vaults. Open courtyards reveal adjacent routes.
  if (["b", "e", "i", "l", "p"].includes(n.id[1])) {
    for (let s of [-1, 1]) {
      arch(x, y, z + s * (r - 0.7), 2 * r - 1.4, 6);
      arch(x + s * (r - 0.7), y, z, 2 * r - 1.4, 6, PI / 2);
    }
    if (i !== 2) box(world, wall, x, y + 14.5, z, r * 2 + 1, 1, r * 2 + 1);
  }
  if (n.kind === "fire")
    for (let s of [-1, 1])
      artSites.push(["saint", x + s * (r - 1), y, z - 4, 6, -s * 0.63]);
  {
    for (let j = 0; j < 19; j++) {
      const r1 = rnd() * 0.24 + 0.06;
      box(
        world,
        trim,
        x + (rnd() - 0.5) * r * 1.75,
        y,
        z + (rnd() - 0.5) * r * 1.75,
        r1 * 1.5,
        r1,
        r1,
      ).rotation.y = j;
    }
  }
}
function buildDistrict(D, i) {
  const base = world;
  world = group(scene);
  paving = districtPaving[i];
  const local = [];
  for (let [key, [x, z, y, name, pack, kind]] of Object.entries(D.rooms)) {
    const id = i + key,
      rad = kind === "boss" ? 13 : 7;
    const n = {
      i,
      x,
      y,
      z,
      id,
      rad,
      name,
      kind,
      foes: [],
      pos: new V(x, y, z),
    };
    nodes.push(n);
    rooms[id] = n;
    local.push(n);
    if (kind === "lore") {
      n.reserves = ["fiend", "hollow", "guard"].map((type, j) => {
        const a = knight(
          x + 5 * sin((j * PI * 2) / 3),
          y,
          z + 5 * cos((j * PI * 2) / 3),
          type,
        );
        a.nest = n;
        a.reserve = true;
        a.life *= 1.34;
        a.hp = 0;
        a.root.visible = false;
        extraFoes.push(a);
        return a;
      });
    }
    const beneath = id === "0g" || id === "2f";
    path(x, z, rad * 2, rad * 2, y, y, "z", name, !beneath);
    decorate(n, D);
    if (kind === "fire") fires.push(n);
    if (kind === "boss") bosses.push(n);
    else if (kind) areaMarker(n);
    for (const [j, t] of [...(kind === "boss" ? "B" : pack)].entries()) {
      const role =
        t === "B"
          ? D.beast
          : t === "g"
            ? "guard"
            : t === "f"
              ? "fiend"
              : "hollow";
      const a = knight(x + [0, -3, 3][j], y, z + [0, -2, 2][j], role);
      a.nest = n;
      a.heavy = role !== "hollow" && role !== "fiend";
      a.elite = t === "B";
      a.life = a.hp = a.elite
        ? [1320, 1580, 1820][i]
        : Math.round((role === "fiend" ? 136 : a.life) * (1 + i * 0.22));
      if (a.elite) {
        a.heavy = true;
        a.root.scale.setScalar(i === 2 ? 2.05 : 2.35);
        n.chief = a;
      } else if (role === "fiend") a.root.scale.setScalar(1.18);
      a.root.visible = false;
      n.foes.push(a);
      extraFoes.push(a);
    }
  }
  for (let edge of D.links.split(" ")) {
    const [ab, k] = edge.split(":");
    lane(rooms[i + ab[0]], rooms[i + ab[1]], k && i + k);
  }
  const minX = min(...local.map((n) => n.x)),
    maxX = max(...local.map((n) => n.x)),
    minZ = min(...local.map((n) => n.z)),
    maxZ = max(...local.map((n) => n.z));
  if (i !== 2) {
    const water = mesh(
      world,
      new T.PlaneGeometry(maxX - minX + 56, maxZ - minZ + 56, 40, 40),
      mat(i ? 0x41170b : 0x214848, {
        roughness: 0.29,
        metalness: 0.62,
        emissive: i ? 0xbc3509 : 0x08222a,
      }),
      (minX + maxX) / 2,
      D.level,
      (minZ + maxZ) / 2,
    );
    water.rotation.x = -PI / 2;
  }
  for (let j = 0; j < 16; j++) {
    const x = minX + (maxX - minX) * rnd(),
      z = j % 2 ? minZ - 19 : maxZ + 19;
    if ((i === 1 && z < minZ) || (i === 2 && z > maxZ)) continue;
    tower(x, z, 2 + rnd() * 4, D.level + 26 + rnd() * 32);
  }
  batch(world);
  landscapes.push({ group: world, minX, maxX, minZ, maxZ });
  world = base;
  paving = floor;
}
districts.forEach(buildDistrict);
function outlet(x, y, z, rad, name) {
  return { x, y, z, rad, name };
}
lane(outlet(22, -5, 24, 3, "沉骨径"), rooms["0a"]);
lane(outlet(-22, 0, 6, 6, "守夜庭"), outlet(-22, 1, 38, 7, "南崖"));
path(-22, 38, 14, 14, 1, 1, "z", "南崖");
lane(outlet(-22, 1, 38, 7, "南崖"), rooms["1a"]);
lane(outlet(0, 6, -14, 6, "钟门"), rooms["2a"]);
// Cross-district returns bypass the hub once their far side is reached.
lane(rooms["0r"], outlet(34, 10, -46, 7, "风切长桥"), "coast", 4);
lane(rooms["1i"], outlet(-22, 6, -26, 5, "旧城垣"), "forge", 5);
path(-22, -26, 10, 10, 6, 6, "z", "旧城垣");
path(-22, -20.5, 5, 1, 6);
lane(
  outlet(0, 6, -20, 1, "钟门"),
  outlet(0, 6, -26, 1, "无声大殿"),
  "final",
  5.7,
);
batch(world);

const P = knight(0, 0, 26, "hero"),
  enemies = [];
for (let [x, y, z, t = "hollow"] of [
  [0, 0, 7],
  [-16, 0, 6],
  [-25, 0, 2, "guard"],
  [-20, 6, -16],
  [-9, 6, -14, "guard"],
  [22, -5, 13],
  [19, -5, -6, "guard"],
  [5, -5, -4],
  [-14, -5, -5],
  [0, 6, -39, "lord"],
])
  enemies.push(knight(x, y, z, t));
const B = enemies.at(-1),
  $ = (s) => document.querySelector(s);
enemies.push(...extraFoes);
let save = JSON.parse(localStorage.abbeyPilgrimage || "{}"),
  bank = save.bank || 0,
  st = 100,
  flasks = 4,
  yaw = 0,
  pitch = 0.17,
  lock = null,
  time = 0,
  roll = 0,
  heal = 0,
  dead = 0,
  mode = "title",
  msg = 0,
  fight = false,
  dir = new V(),
  audio;
const keys = new Set(),
  dist = (a, b) => a.p.distanceTo(b.p),
  near = (x, y, z, r = 2.6) => P.p.distanceTo(new V(x, y, z)) < r;
function record() {
  const t = Math.floor(save.elapsed || 0);
  return (
    Math.floor(t / 60) +
    " 分 " +
    (t % 60) +
    " 秒　·　阵亡 " +
    (save.deaths || 0) +
    "　·　残篇 " +
    [save.note0, save.note1, save.note2].filter(Boolean).length +
    "/3"
  );
}
function persist() {
  save.bank = bank;
  localStorage.abbeyPilgrimage = JSON.stringify(save);
}
function tone(freq, dur = 0.3, vol = 0.09, end = freq) {
  if (!audio) return;
  let a = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  a.type = "triangle";
  a.frequency.value = freq;
  a.frequency.exponentialRampToValueAtTime(end, t + dur);
  g.gain.value = vol;
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  a.connect(g).connect(audio.destination);
  a.start();
  a.stop(t + dur);
}
function bell() {
  for (let r of [1, 2.01, 2.74, 4.2]) tone(105 * r, 6, 0.11 / r);
}
function say(s) {
  $("header").innerText = s;
  msg = 3;
}
function panel(s, h) {
  $("main").innerHTML = s + "<small>" + h + "</small>";
}
function menu() {
  if (pad.active) {
    const [a, b, x, , lb, rb, rt, start] = labels();
    panel(
      "缄 钟 修 院",
      mode === "title"
        ? "<strong>ABBEY OF SILENCE</strong><u>" +
            a +
            "　踏入雾境</u><label>手柄已连接　 ·　 " +
            start +
            " 查看按键</label>"
        : a +
            " / " +
            start +
            " 继续<br>左摇杆 移动　右摇杆 视角　R3 锁定<br>" +
            rb +
            " 轻击　" +
            rt +
            " 重击可蓄力　" +
            lb +
            " 疾跑　" +
            b +
            " 翻滚／后撤<br>" +
            x +
            " 饮药　" +
            a +
            " 交互<br>LT / L2 格挡　View / Create 手记",
    );
    return;
  }
  panel(
    "缄 钟 修 院",
    mode === "title"
      ? "<strong>ABBEY OF SILENCE</strong><u>点击踏入雾境</u><label>点击或按手柄确认键　 ·　 Esc 查看按键</label>"
      : "点击继续<br>WASD 移动　鼠标转向　左键轻击　右键重击可蓄力　Q 锁定<br>空格翻滚／后撤　Shift 疾跑　R 饮药　E 交互<br>F 格挡　M 巡礼手记　·　迎击瞬间格挡可反制",
  );
}
let ready = false;
const trials = [
  ["0o", "送葬人", "黎明残页"],
  ["1o", "铸钟者", "炉灰残页"],
  ["2j", "失名者", "星图残页"],
];
let rite = null,
  warning = 0;
function startRite(n) {
  const D = districts[n.i];
  if (defenders(n)) {
    say("清除碑前的守卫");
    return;
  }
  if (save["note" + n.i]) {
    say(D.note);
    msg = 8;
    return;
  }
  rite = { n, wave: 0, delay: 1, foes: [] };
  say("誓约试炼 · 留在碑旁迎战三波守夜人");
}
function playRite(dt) {
  if (!rite) return;
  const r = rite,
    n = r.n;
  if (P.p.distanceTo(n.pos) > 10 || dead) {
    for (const a of n.reserves) {
      a.hp = 0;
      a.root.visible = false;
    }
    rite = null;
    say("誓约中断");
    return;
  }
  if (r.foes.some((a) => a.hp > 0)) return;
  r.delay -= dt;
  if (r.delay > 0) return;
  if (r.wave === 3) {
    save["note" + n.i] = true;
    bank += 240;
    P.hp = P.life;
    flasks++;
    persist();
    say(trials[n.i][2] + "　·　" + districts[n.i].note);
    msg = 9;
    rite = null;
    bell();
    return;
  }
  r.foes = n.reserves.slice(0, r.wave === 0 ? 1 : r.wave === 1 ? 2 : 3);
  for (const [j, a] of r.foes.entries()) {
    a.p.copy(a.home);
    a.hp = a.life;
    a.atk = null;
    a.hit = a.stagger = 0;
    a.alert = true;
    a.cd = 0.65 + j * 0.27;
  }
  r.wave++;
  r.delay = 1.8;
  say("誓约　" + r.wave + " / 3");
  msg = 1.4;
}
function environment(dt) {
  warning -= dt;
  if (region === 0 && P.p.y < -9.5 && !save["0f"] && time >= nextTide) {
    nextTide = time + 2.5;
    if (warning < 0) {
      say("腐潮侵蚀 · 启动白沫塔泄洪轮");
      warning = 8;
    }
    P.hp = max(1, P.hp - 3);
  }
  for (const trap of traps) {
    const d = P.p.distanceTo(trap.g.position);
    trap.g.visible = d < 36 && !save[trap.key];
    if (!trap.g.visible) continue;
    const cycle = (time + trap.offset) % 4.5;
    const live = cycle >= 3.16 && cycle < 3.72;
    trap.m.opacity = live ? 0.95 : 0.14 + 0.46 * min(1, cycle / 3.16);
    trap.plume.scale.y = live ? 3 : 0.04;
    if (d < 2.54 && live && !dodgeWindow() && time > trap.next) {
      trap.next = time + 1.4;
      damage(P, 21);
    }
  }
  if (
    region === 2 &&
    !save["2k"] &&
    P.p.y > 18 &&
    !champion &&
    !rite &&
    time > nextStar
  ) {
    nextStar = time + 7;
    const point = { i: 2, y: P.p.y };
    hazard({ nest: point, skyfall: true }, P.p.x, P.p.z, 2.35, 1.72, 24);
    if (warning < 0) {
      say("星雨将至 · 离开光圈");
      warning = 9;
    }
  }
}
let nextStar = 0,
  nextTide = 0;

let champion = null,
  parry = 0,
  guarding = false,
  stun = 0,
  queued = null,
  hitStop = 0,
  shake = 0,
  sprintTime = 0,
  afterRoll = 0,
  heldHeavy = false,
  backstep = false,
  chain = 0,
  lastCut = -2,
  cursor = 0,
  travel = 0,
  region = -1,
  atlas = 0;
const maxSt = () => 100 + (save.endurance || 0) * 9;
const maxHp = () => 100 + 15 * (save.lv || 0);
const available = () => fires.filter((n) => n === home || save["lit" + n.id]);
const bossCount = () => bosses.filter((o) => save[o.id]).length;
const cost = () =>
  100 + 30 * ((save.lv || 0) + (save.endurance || 0) + (save.might || 0));
const options = ["lv", "endurance", "might"];
const skills = ["体魄　生命 +15", "耐力　精力 +9", "锋刃　伤害 +7%"];
const relics = () => ["0d", "1h", "2h"].filter((id) => save[id]);
const equipped = (i) => save.charm === i + "";
const areaCount = (i) =>
  nodes.filter((n) => n.i === i && n.kind === "switch" && save[n.id]).length;
function goal() {
  if (rite) return "留在碑旁　·　誓约 " + rite.wave + " / 3";
  if (warded) return "印障 · 寻找金色光柱，或完美格挡";
  if (save.win && save.note0 && save.note1 && save.note2)
    return "钟下敲钟　或　在北墙祭坛归还姓名";
  if (save.win) return "前往无声大殿 · 在钟下敲钟";
  if (region < 0)
    return bossCount() === 3
      ? "三印齐备 · 穿过北侧钟门"
      : "寻回三印　" +
          bossCount() +
          "/3　·　" +
          (pad.active ? "View" : "M") +
          " 展开手记";
  const d = districts[region];
  return save[region + "q"]
    ? "此地已安息 · 在余火传送"
    : areaCount(region) < 2
      ? d.mechanism + "　" + areaCount(region) + "/2　·　消灭机关守卫"
      : "挑战 " + d.boss;
}
function showCamp() {
  const stations = available(),
    dest = stations[travel % stations.length];
  const choices = options.map(
    (k, j) => skills[j] + "　" + (save[k] || 0) + "/8",
  );
  choices.push(
    "护符　" + (save.charm == null ? "未装备" : districts[+save.charm].ability),
    "传送　" + dest.name,
    "离开余火",
  );
  const hint =
    cursor < 3
      ? "下次强化需要 " + cost() + " 烬"
      : cursor === 3
        ? "确认切换已获得的护符"
        : cursor === 4
          ? "左右选择已点燃的余火"
          : "";
  $("#book").innerHTML =
    "<h2>余 火　/　" +
    byId(save.camp || "home").name +
    "</h2><p>生命 " +
    maxHp() +
    "　精力 " +
    maxSt() +
    "　持有 " +
    bank +
    " 烬<br>" +
    record() +
    "</p>" +
    choices
      .map(
        (s, i) =>
          '<div class="' + (cursor === i ? "chosen" : "") + '">' + s + "</div>",
      )
      .join("") +
    "<p>" +
    hint +
    "</p><small>" +
    (pad.active
      ? "方向键 选择　" + labels()[0] + " 确定　" + labels()[1] + " 返回"
      : "方向键 选择　E 确定　Esc 返回") +
    "</small>";
}
function closeBook() {
  $("#book").innerHTML = "";
  keys.clear();
  mode = "play";
}
function useCamp(n) {
  save.camp = n.id;
  save["lit" + n.id] = true;
  rest();
  persist();
  keys.clear();
  cursor = 0;
  travel = 0;
  mode = "camp";
  showCamp();
}
function doCamp() {
  if (cursor < 3) {
    const price = cost(),
      k = options[cursor];
    if (bank >= price && (save[k] || 0) < 8) {
      bank -= price;
      save[k] = (save[k] || 0) + 1;
      P.hp = P.life = maxHp();
      st = maxSt();
      tone(520, 0.55);
    } else tone(90);
  } else if (cursor === 3) {
    const ids = relics().map((id) => id[0]);
    save.charm = ids[(ids.indexOf(save.charm) + 1) % ids.length] ?? null;
  } else if (cursor === 4) {
    save.camp = available()[travel].id;
    rest();
    closeBook();
    say(byId(save.camp).name);
    bell();
  } else closeBook();
  persist();
  if (mode === "camp") showCamp();
}
function showMap() {
  const d = districts[atlas],
    all = nodes.filter((n) => n.i === atlas);
  const left = min(...all.map((n) => n.x)),
    top = min(...all.map((n) => n.z));
  const at = (n) => [
    36 + (n.x - left) * 2.63 + (["0s", "2t"].includes(n.id) ? 22 : 0),
    28 +
      (n.z - top) * (atlas === 2 ? 1.78 : 2.18) +
      (["0s", "2t"].includes(n.id) ? 16 : 0),
  ];
  const kinds = {
    switch: "轮",
    boss: "印",
    fire: "火",
    lever: "闸",
    ladder: "梯",
    relic: "坠",
    cache: "烬",
    lore: "碑",
  };
  let svg = '<svg viewBox="0 0 410 344" height="100%">';
  for (const { a, b, gateKey } of links)
    if (a.i === atlas && b.i === atlas) {
      const [x, y] = at(a),
        [u, v] = at(b);
      svg +=
        '<path d="M' +
        x +
        " " +
        y +
        "L" +
        u +
        " " +
        v +
        '" stroke="' +
        (gateKey && closed({ key: gateKey }) ? "#a34d33" : "#8f8264") +
        '" stroke-width="3"/>';
    }
  for (const n of all) {
    let [x, y] = at(n);

    const found = save["seen" + n.id];
    svg +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      (n.kind ? 12 : 6) +
      '" stroke="' +
      (save[n.id] || save["lit" + n.id] ? "#9adfbc" : "#c2a36e") +
      '" fill="' +
      (found ? "#885023" : "#141517") +
      '"/><text x="' +
      x +
      '" y="' +
      (y + 4) +
      '" fill="#fff0ca" text-anchor="middle" font-size="12">' +
      (kinds[n.kind] || "") +
      "</text>";
  }
  if (region === atlas) {
    const [x, y] = at(P.p);
    svg +=
      '<path transform="translate(' +
      x +
      "," +
      y +
      ") rotate(" +
      (-yaw * 180) / PI +
      ')" d="M0 -10L7 7 0 4 -7 7Z" fill="#fff" stroke="#191613"/>';
  }
  const directions = [
    "守夜庭向东下坡，沿沉骨径直走。",
    "西行过忏悔桥，往南走下城墙。",
    "由西廊上钟门，东行过测星门廊。",
  ];
  $("#book").innerHTML =
    "<h2>巡礼手记　·　" +
    d.title +
    "　" +
    (atlas + 1) +
    '/3</h2><div class="atlas">' +
    svg +
    "</svg><div>" +
    directions[atlas] +
    "<p>" +
    d.mechanism +
    "　" +
    areaCount(atlas) +
    "/2<br>" +
    d.boss +
    "　" +
    (save[atlas + "q"] ? "已逝" : "存活") +
    "</p>轮 · 机关　火 · 余火<br>闸 · 捷径　印 · 首领<br>坠 · 护符　烬 · 遗物<br>碑 · 残篇　红线 · 未通<p>" +
    (save["note" + atlas] ? d.note : "找齐三枚钟印，回钟门向北。") +
    "</p></div></div><small>← → 换页　" +
    (pad.active ? labels()[1] : "M / Esc") +
    " 返回　·　灰白箭头为当前位置</small>";
}
// One distinct mechanism per district. The first seal is the introduction,
// the second one opens the mechanism regardless of exploration order.
const puzzles = [
  {
    title: "分流井",
    start: [8, 0, 0],
    target: [4, 4, 0],
    goal: "将八份水平分给左池和中池。每次倾倒至源池空或目标池满。",
    labels: ["左 → 中", "左 → 右", "中 → 左", "中 → 右", "右 → 左", "右 → 中"],
    act(v, j) {
      const [a, b] = [
          [0, 1],
          [0, 2],
          [1, 0],
          [1, 2],
          [2, 0],
          [2, 1],
        ][j],
        vol = min(v[a], [8, 5, 3][b] - v[b]);
      v[a] -= vol;
      v[b] += vol;
    },
    symbol: (n, j) => n + " / " + [8, 5, 3][j],
  },
  {
    title: "五座铸炉",
    start: [1, 0, 1, 0, 1],
    target: [0, 0, 0, 0, 0],
    goal: "熄灭全部炉火。扳动一个风箱会同时翻转它和左右相邻的炉火。",
    labels: ["壹", "贰", "叁", "肆", "伍"],
    act(v, j) {
      for (let i = 0; i < 5; i++) if (abs(i - j) <= 1) v[i] = 1 - v[i];
    },
    symbol: (n) => (n ? "燃" : "熄"),
  },
  {
    title: "子夜天球",
    start: [3, 1, 2],
    target: [0, 0, 0],
    goal: "让三颗星全部朝北。拨动一颗星，它顺转一格，右边一颗也顺转一格。末星带动首星。",
    labels: ["晨星", "昏星", "极星"],
    act(v, j) {
      v[j] = (v[j] + 1) % 4;
      v[(j + 1) % 3] = (v[(j + 1) % 3] + 1) % 4;
    },
    symbol: (n) => "↑→↓←"[n],
  },
];
let puzzle = null;
function finishWheel(n) {
  save[n.id] = true;
  bank += 90;
  persist();
  say(districts[n.i].title + "　" + areaCount(n.i) + "/2");
}
function wheel(n) {
  if (!areaCount(n.i)) {
    finishWheel(n);
    return;
  }
  mode = "wheel";
  keys.clear();
  puzzle = { n, v: puzzles[n.i].start.slice(), index: 0 };
  renderWheel();
}
function renderWheel() {
  const { n, v, index } = puzzle,
    p = puzzles[n.i];
  const choices = [...p.labels, "复位", "献出 180 烬开启"];
  $("#book").innerHTML =
    "<h2>" +
    p.title +
    "</h2><p>" +
    p.goal +
    '</p><div class="glyphs">' +
    v
      .map(
        (value, j) =>
          '<div class="' +
          (value === p.target[j] ? "solved" : "") +
          '">' +
          p.symbol(value, j) +
          "</div>",
      )
      .join("") +
    '</div><div class="knobs">' +
    choices
      .map(
        (s, j) =>
          '<div class="' + (index === j ? "chosen" : "") + '">' + s + "</div>",
      )
      .join("") +
    "</div><p>持有 " +
    bank +
    " 烬</p><small>" +
    (pad.active
      ? "方向键切换　" + labels()[0] + " 确认　" + labels()[1] + " 离开"
      : "← → 切换　E 确认　Esc 离开") +
    "</small>";
}
function wheelInput(k) {
  const { n, v, index } = puzzle,
    p = puzzles[n.i],
    count = p.labels.length;
  if (k === "Escape" || k === "KeyM") {
    closeBook();
    return;
  }
  if (k === "KeyE" || k === "Enter") {
    if (index < count) p.act(v, index);
    else if (index === count) puzzle.v = p.start.slice();
    else if (bank >= 180) {
      bank -= 180;
      closeBook();
      finishWheel(n);
      bell();
      return;
    } else {
      tone(75, 0.16);
      return;
    }
    tone(180 + index * 38, 0.28);
    if (v.every((val, j) => val === p.target[j])) {
      closeBook();
      finishWheel(n);
      bell();
      return;
    }
  } else {
    const step = ["ArrowLeft", "KeyA", "ArrowUp", "KeyW"].includes(k) ? -1 : 1;
    puzzle.index = (index + step + count + 2) % (count + 2);
  }
  renderWheel();
}

function bookInput(k) {
  if (mode === "wheel") {
    wheelInput(k);
    return true;
  }
  if (mode !== "map" && mode !== "camp") return false;
  let d =
    k === "ArrowRight" || k === "KeyD"
      ? 1
      : k === "ArrowLeft" || k === "KeyA"
        ? -1
        : 0;
  if (k === "Escape" || k === "KeyM") {
    closeBook();
    return true;
  }
  if (mode === "map") {
    atlas = (atlas + d + 3) % 3;
    showMap();
    return true;
  }
  cursor =
    (cursor +
      (k === "ArrowUp" || k === "KeyW"
        ? 5
        : k === "ArrowDown" || k === "KeyS"
          ? 1
          : 0)) %
    6;
  const len = available().length;
  travel = (travel + d + len) % len;
  if (k === "KeyE" || k === "Enter") doCamp();
  else showCamp();
  return true;
}
function districtAction() {
  const camp = fires.find((n) => P.p.distanceTo(n.pos) < 3.6);
  if (camp) return ["余火 · 休息 / 成长 / 传送", () => useCamp(camp)];
  const n = markers.find((n) => P.p.distanceTo(n.pos) < 3.15);
  if (n) {
    const { id, i, kind } = n,
      D = districts[i];
    if (kind === "switch" && !save[id]) {
      if (defenders(n))
        return ["击败守卫后启动" + D.mechanism, () => say("附近仍有守卫")];
      return ["启动" + D.mechanism, () => wheel(n)];
    }
    if (kind === "cache" && !save[id])
      return [
        "取走遗烬",
        () => {
          save[id] = true;
          bank += 155;
          say("遗烬 +155");
        },
      ];
    if (kind === "relic" && !save[id])
      return [
        "拾取护符并装备",
        () => {
          save[id] = true;
          save.charm = id[0];
          say(D.ability);
        },
      ];
    if (kind === "lore" && !rite)
      return [
        save["note" + i] ? "阅读残篇" : "接受誓约 · 坚守三波",
        () => startRite(n),
      ];
    if (kind === "lever" || kind === "ladder") {
      if (i === 2 && (kind === "ladder" || id === "2f")) {
        if (kind === "ladder" && !save["2zenith"])
          return ["梯子悬在上方", () => say("从书库上方放下梯子")];
        return [
          "放下绳梯 · 上下书库",
          () => {
            save["2zenith"] = true;
            P.p.copy(rooms[kind === "ladder" ? "2f" : "2t"].pos);
            lock = null;
          },
        ];
      }
      const key = i + (id === "0g" || id === "1f" ? D.gate : D.returnGate);
      if (!save[key])
        return [
          "开启近路",
          () => {
            save[key] = true;
            say("铁闸升起");
          },
        ];
    }
  }
  for (const [id, k] of [
    ["0r", "coast"],
    ["1i", "forge"],
  ]) {
    if (!save[k] && P.p.distanceTo(rooms[id].pos) < 5.5 && save[id])
      return [
        "打开通往邻区的城门",
        () => {
          save[k] = true;
          say("旧道已通");
        },
      ];
  }
  const b = barriers.find(
    (b) =>
      closed(b) && hypot(P.p.x - b.x, P.p.z - b.z) < 4 && abs(P.p.y - b.y) < 3,
  );
  if (b)
    return [
      b.key === "final"
        ? "钟门 · 钟印 " + bossCount() + "/3"
        : b.key.endsWith("boss")
          ? "需要启动两处机关"
          : "从另一侧开启",
      () => {
        say("打开巡礼手记查看路线");
      },
    ];
}

function rest() {
  rite = null;
  sprintTime = afterRoll = chain = 0;
  lastCut = -2;
  heldHeavy = backstep = false;
  P.backstep = false;
  champion = null;
  guarding = false;
  parry = stun = shake = hitStop = 0;
  queued = null;
  resetWard();
  for (let a of [P, ...enemies]) {
    a.hp = a.reserve
      ? 0
      : (a.lord && save.win) || (a.elite && save[a.nest.id])
        ? 0
        : a.life;
    a.p.copy(a.home);
    a.cd = a.hit = a.yaw = 0;
    a.atk = null;
    a.root.visible = a.hp > 0 && (!a.nest || dist(P, a) < 32);
    a.special = 3;
    a.phase = 0;
    a.guarding = false;
    a.combo = 0;
    a.stagger = 0;
    a.root.rotation.y = 0;
    a.turn = 0;
    a.animate?.(1, false, null, 0, 0, time);
    a.alert = false;
  }
  if (save.camp && save.camp !== "home") P.p.copy(byId(save.camp).pos);
  fight = false;
  P.life = P.hp = maxHp();
  yaw = 0;
  pitch = 0.14;
  flasks = save.ring ? 6 : 4;
  st = maxSt();
  roll = heal = dead = 0;
  lock = null;
}
function action() {
  if (save.drop && near(...save.drop))
    return [
      "取回 " + save.lost + " 烬",
      () => {
        bank += save.lost;
        save.drop = null;
      },
    ];
  const interaction = districtAction();
  if (interaction) return interaction;
  if (!save.open && near(0, 0, 0, 3))
    return [
      P.p.z < 0 ? "拉起铁闸" : "铁闸从另一侧锁住",
      () => {
        if (P.p.z < 0) {
          save.open = true;
          say("归途已通");
        }
      },
    ];
  if (near(-22, -5, -5) || near(-22, 6, -9))
    return [
      "攀越竖井",
      () => {
        P.p.y < 0 ? P.p.set(-22, 6, -9) : P.p.set(-22, -5, -5);
        yaw = P.p.y < 0 ? PI / 2 : 0;
        lock = null;
      },
    ];
  if (!save.ring && near(22, -5, -5))
    return [
      "拾取殉者杯",
      () => {
        save.ring = true;
        flasks += 2;
        say("殉者杯 · 药瓶上限 +2");
      },
    ];
  if (!save.seal && near(-26, 6, -17))
    return [
      "拾取刻文磨石",
      () => {
        save.seal = true;
        say("刻文磨石 · 攻击 +25%");
      },
    ];

  if (save.win && save.note0 && save.note1 && save.note2 && near(0, 6, -47, 3))
    return [
      "将三个名字刻入祭坛 · 终止守夜",
      () => {
        save.release = true;
        persist();
        mode = "end";
        document.exitPointerLock();
        ending();
        bell();
      },
    ];
  if (save.win && near(0, 6, -40, 5))
    return [
      "敲响缄钟",
      () => {
        save.release = false;
        mode = "end";
        document.exitPointerLock();
        ending();
        bell();
      },
    ];
}
function ahead(a) {
  return new V(-sin(a), 0, -cos(a));
}
function input() {
  let v = new V(
    +keys.has("KeyD") - keys.has("KeyA"),
    0,
    +keys.has("KeyS") - keys.has("KeyW"),
  );
  if (v.lengthSq()) v.normalize();
  else v.set(pad.x, 0, pad.y);
  return v.applyAxisAngle(new V(0, 1, 0), yaw);
}
const angle = (v) => Math.atan2(-v.x, -v.z);
function move(a, v, d) {
  let p = a.p;
  for (let k of ["x", "z"]) {
    let old = p[k];
    p[k] += v[k] * d;
    let g = ground(p.x, p.z, p.y);
    if (
      !g ||
      blocked(p) ||
      (a.elite && (abs(p.x - a.nest.x) > 12 || abs(p.z - a.nest.z) > 12)) ||
      (a === P &&
        champion &&
        (abs(p.x - champion.nest.x) > 12.93 ||
          abs(p.z - champion.nest.z) > 12.93)) ||
      solids.some(
        ([x, z, lo, hi, r]) =>
          p.y + 1 > lo && p.y < hi && hypot(p.x - x, p.z - z) < r + 0.22,
      ) ||
      (!save.open && abs(p.x) < 3 && abs(p.z) < 0.36 && p.y > -1) ||
      (fight && p.z > -26 && old <= -26 && k == "z") ||
      (!a.lord && a !== P && abs(p.x) < 14 && p.z < -25 && p.z > -53) ||
      (a.lord && p.z > -26.5)
    )
      p[k] = old;
    else p.y = g.h(p.x, p.z);
  }
}
function reachable(a, b) {
  let n = Math.ceil(dist(a, b) * 2);
  for (let i = 1; i < n; i++) {
    let v = a.p.clone().lerp(b.p, i / n);
    if (
      blocked(v) ||
      !ground(v.x, v.z, v.y, 0.05) ||
      (!save.open && abs(v.x) < 3 && abs(v.z) < 0.4 && v.y > -1)
    )
      return false;
  }
  return true;
}
function closest(range) {
  return enemies
    .filter((a) => a.hp > 0 && dist(P, a) < range && reachable(P, a))
    .sort((a, b) => dist(P, a) - dist(P, b))[0];
}
function attack(heavy) {
  const variant = heavy
    ? "heavy"
    : afterRoll > 0
      ? "reprise"
      : sprintTime > 0.23
        ? "rush"
        : "light";
  let cost = heavy ? 39 : variant === "light" ? 21 : 26;
  if (dead || stun) return;
  if (roll || heal || P.cd > 0) {
    buffer(heavy ? "heavy" : "light");
    return;
  }
  if (st < cost) return;
  guarding = false;
  chain = variant === "light" && time - lastCut < 0.84 ? (chain + 1) % 3 : 0;
  lastCut = variant === "light" ? time : -2;
  afterRoll = sprintTime = 0;
  let t = lock || closest(2.85),
    v = input();
  if (t) P.yaw = angle(t.p.clone().sub(P.p));
  else P.yaw = v.length() ? angle(v) : yaw;
  P.atk = {
    t: 0,
    wind: heavy
      ? 0.48
      : variant === "rush"
        ? 0.265
        : variant === "reprise"
          ? 0.155
          : 0.19,
    variant,
    charge: 0,
    released: false,
    chain,
    total: heavy
      ? 0.94
      : variant === "rush"
        ? 0.64
        : variant === "reprise"
          ? 0.535
          : 0.47,
    heavy,
  };
  P.cd = P.atk.total;
  st -= cost;
  tone(140, 0.22, 0.045, 40);
}
const pad = {
  id: null,
  x: 0,
  y: 0,
  sprint: false,
  buttons: [],
  active: false,
  ps: false,
  device: null,
};
function labels() {
  return pad.ps
    ? ["×", "○", "□", "△", "L1", "R1", "R2", "OPTIONS"]
    : ["A", "B", "X", "Y", "LB", "RB", "RT", "Menu"];
}
function device(active) {
  if (pad.active === active) return;
  pad.active = active;
  if (mode === "title" || mode === "pause") menu();
  if (mode === "end") ending();
}
function ending() {
  panel(
    save.release ? "长 夜 已 尽" : "钟 声 复 归",
    (save.release
      ? "石碑上浮现出消失的名字。再也没有人需要守夜。"
      : "钟声带走最后一个名字。你接过了守夜人的位置。") +
      "<br>" +
      record() +
      "<br>关卡完成　·　按 " +
      (pad.active ? labels()[3] : "N") +
      " 开始新轮回",
  );
}
function pause() {
  if (mode !== "play") return;
  mode = "pause";
  heldHeavy = false;
  keys.clear();
  menu();
  if (document.pointerLockElement) document.exitPointerLock();
}
function enter() {
  if (typeof AudioContext !== "undefined") {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  }
  if (mode === "title") {
    bell();
    rest();
    say(save.camp ? byId(save.camp).name : "集齐三印　·　先向东寻盐灯渡口");
  }
  mode = "play";
  $("main").innerText = "";
}
function stick(x = 0, y = 0) {
  const n = hypot(x, y);
  if (n <= 0.17) return [0, 0];
  const s = min(1, (n - 0.17) / 0.8) / n;
  return [x * s, y * s];
}
function pollPad(dt, pads) {
  const devices = Array.from(pads).filter(
    (p) => p && p.connected !== false && p.mapping === "standard",
  );
  const p = devices.find((d) => d.index === pad.id) || devices[0];
  if (!p && pad.id === null) return;
  if (!p || p.index !== pad.id) {
    const lost = pad.active;
    if (lost) {
      pause();
      device(false);
    }
    pad.x = pad.y = 0;
    pad.sprint = false;
    pad.block = false;
    pad.heavy = false;
    pad.buttons = [];
    pad.id = p?.index ?? null;
    pad.device = p;
    if (!p) return;
    pad.ps = /dualsense|dualshock|playstation|054c|wireless controller/i.test(
      p.id,
    );
    device(true);
    if (lost) pad.buttons = p.buttons.map((b) => b.pressed || b.value > 0.25);
  }
  const held = p.buttons.map(
    (b, i) => b.pressed || b.value > (pad.buttons[i] ? 0.25 : 0.55),
  );
  const tap = held.map((v, i) => v && !pad.buttons[i]);
  pad.buttons = held;
  const [x, y] = stick(p.axes[0], p.axes[1]),
    [rx, ry] = stick(p.axes[2], p.axes[3]);
  if (x || y || rx || ry || tap.some(Boolean)) device(true);
  pad.x = x;
  pad.y = y;
  pad.sprint = held[4] || held[10];
  pad.block = held[6];
  pad.heavy = held[7];
  if (mode === "end") {
    if (tap[3]) command("KeyN");
    return;
  }
  if (mode === "camp" || mode === "map" || mode === "wheel") {
    const k = [0, 1, 8, 12, 13, 14, 15].findIndex((i) => tap[i]);
    if (k >= 0)
      bookInput(
        [
          "KeyE",
          "Escape",
          "KeyM",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ][k],
      );
    return;
  }
  if (tap[8] && mode === "play") {
    command("KeyM");
    return;
  }
  if (mode !== "play") {
    if (tap[0] || tap[9]) enter();
    return;
  }
  if (tap[9]) {
    pause();
    return;
  }
  if (!lock) {
    yaw -= rx * (1.6 + 1.45 * abs(rx)) * dt;
    pitch = T.MathUtils.clamp(pitch + ry * 1.85 * dt, -0.1, 1);
  }
  if (dead) return;
  if (tap[14] || tap[15]) switchLock(tap[14] ? -1 : 1);
  if (tap[11]) command("KeyQ");
  if (tap[1]) command("Space");
  else if (tap[2]) command("KeyR");
  else if (tap[0]) command("KeyE");
  else if (tap[7] || tap[5]) attack(tap[7]);
}
function rumble(strong, duration) {
  if (!pad.active) return;
  const motor = pad.device?.vibrationActuator;
  try {
    motor
      ?.playEffect?.("dual-rumble", {
        duration,
        strongMagnitude: strong,
        weakMagnitude: 0.36,
      })
      ?.catch(() => {});
  } catch {}
}
oncontextmenu = (e) => e.preventDefault();
onmousedown = (e) => {
  if (!ready || mode === "end") return;
  device(false);
  if (mode === "camp" || mode === "map" || mode === "wheel") {
    bookInput(e.button === 0 ? "KeyE" : "Escape");
    return;
  }
  if (mode !== "play") {
    enter();
    renderer.domElement.requestPointerLock();
    return;
  }
  if (!document.pointerLockElement) {
    renderer.domElement.requestPointerLock();
    return;
  }
  if (e.button === 2) heldHeavy = true;
  if (e.button === 0 || e.button === 2) attack(e.button === 2);
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && !pad.active) {
    bookInput("Escape");
    pause();
  }
};
onmouseup = (e) => {
  if (e.button === 2) heldHeavy = false;
};
onblur = pause;
onmousemove = (e) => {
  if (
    mode === "play" &&
    !lock &&
    document.pointerLockElement &&
    (e.movementX || e.movementY)
  ) {
    device(false);
    yaw -= e.movementX * 0.003;
    pitch = T.MathUtils.clamp(pitch + e.movementY * 0.002, -0.1, 1);
  }
};
function switchLock(dir) {
  if (!lock) return;
  const targets = enemies
    .filter((a) => a.hp && dist(P, a) < 15 && reachable(P, a))
    .sort((a, b) => angle(a.p.clone().sub(P.p)) - angle(b.p.clone().sub(P.p)));
  if (targets.length)
    lock =
      targets[(targets.indexOf(lock) + dir + targets.length) % targets.length];
}
onwheel = (e) => {
  if (mode === "play") switchLock(Math.sign(e.deltaY));
};
onkeyup = (e) => keys.delete(e.code);
onkeydown = (e) => {
  if (e.repeat || !ready) return;
  device(false);
  if (bookInput(e.code)) return;
  if (e.code === "Escape") {
    pause();
    return;
  }
  if (mode === "play") keys.add(e.code);
  command(e.code);
};
function command(k) {
  if (mode == "end" && k == "KeyN") {
    localStorage.removeItem("abbeyPilgrimage");
    location.reload();
  }
  if (mode != "play" || dead) return;

  if (k === "KeyM") {
    atlas = max(region, 0);
    keys.clear();
    mode = "map";
    showMap();
    return;
  }
  if (k == "KeyQ") {
    lock = lock ? null : closest(15);
    if (lock) pitch = 0.24;
  }
  if (k == "KeyE" && !roll && !heal && !P.atk) {
    let a = action();
    if (a) {
      a[1]();
      persist();
      bell();
    }
  }
  if (stun) return;
  if (k === "Space" && (roll || P.cd > 0)) buffer(k);
  if (k == "Space" && !heal && !roll && P.cd <= 0 && st >= 26) {
    dir = input().normalize();
    backstep = dir.lengthSq() === 0;
    P.backstep = backstep;
    if (backstep) dir = ahead(P.yaw).negate();
    sprintTime = 0;
    roll = 0.54;
    st -= 26;
    if (!backstep) P.yaw = angle(dir);
    tone(84, 0.2);
  }
  if (k == "KeyR" && !heal && !roll && !P.atk && flasks && P.hp < P.life) {
    heal = 0.92;
    flasks--;
    tone(330, 0.75, 0.06, 700);
  }
}
const wave = mesh(
  scene,
  new T.TorusGeometry(1, 0.025, 6, 80),
  fire,
  0,
  6.17,
  0,
);
wave.rotation.x = PI / 2;
wave.visible = false;
wave.castShadow = false;
let pulse = 0,
  nextPulse = 0;
function resonance(dt) {
  if (!fight || B.hp >= B.life * 0.68 || dead) {
    wave.visible = false;
    pulse = nextPulse = 0;
    return;
  }
  nextPulse -= dt;
  if (nextPulse <= 0) {
    pulse = 2.35;
    nextPulse = 7;
    wave.position.set(B.p.x, 6.18, B.p.z);
    wave.visible = true;
    B.atk = null;
    B.cd = 1.3;
    bell();
    say("丧钟回响　·　翻滚越过金环");
  }
  if (pulse > 0) {
    pulse -= dt;
    const radius = max(0.7, (1.55 - pulse) * 10);
    wave.scale.setScalar(radius);
    if (
      abs(wave.position.distanceTo(P.p) - radius) < 0.39 &&
      pulse < 1.55 &&
      wave.visible &&
      !dodgeWindow()
    ) {
      damage(P, 25);
      wave.visible = false;
    }
    if (pulse <= 0) wave.visible = false;
  }
}
const stain = orb(scene, red, 0, 0, 0, 0.25);
const dust = new T.BufferGeometry(),
  pts = [];
for (let i = 0; i < 2900; i++)
  pts.push(rnd() * 66 - 33, rnd() * 29 - 6, rnd() * 86 - 52);
dust.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
const mote = document.createElement("canvas");
mote.width = mote.height = 32;
const brush = mote.getContext("2d"),
  fade = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
fade.addColorStop(0, "#fff");
fade.addColorStop(0.38, "#ffffff88");
fade.addColorStop(1, "#ffffff00");
brush.fillStyle = fade;
brush.fillRect(0, 0, 32, 32);
const fleckMap = new T.CanvasTexture(mote);
const ash = new T.Points(
  dust,
  new T.PointsMaterial({
    map: fleckMap,
    transparent: true,
    opacity: 0.67,
    depthWrite: false,
    size: 0.052,
    color: 0xffdec2,
  }),
);
scene.add(ash);
// A single short buffer accepts deliberate late inputs without auto-chaining.
function buffer(key) {
  if (heal || roll > 0.17 || P.cd > 0.19) return;
  queued = { key, until: time + 0.2 };
}
function dodgeWindow() {
  return backstep ? roll > 0.305 && roll < 0.476 : roll > 0.148 && roll < 0.502;
}
// A small shared particle pool avoids allocating render resources per hit.
const flecks = Array.from({ length: 42 }, () => ({
  p: new V(),
  v: new V(),
  ttl: 0,
}));
const scatter = new T.BufferGeometry();
const offsets = new T.BufferAttribute(new Float32Array(flecks.length * 3), 3);
scatter.setAttribute("position", offsets);
const sparks = new T.Points(
  scatter,
  new T.PointsMaterial({
    color: 0xffbd52,
    map: fleckMap,
    depthWrite: false,
    size: 0.095,
    transparent: true,
    blending: T.AdditiveBlending,
  }),
);
sparks.frustumCulled = false;
scene.add(sparks);
let nextFleck = 0,
  footbeat = 0,
  ambientBeat = 0;
function impact(a, n) {
  const normal = a === P ? ahead(P.yaw) : P.p.clone().sub(a.p).normalize();
  for (let i = 0; i < n; i++) {
    const f = flecks[nextFleck++ % flecks.length];
    f.p.copy(a.p).addScaledVector(normal, 0.43);
    f.p.y += 1.11;
    f.v.set(
      Math.random() * 5 - 2.5,
      Math.random() * 5 - 1,
      Math.random() * 5 - 2.5,
    );
    f.ttl = 0.12 + Math.random() * 0.27;
  }
}
function feedback(dt) {
  let live = false;
  flecks.forEach((f, i) => {
    if (f.ttl > 0) {
      f.ttl -= dt;
      f.v.y -= 14 * dt;
      f.p.addScaledVector(f.v, dt);
      offsets.setXYZ(i, ...f.p.toArray());
      live = true;
    } else offsets.setXYZ(i, 0, -300, 0);
  });
  sparks.visible = live;
  offsets.needsUpdate = true;
  footbeat += hypot(P.strafe || 0, P.forward || 0) * dt;
  if (footbeat > 1.27 && !dead) {
    footbeat = 0;
    tone(128, 0.095, 0.026, 42);
    tone(410, 0.058, 0.011, 200);
  }
  if (time > ambientBeat) {
    const base = [55, 46.25, 73.42, 61.74][region + 1];
    ambientBeat = time + (champion || fight ? 1.15 : 4.4);
    tone(base, 6, 0.022, base * 0.99);
    tone(base * 1.5, 5, 0.012, base * 1.49);
    if (champion || fight) tone(78, 0.52, 0.12, 27);
  }
}

function strike(a, amount) {
  if (dead || dodgeWindow()) return;
  if (guarding && ahead(P.yaw).dot(a.p.clone().sub(P.p).normalize()) > 0.12) {
    impact(P, 20);
    tone(940, 0.25, 0.095, 280);
    shake = 0.075;
    if (parry > 0) {
      a.stagger = a.elite || a.lord ? 0.79 : 1.28;
      wardBreak(a);
      a.cd = a.stagger;
      a.atk = null;
      a.combo = 0;
      if (equipped(2)) st = min(maxSt(), st + 25);
      hitStop = 0.072;
      say("完美格挡");
      msg = 0.64;
      rumble(0.38, 90);
      return;
    }
    const loss = amount * (equipped(1) ? 0.6 : 1.2);
    if (st >= loss) {
      st -= loss;
      rumble(0.22, 80);
      return;
    }
    st = 0;
    stun = 0.75;
    guarding = false;
    say("架势崩溃");
    msg = 0.8;
  }
  damage(P, amount);
}
function combatInput(dt) {
  stun = max(0, stun - dt);
  parry = max(0, parry - dt);
  const defend =
    (keys.has("KeyF") || pad.block) &&
    !roll &&
    !heal &&
    !P.atk &&
    !stun &&
    st > 0;
  if (defend && !guarding) parry = 0.156;
  guarding = !!defend;
  P.guarding = guarding;
  if (queued && time > queued.until) queued = null;
  if (queued && !stun && !roll && !heal && P.cd <= 0) {
    const k = queued.key;
    queued = null;
    if (k === "Space") command(k);
    else attack(k === "heavy");
  }
}
const signs = [];
function hazard(a, x, z, r, delay, damageValue) {
  const m = glow(districts[a.nest.i].color);
  const g = group(scene, x, a.nest.y + 0.09, z);
  mesh(g, new T.TorusGeometry(r, 0.058, 6, 52), m, 0, 0, 0).rotation.x = PI / 2;
  const fill = mesh(
    g,
    new T.CircleGeometry(r, 44),
    new T.MeshBasicMaterial({
      color: m.color,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
    0,
    0,
    0,
  );
  fill.rotation.x = -PI / 2;
  signs.push({ g, m, a, r, delay, t: 0, damageValue, fill });
}
function updateSigns(dt) {
  for (let j = signs.length - 1; j >= 0; j--) {
    const h = signs[j];
    h.t += dt;
    const f = min(1, h.t / h.delay);
    h.fill.scale.setScalar(f);
    h.fill.material.opacity = 0.08 + f * 0.38;
    if (f === 1 && !h.hit && (h.a.skyfall || champion === h.a) && !dead) {
      h.hit = true;
      tone(95, 0.55, 0.19, 21);
      if (!dodgeWindow() && P.p.distanceTo(h.g.position) < h.r)
        damage(P, h.damageValue);
    }
    if (h.hit) h.g.position.y += dt * 3;
    if (h.t > h.delay + 0.22 || (!h.a.skyfall && champion !== h.a) || dead) {
      scene.remove(h.g);
      h.g.children.forEach((c) => c.geometry.dispose());
      h.fill.material.dispose();
      h.m.dispose();
      signs.splice(j, 1);
    }
  }
}
// At each break in the boss's poise a rune appears away from the player.
// Entering the rune or landing a timed counter shatters the ward.
const ward = group(scene);
const wardLight = glow(0xffd576);
for (const size of [1.68, 1.93])
  mesh(
    ward,
    new T.TorusGeometry(size, 0.067, 6, 48),
    wardLight,
    0,
    0.12,
    0,
  ).rotation.x = PI / 2;
for (let j = 0; j < 6; j++)
  box(ward, wardLight, 0, 0.1, 0, 0.036, 0.035, 3.3).rotation.y = (j * PI) / 6;
const wardBeam = cyl(
  ward,
  new T.MeshBasicMaterial({
    color: 0xffd889,
    transparent: true,
    opacity: 0.31,
    depthWrite: false,
  }),
  0,
  2,
  0,
  0.17,
  4,
  0.03,
);
ward.visible = false;
let warded = null;
function resetWard() {
  warded = null;
  ward.visible = false;
}
function wardBreak(a) {
  if (warded !== a) return;
  warded = null;
  ward.visible = false;
  a.stagger = 1.55;
  a.atk = null;
  st = maxSt();
  impact(a, 28);
  bell();
  say("印障破碎　·　反击");
  msg = 1.1;
}
function bossPhase(a) {
  const stage = a.hp <= a.life * 0.32 ? 2 : a.hp <= a.life * 0.68 ? 1 : 0;
  if (stage <= a.phase || a.hp <= 0) return;
  a.phase = stage;
  const center = a.home;
  ward.position.set(
    center.x + (P.p.x > center.x ? -7 : 7),
    center.y,
    center.z + (P.p.z > center.z ? -6 : 6),
  );
  warded = a;
  ward.visible = true;
  a.atk = null;
  a.stagger = 0;
  a.cd = 0.88;
  say("印障 · 踏入金阵或完美格挡");
  bell();
  if (a.type === "fiend") {
    a.p.set(center.x, center.y, center.z + (P.p.z > center.z ? -8 : 8));
    a.special = 0.2;
  } else if (a.elite) {
    a.special = 0.12;
  } else {
    nextPulse = 0;
  }
}
function advanceWard(a, dt) {
  if (warded !== a) return;
  ward.rotation.y += dt * 1.5;
  wardBeam.scale.y = 1.4 + 0.35 * sin(time * 5);
  if (P.p.distanceTo(ward.position) < 1.99) wardBreak(a);
}

function bossArt(a, dt) {
  const n = a.nest,
    i = n.i,
    rage = a.hp < a.life * 0.5;
  if (
    !champion &&
    abs(P.p.x - n.x) < 12.6 &&
    abs(P.p.z - n.z) < 12.6 &&
    abs(P.p.y - n.y) < 0.5
  ) {
    champion = a;
    bell();
    say(districts[i].boss);
    a.special = 3.5;
  }
  if (champion !== a) return;
  a.special -= dt;
  if (a.special > 0 || a.atk || a.stagger > 0) return;
  a.special = rage ? 5.8 : 8.5;
  a.cd = 1.32;
  if (i === 0) {
    // The skeletal choir leaves two gaps in the tide.
    const axis = rnd() < 0.5;
    for (let k = -2; k <= 2; k++)
      if (k !== 1 || rage)
        for (let j = -2; j <= 2; j++) {
          if ((k + j + (rage ? 1 : 0)) % 2) continue;
          hazard(
            a,
            n.x + 5 * (axis ? k : j),
            n.z + 5 * (axis ? j : k),
            3.24,
            1.42 + 0.12 * k,
            29,
          );
        }
  } else if (i === 1) {
    hazard(a, a.p.x, a.p.z, 6.35, 1.24, 47);
    if (rage) hazard(a, P.p.x, P.p.z, 3.8, 2.05, 32);
  } else {
    for (let k = 0; k < (rage ? 7 : 4); k++) {
      const theta = (k * PI) / 3;
      hazard(
        a,
        P.p.x + sin(theta) * (k ? 4 : 0),
        P.p.z + cos(theta) * (k ? 4 : 0),
        2.85,
        1 + k * 0.19,
        25,
      );
    }
  }
  tone(78, 1.2, 0.1, 360);
}
function pulseWorld() {
  const x = P.p.x,
    z = P.p.z;
  region =
    z < -66
      ? 2
      : x > 43
        ? 0
        : x < -41
          ? 1
          : z < -60 || (x > 26 && z < -10)
            ? 2
            : -1;
  const D = districts[region];
  scene.fog.color.lerp(new T.Color(D?.fog ?? 0x727f87), 0.09);
  horizon.position.copy(P.p);
  horizon.material.uniforms.strength.value = D?.sky ?? 0.88;
  districtLight.intensity = D ? 42 : 0;
  districtLight.position.copy(P.p).add(new V(-3, 4, 2));
  if (D) districtLight.color.setHex(D.color);
  scene.fog.density = D ? 0.027 : 0.031;
  scene.backgroundIntensity = D?.sky ?? 0.88;
  ash.position.set(x + sin(time * 0.5), P.p.y - (time % 3), z);
  sun.position.set(x - 28, P.p.y + 42, z - 32);
  sun.target.position.copy(P.p);
  sun.target.updateMatrixWorld();
  for (const { group, minX, maxX, minZ, maxZ } of landscapes)
    group.visible =
      x > minX - 60 && x < maxX + 60 && z > minZ - 60 && z < maxZ + 60;
  for (const b of barriers) b.door.visible = closed(b);
  for (const n of nodes) {
    const d = n.pos.distanceTo(P.p);
    if (d < 8 && !save["seen" + n.id]) {
      save["seen" + n.id] = true;
      persist();
    }
    if (!n.marker) continue;
    n.marker.visible = d < 65 && !save[n.id];
    n.token.rotation.y = time * 1.5;
    n.token.position.y = 1.45 + 0.14 * sin(time * 2);
  }
}

function damage(a, n) {
  if (a.hp <= 0) return;
  if (warded === a) {
    n *= 0.12;
    tone(780, 0.18);
  }
  impact(a, 11);
  shake = a === P ? 0.12 : 0.05;
  hitStop = a === P ? 0.055 : 0.038;
  if (a.stagger > 0) n *= 1.55;
  n = Math.round(n);
  a.hp = max(0, a.hp - n);
  if (a.elite || a.lord) {
    bossPhase(a);
    if (!a.hp && warded === a) resetWard();
  }
  a.hit = 0.24;
  rumble(a === P ? 0.8 : 0.28, a === P ? 170 : 65);
  tone(80, 0.35, 0.17, 27);
  tone(523, 0.21, 0.06, 123);
  if (a === P) {
    heal = 0;
    stun = max(stun, 0.19);
    if (!P.atk?.heavy) {
      P.atk = null;
      P.cd = 0.15;
    }
    if (!a.hp) {
      dead = 3;
      save.deaths = (save.deaths || 0) + 1;
      save.drop = bank ? P.p.toArray() : null;
      save.lost = bank;
      bank = 0;
      persist();
      say("火 已 熄 灭");
    }
  } else {
    a.alert = true;
    if (!a.hp) {
      a.root.visible = false;
      bank += a.elite ? 450 : a.lord ? 500 : a.heavy ? 85 : 40;
      if (equipped(0) && !dead) P.hp = min(P.life, P.hp + 12);
      if (a.elite) {
        save[a.nest.id] = true;
        champion = null;
        lock = null;
        say(
          districts[a.nest.i].sign + "印归位　" + bossCount() + "/3 · 返回余火",
        );
        bell();
      }
      if (a.lord) {
        fight = false;
        save.win = true;
        say("守钟人已逝　·　前往钟下");
        bell();
      }
      persist();
    } else if (!a.heavy || (n >= 60 && !a.lord && !a.elite)) {
      a.atk = null;
      a.cd = 0.48;
    }
  }
}
function tick(a, dt) {
  if (!a.hp) return;
  let hero = a === P,
    rage = (a.lord || a.elite) && a.hp < a.life * 0.5,
    d = dist(a, P),
    reach = a.elite ? 4.65 : a.lord ? 4.4 : a.heavy ? 2.94 : 2.2;
  a.hit = max(0, a.hit - dt);
  a.cd = max(0, a.cd - dt);
  const oldX = a.p.x,
    oldZ = a.p.z;
  let walking = false;
  if (warded === a) advanceWard(a, dt);
  if (!hero && a.stagger > 0) {
    a.stagger -= dt;
    a.hit = 0.29;
    a.animate?.(dt, false, null, 0, 0, time);
    return;
  }
  if (!hero && !dead) {
    if (a.elite) bossArt(a, dt);
    if (
      a.lord &&
      P.p.z < -27 &&
      P.p.z > -51 &&
      abs(P.p.x) < 14 &&
      P.p.y > 5 &&
      !fight
    ) {
      fight = true;
      bell();
    }
    if (
      a.elite
        ? champion === a
        : a.lord
          ? fight
          : d < (a.alert ? 18 : a.nest ? 11 : 8) && reachable(a, P)
    ) {
      a.alert = true;
      if (!a.atk) {
        a.yaw = angle(P.p.clone().sub(a.p));
        if (a.lord && pulse > 1.55) {
        } else if (d > reach - 0.52) {
          move(
            a,
            ahead(a.yaw),
            dt *
              (rage
                ? 4.2
                : a.type === "fiend"
                  ? 4
                  : a.elite
                    ? 2.95
                    : a.lord
                      ? 2.6
                      : a.heavy
                        ? 1.85
                        : 2.45),
          );
          walking = true;
        } else if (!a.cd) {
          let heavy = a.heavy && rnd() < 0.5,
            wind =
              (heavy ? 1.19 : a.type === "fiend" ? 0.54 : 0.77) *
              (rage ? 0.73 : 1);
          a.atk = { wind, total: wind + 0.58, t: 0, heavy };
          a.cd = wind + (rage ? 0.73 : a.type === "fiend" ? 0.81 : 1.14);
          tone(93, wind, 0.08, 290);
        }
      }
    }
  }
  if (hero) {
    if (lock && (lock.hp <= 0 || dist(P, lock) > 17 || !reachable(P, lock)))
      lock = null;
    if (lock) {
      const target = angle(lock.p.clone().sub(P.p));
      yaw +=
        Math.atan2(sin(target - yaw), cos(target - yaw)) *
        (1 - Math.exp(-15 * dt));
      pitch = T.MathUtils.damp(
        pitch,
        T.MathUtils.clamp(
          0.23 + Math.atan2(P.p.y - lock.p.y, max(2, dist(P, lock))),
          -0.035,
          0.64,
        ),
        8,
        dt,
      );
    }
    let v = stun ? new V() : input(),
      run =
        (keys.has("ShiftLeft") || pad.sprint) &&
        st > 1 &&
        !guarding &&
        v.length() &&
        !roll &&
        !heal &&
        !a.atk;
    afterRoll = max(0, afterRoll - dt);
    sprintTime = run ? sprintTime + dt : 0;
    if (roll) {
      const progress = 1 - roll / 0.54;
      const speed = backstep
        ? 8.5 * sin(PI * progress)
        : 4.1 + 6.7 * sin(PI * progress);
      move(P, dir, dt * speed);
      roll = max(0, roll - dt * (backstep ? 1.35 : 1));
      if (!roll) {
        afterRoll = 0.31;
        P.backstep = backstep = false;
      }
    } else if (!a.atk) {
      walking = v.length() > 0;
      move(P, v, dt * (heal ? 1.1 : guarding ? 1.85 : run ? 6.8 : 4));
      if (lock) a.yaw = angle(lock.p.clone().sub(P.p));
      else if (walking) a.yaw = angle(v);
      if (heal) {
        heal = max(0, heal - dt);
        if (!heal) P.hp = min(P.life, P.hp + 65);
      }
      st = T.MathUtils.clamp(
        st + dt * (run ? -19 : guarding ? 9 : 29),
        0,
        maxSt(),
      );
    }
  }
  let atk = a.atk;
  if (atk) {
    // Hold only the anticipation pose. Release keeps the same active frames.
    const charging =
      hero &&
      atk.heavy &&
      !atk.released &&
      atk.t >= 0.3 &&
      atk.charge < 1 &&
      (heldHeavy || pad.heavy);
    if (charging) {
      atk.charge = min(1, atk.charge + dt / 0.72);
      a.cd += dt;
      if (atk.charge === 1) {
        tone(215, 0.29, 0.07, 655);
        rumble(0.22, 60);
      }
    } else {
      if (hero && atk.heavy && atk.t >= 0.3) atk.released = true;
      atk.t += dt;
    }
    if (hero && !charging) {
      const rush = atk.variant === "rush",
        reprise = atk.variant === "reprise";
      const from = rush ? 0 : atk.wind * (reprise ? 0.18 : 0.56);
      const u = (atk.t - from) / (atk.wind + 0.045 - from);
      if (u > 0 && u < 1 && !closest(1.45))
        move(
          P,
          ahead(P.yaw),
          dt *
            Math.sin(PI * u) *
            (rush ? 11.4 : reprise ? 9.2 : atk.heavy ? 5.6 : 4.65),
        );
    }
    if (
      !hero &&
      a.type === "fiend" &&
      d > 1.4 &&
      atk.t > atk.wind * 0.6 &&
      atk.t < atk.wind
    )
      move(a, ahead(a.yaw), dt * 5);
    if (atk.t >= atk.wind && !atk.done) {
      atk.done = true;
      if (hero) {
        for (let b of enemies)
          if (
            b.hp &&
            dist(P, b) <
              (atk.heavy ? 3.2 : atk.variant === "rush" ? 3.05 : 2.72) &&
            ahead(P.yaw).dot(b.p.clone().sub(P.p).normalize()) > -0.08 &&
            reachable(P, b)
          )
            damage(
              b,
              (atk.heavy
                ? 68 + Math.round(atk.charge * 64)
                : atk.variant === "rush"
                  ? 53
                  : atk.variant === "reprise"
                    ? 43
                    : atk.chain === 2
                      ? 46
                      : 36) *
                (save.seal ? 1.25 : 1) *
                (1 + 0.07 * (save.might || 0)),
            );
      } else if (
        !dead &&
        !dodgeWindow() &&
        d < reach &&
        reachable(a, P) &&
        (atk.heavy || ahead(a.yaw).dot(P.p.clone().sub(a.p).normalize()) > 0.03)
      )
        strike(
          a,
          (a.elite ? 38 : a.lord ? 40 : a.heavy ? 27 : 18) +
            (atk.heavy ? 9 : 0),
        );
    }
    if (atk.t >= atk.total) a.atk = null;
  }
  const delta = a.yaw - a.root.rotation.y;
  const turn = Math.atan2(sin(delta), cos(delta));
  a.root.rotation.y += turn * (1 - Math.exp(-dt * (atk || roll ? 40 : 19)));
  const dx = (a.p.x - oldX) / dt,
    dz = (a.p.z - oldZ) / dt;
  a.forward = walking ? -(dx * sin(a.yaw) + dz * cos(a.yaw)) : 0;
  a.strafe = walking ? dx * cos(a.yaw) - dz * sin(a.yaw) : 0;
  a.turn = turn;
  a.animate?.(dt, walking, atk, hero ? roll : 0, hero ? heal : 0, time);
}
function update(dt) {
  time += dt;
  msg -= dt;
  if (dead) {
    dead = max(0, dead - dt);
    if (!dead) rest();
  } else {
    combatInput(dt);
    tick(P, dt);
    updateSigns(dt);
    playRite(dt);
    environment(dt);
    resonance(dt);
    for (let a of enemies)
      if (a.hp && dist(P, a) < 23) {
        tick(a, dt);
        for (const b of enemies)
          if (b !== a && b.hp && dist(a, b) < 1.05)
            move(a, a.p.clone().sub(b.p).normalize(), dt * 1.35);
        if (!roll && dist(a, P) < 0.96 && !dead)
          move(P, P.p.clone().sub(a.p).normalize(), dt * 3);
      }
  }
  feedback(dt);
  gate.position.y = save.open ? 9 : 0;
  ring.visible = !save.ring;
  seal.visible = !save.seal;
  stain.visible = !!save.drop;
  if (save.drop) stain.position.fromArray(save.drop).y += 0.48;

  for (const e of enemies) e.root.visible = e.hp > 0 && dist(e, P) < 32;
  flames.forEach((o, i) => (o.scale.y = 1 + 0.3 * sin(time * 15 + i)));
}
function draw() {
  pulseWorld();
  let v = P.p.clone();
  v.y += 1.36;
  let back = lock ? 5.05 : 3.85;
  v.addScaledVector(
    new V(cos(yaw), 0, -sin(yaw)),
    fight || champion ? 0.83 : 0.43,
  );

  if (region < 0 && P.p.y < -2 && P.p.z < 0) back = 3.65;
  cam.position.copy(v).addScaledVector(ahead(yaw), -back * cos(pitch));
  cam.position.y += back * sin(pitch);
  if (region < 0 && P.p.y < -3 && cam.position.y > -1.5) cam.position.y = -1.5;
  if (region < 0 && P.p.z < 0 && P.p.z > -8 && P.p.y > -1 && cos(yaw) < 0)
    cam.position.y += 2.6;
  // Shorten the camera boom before an intervening column or a rising stair.
  let tip = cam.position.clone();
  for (let i = 1; i <= 24; i++) {
    let q = v.clone().lerp(tip, i / 24);
    if (
      solids.some(
        ([x, z, lo, hi, r]) =>
          q.y > lo && q.y < hi && hypot(q.x - x, q.z - z) < r + 0.2,
      ) ||
      (!save.open && abs(q.x) < 2.7 && abs(q.z) < 0.2 && q.y > 0 && q.y < 5) ||
      paths.some(
        (p) =>
          abs(p.x - q.x) < p.w / 2 &&
          abs(p.z - q.z) < p.d / 2 &&
          q.y < p.h(q.x, q.z) + 0.23 &&
          q.y > p.h(q.x, q.z) - 1,
      )
    ) {
      cam.position.copy(v).lerp(tip, max(0.23, (i - 1) / 24));
      break;
    }
  }
  if (mode === "title") {
    cam.position.set(0.74, 1.57, 24.88);
    v.set(-1.12, 1.45, 25.89);
  }
  document.body.className = mode === "title" ? "title" : "";
  cam.position.y += shake * sin(time * 180);
  cam.lookAt(v);
  cam.updateMatrixWorld();
  $("header").style.opacity = msg > 0 ? 1 : 0;
  $("#hp").style.width = (P.hp / P.life) * 100 + "%";
  $("#st").style.width = (st / maxSt()) * 100 + "%";
  $("#goal").innerText = goal();
  $("#guard").innerText =
    P.atk?.charge > 0
      ? "蓄力 " + Math.round(P.atk.charge * 100) + "%"
      : guarding
        ? "◇ 防御"
        : "";
  $("#boss").style.display = fight || champion ? "block" : "none";
  const leader = champion || B;
  $("#bname").innerText = champion
    ? districts[champion.nest.i].boss
    : "第十三位守钟人 · 厄岚";
  $("#bh").style.width = (leader.hp / leader.life) * 100 + "%";
  $("#souls").innerText = "✧  " + bank + " 烬";
  $("#flask").innerText =
    "♧  " + flasks + "　琥珀露　 " + (pad.active ? labels()[2] : "R");
  $("#zone").innerText = ground(P.p.x, P.p.z, P.p.y)?.name || "";
  $("article").innerText =
    mode == "play" && !dead && action()
      ? (pad.active ? labels()[0] : "E") + "　" + action()[0]
      : "";
  let a = lock || closest(6),
    dot = $("#dot");
  dot.innerText = "";
  if (a && mode == "play" && a.hp > 0) {
    let p = a.p.clone();
    p.y += (a.lord || a.elite ? 1.2 : 2.2) * a.root.scale.x;
    p.project(cam);
    if (p.z < 1) {
      dot.style.left = (p.x + 1) * 50 + "%";
      dot.style.top = (1 - p.y) * 50 + "%";
      dot.style.transform = "translateX(-50%)";
      const tell = a.atk && !a.atk.done;
      const color = tell ? "#ffad59" : "#fff6d9";
      const tag = lock ? "◇" : tell ? "◆" : "";
      dot.innerHTML =
        '<div style="color:' +
        color +
        '">' +
        tag +
        "</div>" +
        (a.lord || a.elite
          ? ""
          : '<div class="vital"><div style="width:' +
            (100 * a.hp) / a.life +
            '%"></div></div>');
    }
  }
  renderer.domElement.style.filter =
    "saturate(.79) contrast(1.12) brightness(" +
    (dead ? 0.45 : P.hit ? 1.45 : 1) +
    ")";
  emberMat.uniforms.clock.value = time;
  renderer.render(scene, cam);
}
B.life = B.hp = 2420;
rest();
let last = performance.now();
function frame(t) {
  const elapsed = (t - last) / 1000;
  let dt = min(0.1, elapsed);
  last = t;
  let pads = [];
  try {
    pads = navigator.getGamepads?.() ?? [];
  } catch {}
  if (!document.hidden && document.hasFocus()) pollPad(dt, pads);
  if (mode === "title") {
    time += dt;
    P.animate(dt, false, null, 0, 0, time);
    ash.position.y = -time % 3;
  }
  if (mode === "play") {
    shake = max(0, shake - dt);
    hitStop = max(0, hitStop - dt);
  }
  if (["play", "wheel", "map"].includes(mode))
    save.elapsed = (save.elapsed || 0) + min(0.5, elapsed);
  if (mode == "play" && !hitStop)
    while (dt > 0) {
      update(min(0.016, dt));
      dt -= 0.016;
    }
  draw();
  requestAnimationFrame(frame);
}

if (typeof window !== "undefined") {
  const progress = (n, total) =>
    panel("缄 钟 修 院", "载入修院　" + n + " / " + total);
  progress(0, 13);
  import("./art.js")
    .then(({ loadArt }) =>
      loadArt(scene, [P, ...enemies], flames, progress, artSites),
    )
    .then(() => {
      P.p.copy(P.home);
      pulseWorld();
      menu();
      ready = true;
      requestAnimationFrame(frame);
    })
    .catch((e) => {
      console.error(e);
      panel("载入失败", "请检查网络并刷新页面");
    });
}
