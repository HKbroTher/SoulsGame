import * as T from "./lib/three.module.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";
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
scene.environmentIntensity = 0.64;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.17;
scene.backgroundIntensity = 0.88;
scene.fog = new T.FogExp2(0x727f87, 0.031);
scene.add(new T.HemisphereLight(0xb7d5ff, 0x736451, 0.95));
const sun = new T.DirectionalLight(0xffdfae, 3.6);
sun.position.set(-28, 42, -32);
scene.add(sun);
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
    normalMap: normal ? texture(n + "-n", false) : null,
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
const world = new T.Group();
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
      sets
        .get(o.material)
        .push(
          (o.geometry.index
            ? o.geometry.toNonIndexed()
            : o.geometry.clone()
          ).applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)),
        );
    }
  });
  p.clear();
  sets.forEach((gs, m) => mesh(p, mergeGeometries(gs), m, 0, 0, 0));
}
const paths = [],
  solids = [];
// Each strip carries its own height, including the two overlapping routes.
function path(x, z, w, d, y, end = y, axis = "z", name = "守夜庭") {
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
      floor,
      a,
      h - 0.52,
      b,
      axis == "x" ? w / count : w,
      1.04,
      axis == "z" ? d / count : d,
    );
  }
  if (count == 1 && w >= 8 && d >= 8)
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
  for (let s of [-1, 1]) {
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
    r = 47 + rnd() * 48,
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
batch(world);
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
const matCape = mat(0x201d28);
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
let save = JSON.parse(localStorage.abbey1 || "{}"),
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
function persist() {
  save.bank = bank;
  localStorage.abbey1 = JSON.stringify(save);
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
            " 重击　" +
            lb +
            " 疾跑　" +
            b +
            " 翻滚<br>" +
            x +
            " 饮药　" +
            a +
            " 交互",
    );
    return;
  }
  panel(
    "缄 钟 修 院",
    mode === "title"
      ? "<strong>ABBEY OF SILENCE</strong><u>点击踏入雾境</u><label>点击或按手柄确认键　 ·　 Esc 查看按键</label>"
      : "点击继续<br>WASD 移动　鼠标转向　左键轻击　右键重击　Q 锁定<br>空格翻滚　Shift 疾跑　R 饮药　E 交互",
  );
}
let ready = false;
function rest() {
  for (let a of [P, ...enemies]) {
    a.hp = a.lord && save.win ? 0 : a.life;
    a.p.copy(a.home);
    a.cd = a.hit = a.yaw = 0;
    a.atk = null;
    a.root.visible = a.hp > 0;
    a.root.rotation.y = 0;
    a.turn = 0;
    a.animate?.(1, false, null, 0, 0, time);
    a.alert = false;
  }
  fight = false;
  P.life = P.hp = 100 + 15 * (save.lv || 0);
  yaw = 0;
  pitch = 0.14;
  flasks = save.ring ? 6 : 4;
  st = 100;
  roll = heal = dead = 0;
  lock = null;
}
rest();
function action() {
  if (save.drop && near(...save.drop))
    return [
      "取回 " + save.lost + " 烬",
      () => {
        bank += save.lost;
        save.drop = null;
      },
    ];
  if (near(-1, 0, 23, 4))
    return [
      "在余火休息 · 重置敌人" + (bank >= 150 ? " · 消耗 150 烬强化生命" : ""),
      () => {
        if (bank >= 150) {
          bank -= 150;
          save.lv = (save.lv || 0) + 1;
        }
        rest();
        say("余火重燃");
      },
    ];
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

  if (save.win && near(0, 6, -40, 5))
    return [
      "敲响缄钟",
      () => {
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
      solids.some(
        ([x, z, lo, hi, r]) =>
          p.y + 1 > lo && p.y < hi && hypot(p.x - x, p.z - z) < r + 0.22,
      ) ||
      (!save.open && abs(p.x) < 3 && abs(p.z) < 0.36 && p.y > -1) ||
      (fight && p.z > -26 && old <= -26 && k == "z") ||
      (!a.lord && a !== P && p.z < -25) ||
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
  let cost = heavy ? 39 : 21;
  if (dead || roll || heal || P.cd > 0 || st < cost) return;
  let t = lock || closest(2.85),
    v = input();
  if (t) P.yaw = angle(t.p.clone().sub(P.p));
  else P.yaw = v.length() ? angle(v) : yaw;
  P.atk = {
    t: 0,
    wind: heavy ? 0.48 : 0.19,
    total: heavy ? 0.94 : 0.47,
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
    "钟 声 复 归",
    "十三次守夜，终于等来黎明。<br>关卡完成　·　按 " +
      (pad.active ? labels()[3] : "N") +
      " 开始新轮回",
  );
}
function pause() {
  if (mode !== "play") return;
  mode = "pause";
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
    say("守夜庭　·　向北寻钟");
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
  if (mode === "end") {
    if (tap[3]) command("KeyN");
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
  if (mode !== "play") {
    enter();
    renderer.domElement.requestPointerLock();
    return;
  }
  if (!document.pointerLockElement) renderer.domElement.requestPointerLock();
  if (e.button === 0 || e.button === 2) attack(e.button === 2);
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && !pad.active) pause();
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
onkeyup = (e) => keys.delete(e.code);
onkeydown = (e) => {
  if (e.repeat || !ready) return;
  device(false);
  if (e.code === "Escape") {
    pause();
    return;
  }
  if (mode === "play") keys.add(e.code);
  command(e.code);
};
function command(k) {
  if (mode == "end" && k == "KeyN") {
    localStorage.removeItem("abbey1");
    location.reload();
  }
  if (mode != "play" || dead) return;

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
  if (k == "Space" && !heal && !roll && P.cd <= 0 && st >= 26) {
    dir = input().normalize();
    if (!dir.length()) dir = ahead(P.yaw);
    roll = 0.54;
    st -= 26;
    P.yaw = angle(dir);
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
  if (!fight || B.hp >= B.life * 0.5 || dead) {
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
      roll < 0.13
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
const ash = new T.Points(
  dust,
  new T.PointsMaterial({ size: 0.045, color: 0xffdec2 }),
);
scene.add(ash);
function damage(a, n) {
  a.hp = max(0, a.hp - n);
  a.hit = 0.24;
  rumble(a === P ? 0.8 : 0.28, a === P ? 170 : 65);
  tone(80, 0.35, 0.17, 27);
  tone(523, 0.21, 0.06, 123);
  if (a === P) {
    heal = 0;
    if (!a.hp) {
      dead = 3;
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
      bank += a.lord ? 500 : a.heavy ? 85 : 40;
      if (a.lord) {
        fight = false;
        save.win = true;
        say("守钟人已逝　·　前往钟下");
        bell();
      }
      persist();
    } else if (!a.heavy || (n >= 60 && !a.lord)) {
      a.atk = null;
      a.cd = 0.48;
    }
  }
}
function tick(a, dt) {
  if (!a.hp) return;
  let hero = a === P,
    rage = a.lord && a.hp < a.life * 0.5,
    d = dist(a, P),
    reach = a.lord ? 4.4 : a.heavy ? 2.94 : 2.2;
  a.hit = max(0, a.hit - dt);
  a.cd = max(0, a.cd - dt);
  const oldX = a.p.x,
    oldZ = a.p.z;
  let walking = false;
  if (!hero && !dead) {
    if (a.lord && P.p.z < -27 && P.p.y > 5 && !fight) {
      fight = true;
      bell();
    }
    if (a.lord ? fight : d < (a.alert ? 13 : 8) && reachable(a, P)) {
      a.alert = true;
      if (!a.atk) {
        a.yaw = angle(P.p.clone().sub(a.p));
        if (a.lord && pulse > 1.55) {
        } else if (d > reach - 0.52) {
          move(
            a,
            ahead(a.yaw),
            dt * (rage ? 3.65 : a.lord ? 2.6 : a.heavy ? 1.55 : 2.25),
          );
          walking = true;
        } else if (!a.cd) {
          let heavy = a.heavy && rnd() < 0.5,
            wind = (heavy ? 1.19 : 0.77) * (rage ? 0.69 : 1);
          a.atk = { wind, total: wind + 0.58, t: 0, heavy };
          a.cd = wind + (rage ? 0.76 : 1.32);
          tone(93, wind, 0.08, 290);
        }
      }
    }
  }
  if (hero) {
    if (lock && (lock.hp <= 0 || dist(P, lock) > 17 || !reachable(P, lock)))
      lock = null;
    if (lock) yaw = angle(lock.p.clone().sub(P.p));
    let v = input(),
      run =
        (keys.has("ShiftLeft") || pad.sprint) &&
        st > 1 &&
        v.length() &&
        !roll &&
        !heal &&
        !a.atk;
    if (roll) {
      move(P, dir, dt * 8.45);
      roll = max(0, roll - dt);
    } else if (!a.atk) {
      walking = v.length() > 0;
      move(P, v, dt * (heal ? 1.1 : run ? 6.8 : 4));
      if (lock) a.yaw = yaw;
      else if (walking) a.yaw = angle(v);
      if (heal) {
        heal = max(0, heal - dt);
        if (!heal) P.hp = min(P.life, P.hp + 65);
      }
      st = T.MathUtils.clamp(st + dt * (run ? -19 : 26), 0, 100);
    }
  }
  let atk = a.atk;
  if (atk) {
    atk.t += dt;
    if (atk.t >= atk.wind && !atk.done) {
      atk.done = true;
      if (hero) {
        for (let b of enemies)
          if (
            b.hp &&
            dist(P, b) < (atk.heavy ? 3.2 : 2.72) &&
            ahead(P.yaw).dot(b.p.clone().sub(P.p).normalize()) > -0.08 &&
            reachable(P, b)
          )
            damage(b, (atk.heavy ? 68 : 36) * (save.seal ? 1.25 : 1));
      } else if (
        !dead &&
        roll < 0.13 &&
        d < reach &&
        reachable(a, P) &&
        (atk.heavy || ahead(a.yaw).dot(P.p.clone().sub(a.p).normalize()) > 0.03)
      )
        damage(P, (a.lord ? 35 : a.heavy ? 27 : 18) + (atk.heavy ? 9 : 0));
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
    tick(P, dt);
    resonance(dt);
    for (let a of enemies)
      if (a.hp) {
        tick(a, dt);
        for (const b of enemies)
          if (b !== a && b.hp && dist(a, b) < 1.05)
            move(a, a.p.clone().sub(b.p).normalize(), dt * 1.35);
        if (!roll && dist(a, P) < 0.96 && !dead)
          move(P, P.p.clone().sub(a.p).normalize(), dt * 3);
      }
  }
  gate.position.y = save.open ? 9 : 0;
  ring.visible = !save.ring;
  seal.visible = !save.seal;
  stain.visible = !!save.drop;
  if (save.drop) stain.position.fromArray(save.drop).y += 0.48;
  ash.position.y = -time % 3;
  ash.position.x = sin(time * 0.5);
  for (const e of enemies) e.root.visible = e.hp > 0 && dist(e, P) < 32;
  flames.forEach((o, i) => (o.scale.y = 1 + 0.3 * sin(time * 15 + i)));
}
function draw() {
  let v = P.p.clone();
  v.y += 1.36;
  let back = lock ? 5.05 : 3.85;
  v.addScaledVector(new V(cos(yaw), 0, -sin(yaw)), fight ? 0.83 : 0.43);

  if (P.p.y < -2 && P.p.z < 0) back = 3.65;
  cam.position.copy(v).addScaledVector(ahead(yaw), -back * cos(pitch));
  cam.position.y += back * sin(pitch);
  if (P.p.y < -3 && cam.position.y > -1.5) cam.position.y = -1.5;
  if (P.p.z < 0 && P.p.z > -8 && P.p.y > -1 && cos(yaw) < 0)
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
  cam.lookAt(v);
  cam.updateMatrixWorld();
  $("header").style.opacity = msg > 0 ? 1 : 0;
  $("#hp").style.width = (P.hp / P.life) * 100 + "%";
  $("#st").style.width = st + "%";
  $("#boss").style.display = fight ? "block" : "none";
  $("#bh").style.width = (B.hp / B.life) * 100 + "%";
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
  if (a && mode == "play") {
    let p = a.p.clone();
    p.y += 2.3 * a.root.scale.x;
    p.project(cam);
    if (p.z < 1) {
      dot.style.left = (p.x + 1) * 50 + "%";
      dot.style.top = (1 - p.y) * 50 + "%";
      dot.style.transform = "translateX(-50%)";
      dot.innerText =
        (a.atk && !a.atk.done ? "⚠ " : lock ? "◇ " : "") +
        (a.lord ? "" : Math.ceil(a.hp) + " / " + a.life);
    }
  }
  renderer.domElement.style.filter =
    "saturate(.79) contrast(1.12) brightness(" +
    (dead ? 0.45 : P.hit ? 1.45 : 1) +
    ")";
  emberMat.uniforms.clock.value = time;
  renderer.render(scene, cam);
}
let last = performance.now();
function frame(t) {
  let dt = min(0.1, (t - last) / 1000);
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
  if (mode == "play")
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
  progress(0, 9);
  import("./art.js")
    .then(({ loadArt }) => loadArt(scene, [P, ...enemies], flames, progress))
    .then(() => {
      menu();
      ready = true;
      requestAnimationFrame(frame);
    })
    .catch((e) => {
      console.error(e);
      panel("载入失败", "请检查网络并刷新页面");
    });
}
