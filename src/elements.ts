import type { Brawl } from "./brawl";
import { styles } from "./duel";
import { clamp } from "./sim";

type Ember = { x: number; y: number; z: number; time: number };
const traces = new WeakMap<Brawl, Ember[]>();
const tau = Math.PI * 2;

// One projection for all arenas. Render secondary effects only while the
// corresponding move is active and use match time for hit-stop and replays.
export function elements(
  c: CanvasRenderingContext2D,
  q: Brawl,
  u: number,
  sx: (x: number) => number,
  sy: (y: number, z: number) => number,
  detail: number,
) {
  let embers = traces.get(q);
  if (!embers) {
    embers = [];
    traces.set(q, embers);
  }
  const t = q.elapsed;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  for (const f of q.visibleFighters) {
    const px = sx(f.x),
      py = sy(f.y, f.z);
    if (
      px < -u * 4 ||
      px > c.canvas.width + u * 4 ||
      py < -u * 4 ||
      py > c.canvas.height + u * 7
    )
      continue;
    const hit = f.flash >= 0 ? clamp(1 - f.flash / 0.31) * f.contactForce : 0;
    const burst =
      f.storm >= 0 && f.storm < 1.1 ? Math.sin((Math.PI * f.storm) / 1.1) : 0;
    const charge = clamp(f.percent / 140);
    const power = Math.max(hit, burst);
    const color = styles[f.hero].color;
    const pace = Math.hypot(f.vx, f.vz);
    c.setTransform(u, 0, 0, u, px, py);
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = 0.054;
    if (detail && charge > 0.43) {
      c.globalAlpha = (charge - 0.38) * 0.79;
      for (let j = 0; j < 4; j++) {
        const p = (t * 1.84 + j * 0.247) % 1;
        c.fillRect(
          Math.cos(j * 43 + t * 3) * 1.29,
          -0.63 - 2.61 * p,
          0.056,
          0.13 * (1 - p),
        );
      }
    }
    if (f.hero === 4 && f.ground && (pace > 6 || power > 0.42) && detail) {
      if (
        !embers.some(
          (e) =>
            t - e.time < 0.065 &&
            Math.abs(e.x - f.x) + Math.abs(e.z - f.z) < 1.4,
        )
      )
        embers.push({ x: f.x, y: f.y, z: f.z, time: t });
    }
    if (f.hero === 2 && (!f.ground || pace > 6 || power)) {
      c.globalAlpha = 0.27 + 0.41 * power;
      for (let j = 0; j < (detail ? 3 : 1); j++) {
        const a = t * 8 + j * 2.06;
        c.beginPath();
        c.ellipse(
          0,
          -0.42 - j * 0.57,
          1.46 + power,
          0.32 + 0.13 * j,
          -f.dir * 0.24,
          a,
          a + 3.9,
        );
        c.stroke();
      }
    }
    if (f.hero === 1 && (power || charge > 0.45)) {
      c.globalAlpha = 0.28 * charge + 0.47 * power;
      c.lineWidth = 0.08;
      c.beginPath();
      for (let i = 0; i <= 22; i++) {
        const a = (i * tau) / 22,
          r = 1.52 + Math.sin(i * 3.42 + t * 11) * 0.12 + power * 0.56;
        c.lineTo(Math.cos(a) * r, -1.89 + 1.23 * Math.sin(a) * r);
      }
      c.stroke();
    }
    if (!power) continue;
    const x = hit ? sx(f.ix) : px,
      y = hit ? sy(f.iy, f.impactZ) : py - u * 1.62;
    c.setTransform(u, 0, 0, u, x, y);
    c.globalAlpha = power * 0.86;
    if (f.hero === 0) {
      for (let j = 0; j < (detail ? 5 : 2); j++) {
        const a = j * 2.4 + t * 3;
        c.beginPath();
        c.moveTo(0, 0);
        for (let k = 1; k < 8; k++) {
          const span = (0.27 + 0.23 * power) * k,
            noise = 0.24 * Math.sin(k * 4 + j * 7 + Math.floor(t * 24));
          c.lineTo(
            span * Math.cos(a) - noise * Math.sin(a),
            span * Math.sin(a) + noise * Math.cos(a),
          );
        }
        c.stroke();
      }
    } else if (f.hero === 3) {
      for (let i = 0; i < 3; i++) {
        const r = 0.3 + 2.32 * (1 - power) + 0.28 * i;
        c.lineWidth = 0.038 + i * 0.021;
        c.beginPath();
        c.ellipse(0, 0, r, r * 0.54, t * 4 + i, 0, tau);
        c.stroke();
      }
    } else if (f.hero === 1 || f.hero === 4) {
      c.setTransform(u, 0, 0, u, px, py);
      for (let i = 0; i < (detail ? 13 : 5); i++) {
        const a = i * 2.4,
          r = (1 - power) * 3.67;
        const dx = r * Math.cos(a),
          dy = r * 0.47 * Math.sin(a);
        c.beginPath();
        c.moveTo(dx * 0.4, dy * 0.4);
        c.lineTo(dx * 0.68 - 0.09, dy * 0.71);
        c.lineTo(dx, dy - (f.hero === 4 ? power * 1.65 : 0));
        c.stroke();
      }
    }
  }
  while (
    embers.length &&
    (t - embers[0].time > 0.66 || embers.length > 32 || embers[0].time > t)
  )
    embers.shift();
  if (detail)
    for (const e of embers) {
      const p = clamp((t - e.time) / 0.66);
      c.setTransform(u, 0, 0, u, sx(e.x), sy(e.y, e.z));
      c.globalAlpha = 0.77 * (1 - p);
      c.fillStyle = "#ff490f";
      c.beginPath();
      c.ellipse(0, 0, 0.47, 0.16, 0, 0, tau);
      c.fill();
      c.fillStyle = "#ffd452";
      c.fillRect(Math.cos(e.x + t * 5) * 0.22, -0.22 - p * 0.91, 0.09, 0.24);
    }
  c.restore();
}
