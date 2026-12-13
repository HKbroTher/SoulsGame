// Parse the shipped binary geometry and exercise every rig without a GPU.
// Only image decoding and network I/O are substituted in this test.
import fs from "node:fs";
import assert from "node:assert/strict";
import * as T from "../lib/three.module.js";
import { loadArt } from "../art.js";
globalThis.self = globalThis;
globalThis.ProgressEvent = class {};
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
const nativeFetch = globalThis.fetch;
globalThis.fetch = async (req) =>
  typeof req === "string"
    ? nativeFetch(req)
    : new Response(fs.readFileSync(new URL(req.url)));
const NativeRequest = globalThis.Request;
globalThis.Request = class extends NativeRequest {
  constructor(url, init) {
    super(new URL(url, "file://" + process.cwd() + "/"), init);
  }
};
const scene = new T.Scene();
const actors = [
  "hero",
  "lord",
  "guard",
  "hollow",
  "fiend",
  "ossuary",
  "titan",
].map((type) => {
  const body = new T.Group();
  body.position.y = 1;
  scene.add(body);
  return { type, body, lord: type === "lord", home: new T.Vector3(), hit: 0 };
});
await loadArt(scene, actors, [], () => {});
for (const a of actors) {
  scene.updateMatrixWorld(true);
  const before = new T.Box3().setFromObject(a.body, true);
  assert.ok(Math.abs(before.min.y) < 0.05, a.type + " feet");
  assert.ok(Math.abs(before.max.y - before.min.y - 2) < 0.2, a.type + " scale");
  for (const t of [0, 0.2, 0.4, 0.52, 0.75]) {
    a.animate(0.016, true, { t, wind: 0.4, total: 0.8 }, 0, 0, t);
    scene.updateMatrixWorld(true);
    const size = new T.Box3()
      .setFromObject(a.body, true)
      .getSize(new T.Vector3());
    assert.ok(
      size.toArray().every((n) => Number.isFinite(n) && n > 0 && n < 6),
      a.type + " pose",
    );
  }
  console.log(a.type, "rig OK");
}
const hero = actors[0];
const cloak = hero.body.getObjectByName("Vesper mantle");
const sword = hero.body.getObjectByName("Object_15");
hero.animate(1, false, null, 0, 0.46, 1);
assert.equal(sword.visible, false);
const restHem = cloak.geometry.attributes.position.array.slice(-30);
hero.forward = 6.8;
for (let frame = 0; frame < 30; frame++) {
  hero.animate(1 / 60, true, null, 0, 0, frame / 60);
}
assert.equal(sword.visible, true);
assert.notDeepEqual(
  cloak.geometry.attributes.position.array.slice(-30),
  restHem,
);
for (const roll of [0.54, 0.41, 0.27, 0.135, 0]) {
  hero.animate(1 / 60, false, null, roll, 0, 2);
  assert.ok(cloak.geometry.attributes.position.array.every(Number.isFinite));
}
console.log("Mantle, flask and roll OK");
