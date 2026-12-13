import type { Fighter } from "./duel";
import { clamp } from "./sim";
import { cue } from "./audio";

const casts = new WeakMap<
  Fighter,
  { time: number; phase: number; x: number; y: number; dir: number }
>();
const colors = ["#24deff", "#ff3270", "#53ffc9", "#8dabff", "#ff6526"];
// Simulation time preserves impact stops. The residue stays where the cast ended.
export function finisher(
  c: CanvasRenderingContext2D,
  f: Fighter,
  clock: number,
  x: (n: number) => number,
  y: (n: number) => number,
  u: number,
  featured: boolean,
  reduced: boolean,
  quality: number,
) {
  let state = casts.get(f);
  if (
    f.storm >= 0 &&
    (!state ||
      state.time > clock ||
      (clock - state.time > 1.5 && f.storm < 0.1))
  ) {
    state = { time: clock - f.storm, phase: 0, x: f.x, y: f.y, dir: f.dir };
    casts.set(f, state);
  }
  if (!state) return;
  if (f.storm >= 0) {
    state.time = clock - f.storm;
    state.x = f.x;
    state.y = f.y;
  }
  const age = clock - state.time;
  if (age > 2.24 || age < 0 || (f.storm < 0 && age < 1.36)) {
    casts.delete(f);
    return;
  }
  const id = f.hero;
  const phase = age < 0.43 ? 1 : age < 0.68 ? 2 : 3;
  if (phase > state.phase) {
    state.phase = phase;
    if (featured) cue(id, phase - 1);
  }
  const px = x(state.x),
    py = y(state.y + 2);
  if (
    reduced ||
    Math.abs(px - c.canvas.width / 2) > c.canvas.width / 2 + u * 10
  )
    return;
  const wind = clamp(age / 0.68),
    burst = clamp((age - 0.68) / 1.56),
    out = 1 - (1 - burst) ** 5;
  const opacity = (featured ? 1 : 0.46) * clamp(age * 6) * (1 - burst) ** 1.5;
  const ink = colors[id],
    tau = Math.PI * 2;
  c.save();
  c.translate(px, py);
  c.scale(u * state.dir, u);
  c.lineCap = "round";
  c.lineJoin = "round";
  const radius = 2 + wind + out * 3;
  const glow = c.createRadialGradient(0, 0, 0.7, 0, 0, radius);
  glow.addColorStop(0, ink + "00");
  glow.addColorStop(0.52, ink + "44");
  glow.addColorStop(1, ink + "00");
  c.globalAlpha = opacity;
  c.fillStyle = glow;
  c.fillRect(-radius, -radius, radius * 2, radius * 2);
  // Let the coil pass behind the face while keeping its two bright edges.
  function contour(color: string) {
    if (id !== 2 && id !== 0) return color;
    const ramp = c.createRadialGradient(0, -0.55, 0.48, 0, -0.55, 1.95);
    ramp.addColorStop(0, color + "13");
    ramp.addColorStop(0.55, color + "46");
    ramp.addColorStop(1, color);
    return ramp;
  }
  const outer = contour(ink),
    core = contour("#f4ffff");
  function trace(w: number, a = 1, solid = false) {
    c.globalAlpha = opacity * a * 0.65;
    c.strokeStyle = solid ? ink : outer;
    c.lineWidth = w * 3;
    c.stroke();
    c.globalAlpha = opacity * a;
    c.strokeStyle = solid ? "#f4ffff" : core;
    c.lineWidth = w;
    c.stroke();
  }
  if (id === 0) {
    c.save();
    c.scale(radius * 0.88, radius * 0.88);
    c.beginPath();
    c.moveTo(0, 0.93);
    for (const d of [-1, 1]) {
      if (d === 1) c.moveTo(0, 0.93);
      c.bezierCurveTo(1.9 * d, -0.44, 0.62 * d, -1.56, 0, -0.65);
    }
    trace(0.031, 0.92, true);
    c.restore();
    for (const dir of [-1, 1]) {
      c.beginPath();
      c.moveTo(dir * 1.3, 0);
      for (let j = 1; j <= 17; j++)
        c.lineTo(
          dir * (1.3 + j * (0.11 + out * 0.44)),
          Math.sin(j * 19.8 + age * 21) * 0.46 +
            Math.cos(j * 3 + age * 11) * 0.26,
        );
      trace(0.09);
    }
  } else if (id === 1) {
    for (let i = 0; i < 3; i++) {
      const r = 1.9 + wind * 0.52 + i * 0.5 + out * (3 + i);
      c.beginPath();
      for (let j = 0; j <= 72; j++) {
        const a = (tau * j) / 72 + age * (i % 2 ? -0.5 : 0.5),
          l = r * (j % 4 === 1 ? 1.15 : 1);
        c.lineTo(l * Math.cos(a), l * Math.sin(a) * 0.81);
      }
      trace(0.11 - i * 0.024, 1 - i * 0.21);
    }
  } else if (id === 2) {
    for (let i = 0; i < 9; i++) {
      const r = 1.22 + i * 0.22 + out * 2.2,
        a = age * 9 + i * 0.85;
      c.beginPath();
      for (let j = 0; j <= 24; j++) {
        const t = a + j * 0.19;
        c.lineTo(
          Math.cos(t) * r,
          2 - i * (0.58 + out * 0.46) - j * 0.03 + Math.sin(t) * 0.47,
        );
      }
      trace(0.066 + i * 0.005, 0.74);
    }
  } else if (id === 3) {
    for (let i = 0; i < 12; i++) {
      c.save();
      c.rotate((i * tau) / 12 + wind * 0.53);
      const r = 1.9 + out * 2,
        h = (i % 2 ? 1 : 1.75) * (wind + out);
      c.beginPath();
      c.moveTo(0, r);
      c.lineTo(0.29, r + 0.39);
      c.lineTo(0, r + h);
      c.lineTo(-0.29, r + 0.39);
      c.closePath();
      c.fillStyle = i % 2 ? "#60eaff" : "#637aff";
      c.globalAlpha = opacity * 0.68;
      c.fill();
      trace(0.044);
      c.beginPath();
      c.moveTo(0, r + h);
      c.lineTo(-0.09, r + 0.45);
      trace(0.027);
      c.restore();
    }
  } else {
    for (let i = -2; i <= 2; i++) {
      if (!i) continue;
      const t = clamp(wind * 1.28 - 0.13 * Math.abs(i));
      const width = Math.abs(i) === 1 ? 0.27 : 0.38;
      const tail = 4.7 - 1.51 * Math.sin(7 * age + i);
      c.save();
      c.translate(i * 2.45 + 4 * (1 - t), 1.6 - 11 * (1 - t));
      c.rotate(0.27 * Math.sign(i));
      if (burst < 0.3) {
        c.beginPath();
        c.moveTo(0, -tail);
        c.lineTo(width, 0);
        c.arc(0, 0, width, 0, Math.PI);
        c.closePath();
        c.fillStyle = "#ffd65a";
        c.globalAlpha = opacity * 0.72 * (1 - burst / 0.3);
        c.fill();
        trace(0.068, 0.83 * (1 - burst / 0.3));
      }
      c.restore();
    }
    if (burst > 0)
      for (let i = -5; i <= 5; i++) {
        const h = (3 + Math.cos(i * 4) * 1.2) * out;
        c.beginPath();
        c.moveTo(i * 0.9, 2);
        c.quadraticCurveTo(i, 2 - h, i * 1.54, 2 - h * 1.6);
        trace(0.18 - 0.018 * Math.abs(i));
      }
  }
  const count = featured && quality < 2 ? 32 : 12;
  for (let j = 0; j < count; j++) {
    const a = 2.4 * j + age * 0.43,
      d = radius * (0.6 + (j % 7) * 0.11);
    c.save();
    c.rotate(a);
    c.globalAlpha = opacity * (0.64 + 0.34 * Math.sin(age * 12 + j));
    c.fillStyle = j % 2 ? ink : "#fff";
    c.fillRect(d, 0, 0.16 + out * 0.62, 0.075);
    c.restore();
  }
  c.restore();
}
