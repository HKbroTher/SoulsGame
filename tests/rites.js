{
  const initial = { ...save };
  for (const [id] of trials) {
    const n = rooms[id];
    P.p.copy(n.pos);
    for (const a of n.foes) damage(a, 1e4);
    startRite(n);
    for (let waveNo = 1; waveNo <= 3; waveNo++) {
      playRite(2);
      check(
        rite.foes.filter((a) => a.hp > 0).length === waveNo,
        "rite wave " + waveNo,
      );
      rite.foes.forEach((a) => damage(a, 1e4));
    }
    playRite(2);
    check(save["note" + n.i], "manuscript");
  }
  save.win = true;
  P.p.set(0, 6, -47);
  action()[1]();
  check(mode === "end" && save.release, "altar ending");
  mode = "play";
  save = initial;
  bank = 0;
  rest();
  console.log("All three rites and alternate ending passed");
}
