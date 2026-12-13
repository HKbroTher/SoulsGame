{
  const clean = { ...save };
  for (const d of barriers) save[d.key] = true;
  for (const n of nodes) save[n.id] = true;
  const misses = [];
  for (const { a, b } of links) {
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      P.p.set(from.x, from.y, from.z);
      const destination = new V(to.x, to.y, to.z);
      const v = destination.clone().sub(P.p);
      v.y = 0;
      const d = v.length();
      v.normalize();
      for (let i = 0; i < d * 10; i++) move(P, v, 0.1);
      if (P.p.distanceTo(destination) > 0.15)
        misses.push([
          from.id || from.name,
          to.id || to.name,
          ...P.p.toArray().map((v) => v.toFixed(1)),
        ]);
    }
  }
  if (misses.length) throw Error(JSON.stringify(misses));
  console.log(links.length, "links", extraFoes.length, "foes", misses);
  save = clean;
  rest();
}
