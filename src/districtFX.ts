import { clip, sample } from "./motion";
import { signature } from "./worldFX";
import type { Brawl } from "./brawl";
import { styles } from "./duel";

// Drive effects from match time so they freeze with the fight.
export function districtFX(
  ctx: CanvasRenderingContext2D,
  q: Brawl,
  unit: number,
  sx: (x: number) => number,
  sy: (y: number, z: number) => number,
  detail: number,
  angles: Float32Array,
) {
  const { width: w, height: h } = ctx.canvas;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (detail) {
    ctx.lineWidth = Math.max(0.65, h * 0.0012);
    const id = q.stage!.id;
    ctx.strokeStyle = [
      "#adceff32",
      "#ffe39c65",
      "#ffaece89",
      "#ff8d27b5",
      "#dcfaffb8",
      "#bcff4787",
    ][id - 5];
    ctx.beginPath();
    const weather = 0.61 + 0.38 * Math.sin(q.elapsed * 0.29 + id);
    const drops = Math.round((detail === 2 ? 182 : 86) * weather);
    for (let j = 0; j < drops; j++) {
      const t = q.elapsed * (0.71 + (j % 7) * 0.073);
      const y = ((j * 0.618 + t) % 1) * h,
        x = ((j * 0.73113 + 10 - t * 0.037) % 1) * w;
      if (id !== 5) {
        const a = x + Math.sin(t * 1.8 + j) * w * 0.014,
          b = h * ((j * 0.618 + t * (id === 8 ? -0.31 : 0.19) + 100) % 1);
        ctx.moveTo(a, b);
        ctx.lineTo(
          a + Math.sin(j + t) * h * 0.005,
          b + (id === 8 ? -1 : 1) * h * (id === 9 ? 0.004 : 0.009),
        );
        continue;
      }
      ctx.moveTo(x, y);
      ctx.lineTo(x - 0.0013 * w, y + h * (0.012 + 0.003 * (j % 5)));
    }
    ctx.stroke();
  }
  for (const f of q.visibleFighters) {
    const color = styles[f.hero].color;
    ctx.save();
    ctx.translate(sx(f.x), sy(f.y, f.z));
    ctx.scale(unit, unit);
    if (f.land > 0 || (f.performance === "wallHit" && f.beat > 0)) {
      const wall = f.land <= 0,
        t = wall ? 1 - Math.min(1, f.beat / 0.34) : 1 - f.land / 0.17;
      ctx.save();
      if (wall) ctx.translate(-Math.sign(f.vx), -1.45);
      ctx.globalAlpha = (1 - t) * 0.78;
      ctx.strokeStyle = wall ? "#ffb137" : "#80dfff";
      ctx.lineWidth = 0.058;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.83 + 1.55 * t, 0.34 + 0.47 * t, 0, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      for (let j = 0; j < (detail ? 16 : 6); j++) {
        const a = j * 2.4,
          r = 0.57 + (1 + (j % 4) * 0.5) * t;
        const x = Math.cos(a) * r,
          y =
            Math.sin(a) * r * 0.43 - 4 * t * (1 - t) * (0.37 + (j % 3) * 0.22);
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * 0.15, y - 0.13);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (f.punch >= 0) {
      // Trace the same baked tip as collision detection. Project each sample
      // through the character yaw so sweeps stay low and rising blows climb.
      const [start, duration, rows] = clip(f);
      const frame = f.punch * 60,
        end = start + duration;
      if (frame < end + 4 && frame > 0) {
        const angle = (angles[q.fighters.indexOf(f)] * Math.PI) / 180;
        const dx = Math.cos(angle) * f.dir * f.size,
          dz = -Math.sin(angle) * f.dir * f.size;
        const n = rows[0].length;
        const tip = (time: number) => {
          const value = sample(f, time);
          const reach = value(n - 2);
          return [
            reach * dx,
            (sy(f.y + value(n - 1) * f.size, f.z + reach * dz) - sy(f.y, f.z)) /
              unit,
          ];
        };
        const head = Math.min(end, frame),
          tail = Math.max(0, frame - 6);
        const [x, y] = tip(head);
        const [mx, my] = tip((head + tail) * 0.5);
        const [tx, ty] = tip(tail);
        const alpha = Math.min(
          1,
          frame / Math.max(1, start),
          (end + 4 - frame) / 4,
        );
        const power = (f.smash ? 0.4 : 0) + 1;
        ctx.save();
        ctx.lineCap = "round";
        if (detail) {
          ctx.shadowBlur = unit * 0.32;
          ctx.shadowColor = color;
        }
        for (const i of detail ? [0, 1, 2] : [0, 2]) {
          ctx.globalAlpha = alpha * [0.26, 0.68, 0.92][i];
          ctx.lineWidth = power * [0.52, 0.24, 0.074][i];
          ctx.strokeStyle = i === 2 ? "#fff9dc" : color;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.quadraticCurveTo(
            2 * mx - 0.5 * (tx + x),
            2 * my - 0.5 * (ty + y),
            x,
            y,
          );
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
        if (frame >= start && frame <= end) {
          ctx.translate(x, y);
          ctx.rotate(Math.atan2(y - my, x - mx));
          ctx.strokeStyle = color;
          ctx.lineWidth = 0.068;
          ctx.beginPath();
          ctx.ellipse(-0.15, 0, 0.49 * power, 0.64 * power, 0, -1.52, 1.52);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    if (f.storm > 0 && f.storm < 1.1) {
      const t = f.storm / 1.1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.12;
      ctx.globalAlpha = Math.sin(t * Math.PI);
      signature(ctx, f.hero, t, color);
      for (let j = 0; j < 3; j++) {
        ctx.beginPath();
        ctx.ellipse(
          0,
          -0.1 - j * 0.12,
          1 + t * 4 + j * 0.38,
          0.6 + t * 2,
          0,
          t * 7 + j * 2,
          t * 7 + j * 2 + 4.6,
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}
