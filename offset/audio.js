import { prefs } from "./input.js";
let context, noise;
export function enable() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    noise = context.createBuffer(
      1,
      context.sampleRate * 0.5,
      context.sampleRate,
    );
    let buf = noise.getChannelData(0);
    for (let i = 0; i < buf.length; i++) buf[i] = Math.random() * 2 - 1;
  }
  context.resume().catch(() => {});
}
export function tone(
  hz,
  end,
  len = 0.1,
  v = 0.07,
  delay = 0,
  pan = 0,
  grit = false,
) {
  if (!context || !prefs.volume) return;
  const t = context.currentTime + delay;
  const osc = grit ? context.createBufferSource() : context.createOscillator();
  const env = context.createGain(),
    lr = context.createStereoPanner();
  lr.pan.value = pan;
  let freq = osc.frequency;
  if (grit) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    freq = filter.frequency;
    osc.buffer = noise;
    osc.connect(filter).connect(env);
  } else osc.connect(env);
  freq.setValueAtTime(hz, t);
  freq.exponentialRampToValueAtTime(end, t + len);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(
    Math.max(0.0002, v * prefs.volume),
    t + 0.003,
  );
  env.gain.exponentialRampToValueAtTime(0.0001, t + len);
  env.connect(lr).connect(context.destination);
  osc.start(t);
  osc.stop(t + len);
}
export function sound(e, w, p) {
  const a = w.players[e.id],
    x = a.x - p.x,
    z = a.z - p.z,
    d = Math.hypot(x, z);
  if (d > 40) return;
  const pan = (x * Math.cos(p.yaw) + z * Math.sin(p.yaw)) / (d || 1),
    v = a === p ? 0.29 : 0.16 / (1 + d * 0.17);
  if (e.type !== "shot") {
    tone(180, 930, 0.32, v, 0, pan);
    return;
  }
  tone([283, 484, 171][a.kit], 39, 0.15, v, 0, pan);
  tone(5800, 207, 0.19, v * 0.68, 0, pan, true);
  tone(130, 35, 0.25, v * 0.55, 0.038, pan);
  if (e.hit === p.id) tone(70, 28, 0.29, 0.32);
  if (a === p && e.hit != null) {
    tone(e.crit ? 1800 : 980, 520, 0.087, 0.12, 0.044);
    if (e.break) tone(3800, 270, 0.29, 0.17, 0.026, 0, true);
    if (e.kill)
      for (let j = 0; j < 3; j++)
        tone(520 + j * 210, 600 + j * 210, 0.16, 0.12, 0.06 * j + 0.11);
  }
}

const gait = new Float32Array(8);
export function footsteps(w, p, dt) {
  for (const q of w.players) {
    if (q === p || !q.alive || !q.ground || q.low) continue;
    const dx = q.x - p.x,
      dz = q.z - p.z,
      d = Math.hypot(dx, dz);
    if (d > 17) continue;
    gait[q.id] += dt * Math.hypot(q.vx, q.vz);
    if (gait[q.id] > 2.17) {
      gait[q.id] = 0;
      const pan = (dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw)) / (d || 1);
      const v = (q.team === p.team ? 0.045 : 0.15) / (1 + d * 0.27);
      tone(145, 48, 0.103, v, 0, pan);
      tone(1500, 230, 0.095, v * 0.64, 0.008, pan, true);
    }
  }
}
