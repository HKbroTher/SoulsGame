import { maps } from "./maps.js";
import { district } from "./districts.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../lib/three.module.js";
import { runner, emitter } from "./models.js";
import { arena } from "./arena.js";

// Verify real buffers with GPU upload, image decoding and canvas painting stubbed.
test("sculpted shells and merged panels have finite UVs, complete triangles and separate finishes", (t) => {
  t.mock.method(T.TextureLoader.prototype, "load", () => new T.Texture());
  const brush = new Proxy(
    {},
    {
      get() {
        return () => brush;
      },
    },
  );
  globalThis.document = { createElement: () => ({ getContext: () => brush }) };
  t.after(() => delete globalThis.document);
  function inspect(group) {
    let faces = 0,
      parts = 0,
      scans = new Set();
    group.traverse((obj) => {
      if (!obj.isMesh) return;
      parts++;
      const g = obj.geometry;
      const vertices = (g.index || g.attributes.position).count;
      assert.equal(vertices % 3, 0);
      faces += vertices / 3;
      for (const attribute of Object.values(g.attributes)) {
        assert.equal(attribute.count, g.attributes.position.count);
        assert.ok(attribute.array.every(Number.isFinite));
      }
      if (obj.material.normalMap) scans.add(obj.material.normalMap);
    });
    assert.ok(scans.size >= 2);
    return { faces, parts };
  }
  for (const team of [true, false]) {
    const model = runner(new T.Group(), team);
    const clone = model.root.clone();
    for (const name of ["torso", "arms", "hip0", "hip1", "knee0", "knee1"]) {
      const node = clone.getObjectByName(name);
      assert.ok(node);
      assert.notEqual(node, model.root.getObjectByName(name));
    }
    assert.ok(inspect(model.root).parts <= 30);
  }
  for (let kit = 0; kit < 4; kit++) {
    const rig = emitter(new T.Group(), kit);
    rig.readout(3, 14);
    assert.ok(inspect(rig).parts <= 12);
  }
  const scene = new T.Scene();
  arena(scene, { shadowMap: {} });
  assert.ok(inspect(scene).parts <= 24);
  for (const data of maps.slice(1)) {
    const level = new T.Scene();
    const animate = district(level, { shadowMap: {} }, data);
    animate(1 / 60);
    assert.ok(inspect(level).parts <= 24, data.name);
  }
});
