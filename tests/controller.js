// Standard Gamepad API layout. Drive the real input and simulation functions.
const controller = {
  index: 2,
  mapping: "standard",
  id: "DualSense Wireless Controller",
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
};
const sample = () => pollPad(1 / 60, [null, null, controller]);
function button(index, pressed = true) {
  controller.buttons[index].pressed = pressed;
  sample();
}
function tap(index) {
  button(index);
  button(index, false);
}
function check(ok, label) {
  if (!ok) throw Error("Gamepad: " + label);
}
sample();
check(pad.ps && pad.active && mode === "title", "PlayStation hints");
tap(0);
check(mode === "play", "enter");
controller.axes = [0.1, -0.09, 0.1, 0.08];
sample();
check(!input().length() && yaw === 0, "radial dead zone");
controller.axes = [0, -0.53, 0.6, 0.6];
sample();
check(
  input().length() > 0.4 && input().length() < 0.5 && yaw < 0 && pitch > 0.14,
  "analog controls",
);
controller.axes = [0, -1, 0, 0];
button(4);
yaw = 0;
tick(P, 0.05);
check(P.p.z < 25.68, "sprint");
button(4, false);
controller.axes = [0, -0.3, 0, 0];
tap(1);
check(
  roll > 0 && Math.abs(dir.length() - 1) < 0.001,
  "full roll from light push",
);
rest();
controller.axes.fill(0);
sample();
button(5);
check(P.atk && !P.atk.heavy, "light attack");
rest();
sample();
check(!P.atk, "hold does not retrigger");
button(5, false);
controller.buttons[7].value = 0.8;
sample();
check(P.atk?.heavy, "analog heavy attack");
controller.buttons[7].value = 0;
sample();
rest();
P.hp = 40;
tap(2);
check(heal > 0 && flasks === 3, "heal");
rest();
P.hp = 20;
tap(0);
check(P.hp === P.life, "rest");
tap(1);
P.p.set(0, 0, 10);
tap(11);
check(lock === enemies[0], "lock");
tap(11);
check(!lock, "unlock");
tap(9);
check(mode === "pause", "pause");
tap(9);
check(mode === "play", "resume");
controller.axes[1] = -1;
sample();
pollPad(0.016, []);
check(mode === "pause" && !input().length() && !pad.active, "disconnect");
controller.id = "Xbox";
controller.axes.fill(0);
sample();
check(!pad.ps && mode === "pause", "reconnect");
tap(0);
check(mode === "play", "resume after reconnect");
rest();
console.log("Controller checks passed");
tap(8);
check(mode === "map", "journal");
tap(15);
check(atlas === 1, "next district");
tap(1);
button(6);
combatInput(0.016);
check(guarding && parry > 0, "trigger guard");
button(6, false);
combatInput(0.016);
check(!guarding, "guard release");
rest();
function advancePlayer(frames) {
  for (let i = 0; i < frames; i++) tick(P, 0.01);
}
const start = P.p.clone(),
  facing = P.yaw;
tap(1);
check(P.backstep && roll > 0, "neutral dodge");
advancePlayer(42);
check(
  !roll && P.yaw === facing && P.p.distanceTo(start) > 1.5,
  "retreat without turning",
);
tap(5);
check(P.atk?.variant === "reprise", "dodge follow-up");
rest();
controller.axes[1] = -1;
button(4);
advancePlayer(28);
tap(5);
check(P.atk?.variant === "rush", "running attack");
controller.axes.fill(0);
button(4, false);
rest();
button(7);
advancePlayer(65);
check(P.atk?.charge > 0.4 && P.atk.t < P.atk.wind, "charge holds anticipation");
button(7, false);
advancePlayer(20);
check(P.atk.released && P.atk.t > P.atk.wind, "release into strike");
rest();
button(7);
advancePlayer(128);
check(P.atk?.charge === 1 && P.atk.t > P.atk.wind, "auto release");
button(7, false);
rest();
console.log("Attack variants and charge passed");
