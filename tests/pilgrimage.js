// Deterministic playthrough. Movement uses the normal collision system.
// Freeze enemy decisions while testing damage, persistence and unlocks.
{
  const travelTo = (x, y, z) => {
    const v = new V(x - P.p.x, 0, z - P.p.z);
    const length = v.length();
    v.normalize();
    for (let j = 0; j < Math.round(length * 10); j++) move(P, v, 0.1);
    if (P.p.distanceTo(new V(x, y, z)) > 0.16)
      throw Error("no route " + [x, y, z] + " " + P.p.toArray());
  };
  function use() {
    const a = action();
    if (!a) throw Error("missing prompt at " + P.p.toArray());
    a[1]();
  }
  function clear(n) {
    for (const foe of n.foes) {
      if (foe.elite) {
        P.p.z += 2;
        bossArt(foe, 0.1);
        if (champion !== foe) throw Error("arena not triggered");
        foe.special = 0;
        bossArt(foe, 0.1);
        if (!signs.length) throw Error("no telegraph");
      }
      for (let pass = 0; pass < 60 && foe.hp; pass++) {
        if (warded === foe) {
          travelTo(ward.position.x, n.y, ward.position.z);
          advanceWard(foe, 0.016);
        }
        const toward = foe.p.clone().sub(P.p);
        if (toward.length() > 2.25) {
          const step = toward.length() - 2;
          move(P, toward.normalize(), step);
        }
        if (toward.length() < 0.5) move(P, new V(0, 0, 1), 0.65);
        lock = foe;
        st = maxSt();
        attack(true);
        for (let t = 0; t < 65; t++) tick(P, 0.016);
      }
      if (foe.hp) throw Error("enemy remains " + n.id);
      lock = null;
      updateSigns(0.016);
      travelTo(n.x, n.y, n.z);
    }
  }
  function follow(i, letters) {
    for (const key of letters) {
      const n = rooms[i + key];
      travelTo(n.x, n.y, n.z);
      if (n.kind === "switch" && !save[n.id]) {
        use();
        if (save[n.id]) throw Error("bypassed defender");
      }
      if (n.kind === "boss" || n.kind === "switch") clear(n);
      if (n.kind === "fire") {
        use();
        closeBook();
      }
      if (
        ["switch", "lever", "relic"].includes(n.kind) &&
        !save[n.id] &&
        action()
      )
        use();
      if (mode === "wheel") turnWheel();
    }
    if (!save[i + "q"]) throw Error("stamp " + i);
  }
  const before = { ...save };
  function solve(i) {
    const p = puzzles[i],
      q = [[p.start, []]],
      visited = new Set();
    for (const [v, history] of q) {
      if (v.join() === p.target.join()) return history;
      if (visited.has(v.join())) continue;
      visited.add(v.join());
      for (let j = 0; j < p.labels.length; j++) {
        const next = v.slice();
        p.act(next, j);
        q.push([next, history.concat(j)]);
      }
    }
    throw Error("unsolvable " + i);
  }
  function turnWheel() {
    const i = puzzle.n.i,
      route = solve(i);
    for (const k of route) {
      while (puzzle.index !== k) bookInput("ArrowRight");
      bookInput("KeyE");
    }
    if (mode !== "play") throw Error("wheel did not unlock");
    console.log("Mechanism", i, route.length, "steps");
  }
  rest();
  if (!closed({ key: "final" })) throw Error("unlocked early");
  travelTo(0, 0, 24);
  travelTo(22, -5, 24);
  follow(0, "abcdcefgahijkjmq");
  if (!save["0sluice"] || !equipped(0)) throw Error("east loot");
  rest();
  use();
  cursor = 2;
  doCamp();
  if (!save.might) throw Error("upgrade");
  cursor = 4;
  travel = 0;
  doCamp();
  travelTo(0, 0, 6);
  travelTo(-22, 0, 6);
  travelTo(-22, 1, 38);
  follow(1, "abcdefghijklmrq");
  rest();
  use();
  cursor = 4;
  travel = 0;
  doCamp();
  travelTo(0, 0, 6);
  travelTo(-22, 0, 6);
  travelTo(-22, 6, -14);
  travelTo(0, 6, -14);
  follow(2, "abcdeftonmlkjihglmq");
  if (closed({ key: "final" })) throw Error("still sealed");
  console.log("Three-seal journey passed");
  save = before;
  bank = 0;
  rest();
}
