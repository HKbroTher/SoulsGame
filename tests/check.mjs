// Run the real level and combat code with rendering and DOM APIs stubbed.
import { districts } from "../districts.js";
import fs from "node:fs";
import * as T from "../lib/three.module.js";
import { mergeGeometries } from "../lib/BufferGeometryUtils.js";
const src = fs.readFileSync("game.js", "utf8").split("\n").slice(3).join("\n");
const checks = ["controller", "combat", "roads", "pilgrimage", "rites", "route"]
  .map((name) => fs.readFileSync("tests/" + name + ".js", "utf8"))
  .join("\n");
const mock = {
  ...T,
  WebGLRenderer: class {
    shadowMap = {};
    setPixelRatio() {}
    setSize() {}
  },
  TextureLoader: class {
    load() {
      return new T.Texture();
    }
  },
};
const doc = {
  body: { append() {} },
  querySelector: () => ({}),
  exitPointerLock() {},
  createElement: () => ({
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      fillRect() {},
    }),
  }),
};
new Function(
  "districts",
  "T",
  "mergeGeometries",
  "document",
  "localStorage",
  "innerWidth",
  "innerHeight",
  "requestAnimationFrame",
  src + "\n" + checks + ';console.log(checks.length,"waypoints passed")',
)(districts, mock, mergeGeometries, doc, {}, 900, 530, () => {});
