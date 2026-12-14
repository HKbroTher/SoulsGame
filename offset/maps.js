// Shared collision blueprints. Coordinates and sight lines are identical on both sides of the network.
export const maps = [
  {
    name: "折光站",
    code: "REFRACT",
    note: "双翼高台与横跨中路的连桥",
    climb: 14,
    approach: 17,
    crest: 6,
    lanes: [-21, 0, 21, 0],
  },
  {
    name: "日蚀阵列",
    code: "UMBRA",
    note: "长脊高架，桥下交叉穿行",
    climb: 0,
    approach: 20,
    crest: 8,
    lanes: [-18, -7, 18, 7],
  },
  {
    name: "暴雨港",
    code: "SQUALL",
    note: "交错货柜，双层装卸栈桥",
    climb: 17,
    approach: 20,
    crest: 9,
    lanes: [-22, -6, 22, 6],
  },
  {
    name: "孢子穹顶",
    code: "BLOOM",
    note: "环形温室，四向争夺中央花台",
    climb: 5,
    approach: 16,
    crest: 2,
    lanes: [-16, 0, 16, 0],
  },
].map((meta, id) => ({ ...meta, id, ...build(id) }));
export function mapID(id) {
  return Number.isInteger(id) && id >= 0 && id < 4 ? id : 0;
}
function build(id) {
  const boxes = [],
    pads = [];
  function block(x, z, w, d, h, kind, base = 0) {
    boxes.push({
      x,
      z,
      w,
      d,
      h,
      kind,
      base,
      l: x - w / 2,
      r: x + w / 2,
      n: z - d / 2,
      f: z + d / 2,
      top: base + h,
    });
  }
  for (const s of [-1, 1]) {
    block(0, s * 32.5, 52, 1, 12, "end");
    block(s * 25.5, 0, 1, 64, 14, "side");
  }
  if (id === 0) {
    for (const s of [-1, 1]) {
      block(0, s * 23, 10, 2, 4, "base");
      block(s * 11, s * 24, 4, 4, 2.25, "box");
      block(-s * 15, s * 21, 7, 2, 3.8, "white");
      block(s * 5, s * 14, 3.5, 5, 2.35, "box");
      block(-s * 6, s * 10, 6, 3, 4.4, "white");
      block(0, s * 6, 4, 1.3, 1.16, "low");
      block(s * 20, s * 12, 2, 6, 5, "white");
      block(-s * 21, s * 10, 4, 3, 1.22, "low");
      block(s * 21, 0, 5, 5, 5.6, "base");
      block(s * 14, 0, 6, 16, 3.4, "deck");
      block(s * 10, 0, 3, 5, 3.4, "deck");
      block(s * 15, s * 2, 3, 4, 2.3, "box", 3.4);
      block(s * 11.85, -s * 5, 1.4, 4, 1.05, "low", 3.4);
      block(s * 6, 0, 2.6, 2.6, 3.45, "pillar");
      block(s * 3, 1.7 * s, 3.6, 0.55, 1, "low", 3.4);
      for (const t of [-1, 1]) {
        for (let i = 0; i < 12; i++)
          block(
            s * 14,
            t * (15.2 - (i + 0.5) * 0.6),
            4,
            0.6,
            (3.4 * (i + 1)) / 12,
            "stair",
          );
        pads.push([s * 19.7, t * 5.9]);
      }
    }
    block(0, 0, 18, 4.8, 0.42, "bridge", 2.98);
  } else {
    // Stairs rise away from each base. Keep the step smaller than auto-step height.
    function stairs(x, s, end, w, h) {
      const n = Math.ceil(h / 0.29);
      for (let i = 0; i < n; i++)
        block(
          x,
          s * (end + (n - i - 0.5) * 0.6),
          w,
          0.6,
          (h * (i + 1)) / n,
          "stair",
        );
    }
    if (id === 1) {
      // An axial observatory with an open, traversable undercroft.
      block(0, 0, 6, 22, 0.55, "span", 3.05);
      for (const s of [-1, 1]) {
        stairs(0, s, 11, 5.8, 3.6);
        block(0, s * 23, 8, 1.8, 3.6, "gate");
        block(s * 15, s * 22, 7, 2.5, 2.4, "cargo");
        block(-s * 12, s * 18, 3, 7, 3.4, "fin");
        block(s * 8, s * 12, 4, 5, 1.2, "rail");
        block(s * 21, s * 11, 4, 8, 4.7, "fin");
        block(-s * 17, s * 8, 5, 2.6, 2.6, "cargo");
        block(s * 2, s * 7, 1.8, 3, 3.05, "pier");
        block(-s * 2.45, s * 6, 1, 4, 1.08, "rail", 3.6);
        block(s * 10, 0, 4.6, 7, 4.6, "fin");
        block(-s * 6, s * 4, 2.6, 2, 2.4, "cargo");
        block(s * 19, 0, 3, 4, 1.1, "rail");
        block(s * 1.9, s * 1.4, 2, 1.5, 1.1, "rail", 3.6);
        pads.push([s * 6.2, -s * 1]);
      }
    } else if (id === 2) {
      // Two traversable gantries, connected on their outer edges.
      for (const s of [-1, 1]) {
        block(0, s * 8, 38, 4, 0.45, "span", 2.85);
        block(s * 17, 0, 4, 12, 0.45, "span", 2.85);
        for (const side of [-1, 1]) {
          stairs(side * 17, s, 10, 4, 3.3);
          block(side * 17, s * 8, 3.8, 3.8, 2.85, "pier");
          block(side * 11, s * 9.35, 4, 0.9, 1.17, "rail", 3.3);
          block(side * 8, s * 8, 2, 3, 2.85, "pier");
        }
        block(s * 5, s * 23, 11, 3.4, 2.9, "cargo");
        block(-s * 10, s * 21, 7, 3, 2.9, "cargo");
        block(-s * 20, s * 21, 3, 4, 1.19, "rail");
        block(s * 10, s * 14, 6, 2.6, 2.65, "cargo");
        block(-s * 3, s * 14, 3.2, 6, 2.8, "cargo");
        block(s * 22, s * 7, 2.6, 8, 3.6, "cargo");
        block(s * 4, s * 7, 2.8, 1.5, 2.1, "cargo", 3.3);
        block(s * 11, -s * 1, 3.2, 7, 3.2, "cargo");
        block(s * 4, s * 2, 6.6, 3, 2.6, "cargo");
        block(s * 17, -s * 2, 1.7, 4, 1.16, "rail", 3.3);
        pads.push([s * 20.9, -s * 1]);
      }
    } else {
      block(0, 0, 14, 14, 2.6, "garden");
      block(0, 0, 4, 4, 6, "tree", 2.6);
      for (const s of [-1, 1]) {
        stairs(s * 5, s, 7, 4, 2.6);
        block(s * 7.5, s * 22, 7, 2.3, 2.5, "gate");
        block(-s * 7, s * 21, 5, 4, 3.8, "tree");
        block(s * 19, s * 18, 4.3, 7, 3.5, "tree");
        block(-s * 2, s * 13, 3.5, 4, 1.2, "rail");
        block(-s * 11, s * 11, 5, 5, 4.2, "tree");
        block(s * 11, s * 8, 3.2, 5, 2.45, "gate");
        block(s * 16, 0, 4, 5, 3.6, "tree");
        block(s * 21, -s * 7, 4, 3, 1.1, "rail");
        block(s * 4, -s * 5, 4, 2, 1.2, "rail", 2.6);
        block(-s * 1, s * 6, 3, 0.9, 1, "rail", 2.6);
        pads.push([s * 11, 0]);
      }
    }
  }
  return { boxes, pads };
}
