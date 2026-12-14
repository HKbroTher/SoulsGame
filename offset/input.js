export const actions = {
  up: ["前进", "KeyW"],
  left: ["向左", "KeyA"],
  down: ["后退", "KeyS"],
  right: ["向右", "KeyD"],
  fire: ["射击", "Mouse0", 7],
  ads: ["瞄准", "Mouse2", 6],
  jump: ["跳跃 / 攀越", "Space", 0],
  duck: ["蹲伏 / 滑铲", "KeyC", 1],
  run: ["疾跑", "ShiftLeft", 10],
  reload: ["换弹", "KeyR", 2],
  swap: ["切换武器", "KeyE", 3],
  skill: ["战术技能", "KeyQ", 4],
  score: ["计分板", "Tab", 8],
  ping: ["队伍标记", "Mouse1", 5],
};
export const padNames = [
  "A / ×",
  "B / ○",
  "X / □",
  "Y / △",
  "LB",
  "RB",
  "LT",
  "RT",
  "View",
  "Menu",
  "L3",
  "R3",
  "↑",
  "↓",
  "←",
  "→",
  "Home",
];
export const keyName = (code) =>
  ({
    Mouse0: "左键",
    Mouse1: "中键",
    Mouse2: "右键",
    Mouse3: "侧键 1",
    Mouse4: "侧键 2",
    Space: "空格",
    ShiftLeft: "L Shift",
    ShiftRight: "R Shift",
    ControlLeft: "L Ctrl",
    ControlRight: "R Ctrl",
  })[code] || code.replace(/^(Key|Digit)/, "");
export const defaults = () => ({
  keys: structuredClone(actions),
  mouse: 1,
  stick: 1,
  assist: 0.7,
  adsScale: 1,
  deadzone: 0.15,
  response: 0.45,
  volume: 0.55,
  fov: 84,
  invert: false,
  auto: false,
});
export const prefs = defaults();
try {
  const old = JSON.parse(localStorage.offset2);
  if (old) {
    Object.assign(prefs, old, { keys: { ...prefs.keys, ...old.keys } });
  }
} catch {}
export function save() {
  try {
    localStorage.offset2 = JSON.stringify(prefs);
  } catch {}
}
export function bind(name, slot, value) {
  const conflict = Object.values(prefs.keys).find((row) => row[slot] === value);
  if (conflict) conflict[slot] = prefs.keys[name][slot];
  prefs.keys[name][slot] = value;
  save();
}
export function axes(x = 0, y = 0) {
  const n = Math.hypot(x, y);
  if (n <= prefs.deadzone) return [0, 0];
  const a = Math.min(1, (n - prefs.deadzone) / (1 - prefs.deadzone)) / n;
  return [x * a, y * a];
}
