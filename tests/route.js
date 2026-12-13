let checks = [];
function go(x, z, y) {
  for (let k of ["x", "z"]) {
    const target = k == "x" ? x : z;
    for (let i = 0; i < 1200 && abs(P.p[k] - target) > 0.05; i++)
      move(
        P,
        new V(k == "x" ? 1 : 0, 0, k == "z" ? 1 : 0),
        Math.sign(target - P.p[k]) * 0.05,
      );
  }
  if (P.p.distanceTo(new V(x, y, z)) > 0.18)
    throw Error("blocked " + [x, y, z] + " at " + P.p.toArray());
  checks.push([x, y, z]);
}
go(0, 6, 0);
go(-22, 6, 0);
go(-22, -14, 6);
go(0, -14, 6);
go(0, -1, 0.75);
action()[1]();
if (!save.open) throw Error("gate");
rest();
go(0, 24, 0);
go(22, 24, -5);
go(22, -5, -5);
action()[1]();
go(-22, -5, -5);
action()[1]();
go(-22, -14, 6);
bank = 74;
damage(P, 999);
rest();
go(0, 6, 0);
go(0, -14, 6);
go(-22, -14, 6);
action()[1]();
if (bank != 74) throw Error("lost");
go(0, -14, 6);
for (const boss of bosses) save[boss.id] = true;
go(0, -28, 6);
tick(B, 0.016);
if (!fight) throw Error("fight");
go(0, -37, 6);
for (let i = 0; i < 42; i++) {
  if (warded === B) {
    go(ward.position.x, ward.position.z, 6);
    advanceWard(B, 0.016);
    go(0, -37, 6);
  }
  st = 100;
  attack(true);
  for (let j = 0; j < 65; j++) tick(P, 0.016);
}
if (!save.win) throw Error("win");
go(0, -40, 6);
action()[1]();
if (mode != "end") throw Error("end");
checks.length;
