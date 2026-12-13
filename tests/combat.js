// Step both actors in real time; never force HP or cooldown during a duel.
{
  const before = { ...save },
    oldSeed = seed,
    dt = 1 / 60;
  function simulate(a, secs, input) {
    let frames = 0;
    for (; frames < secs * 60 && a.hp && !dead; frames++) {
      input?.(a);
      time += dt;
      combatInput(dt);
      tick(P, dt);
      updateSigns(dt);
      resonance(dt);
      tick(a, dt);
    }
    return frames / 60;
  }
  rest();
  P.p.set(0, 0, 9);
  const foe = enemies[0];
  simulate(foe, 1.1);
  check(P.hp < P.life, "unguarded contact");
  rest();
  P.p.set(0, 0, 9);
  simulate(foe, 1.1, () => {
    keys.add("KeyF");
  });
  check(st < maxSt() && P.hp === P.life, "block stamina");
  keys.clear();
  rest();
  P.p.set(0, 0, 9);
  simulate(foe, 1, (a) => {
    if (a.atk && a.atk.wind - a.atk.t < 0.085) keys.add("KeyF");
  });
  check(foe.stagger > 0 && P.hp === P.life, "timed parry");
  keys.clear();
  rest();
  attack(false);
  P.cd = 0.08;
  P.atk.t = 0.39;
  command("Space");
  simulate(foe, 0.15);
  check(roll > 0, "late dodge buffer");
  rest();
  for (const n of bosses) {
    P.p.copy(n.pos);
    P.p.z += 6;
    const a = n.chief;
    simulate(a, 16);
    check(dead > 0, n.name + " can defeat an idle player");
    rest();
    updateSigns(0.02);
  }
  // A mid-game build with the player making decisions each simulation frame.
  save.lv = 3;
  save.might = 3;
  save.endurance = 2;
  save.ring = true;
  save.seal = true;
  for (const a of [...bosses.map((n) => n.chief), B]) {
    rest();
    P.p.copy(a.home);
    P.p.z += 7;
    lock = a;
    let parries = 0;
    const duration = simulate(a, 150, (enemy) => {
      keys.clear();
      const left =
        enemy.atk && !enemy.atk.done ? enemy.atk.wind - enemy.atk.t : 10;
      const danger = signs.some(
        (h) =>
          !h.hit && h.delay - h.t < 0.23 && P.p.distanceTo(h.g.position) < h.r,
      );
      if (
        a === B &&
        pulse > 0 &&
        pulse < 1.8 &&
        Math.abs(wave.position.distanceTo(P.p) - wave.scale.x) < 1.8 &&
        !roll &&
        st >= 26
      ) {
        keys.add("KeyW");
        command("Space");
        return;
      }
      if (danger && !roll && st >= 26) {
        keys.add("KeyD");
        command("Space");
        return;
      }
      if (left < 0.115) {
        keys.add("KeyF");
        parries++;
        return;
      }
      if (dist(P, a) > 2.57) {
        keys.add("KeyW");
        return;
      }
      if (P.hp < 88 && left > 1 && !heal && (!a.atk || a.atk.done)) {
        command("KeyR");
        return;
      }
      if (st > 31 && left > 0.53 && P.cd <= 0 && !roll && !heal) attack(false);
    });
    keys.clear();
    console.log(
      a.type,
      "duel",
      duration.toFixed(1),
      "seconds, enemy hp",
      a.hp,
      "hero",
      P.hp,
    );
    if (a.hp) throw Error("duel failed " + a.type);
    updateSigns(0.02);
  }
  save = before;
  bank = 0;
  seed = oldSeed;
  rest();
  pulse = nextPulse = 0;
}
