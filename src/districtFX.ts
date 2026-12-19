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
    for (let j = 0; j < (detail === 2 ? 172 : 73); j++) {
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
    if (f.punch >= 0 && f.punch < 0.29) {
      const t = f.punch / 0.29;
      ctx.save();
      ctx.translate(0, -1.65);
      const dx = f.rival.x - f.x,
        dz = f.rival.z - f.z;
      const depth = (sy(f.y, f.z + dz) - sy(f.y, f.z)) / unit;
      if (Math.abs(dz) > 0.38)
        ctx.rotate(Math.atan2(depth * f.dir, Math.max(0.45, Math.abs(dx))));
      ctx.scale(f.dir, 1);
      ctx.translate(0.47, 0);
      ctx.rotate((t - 0.5) * 1.18 * (f.combo % 2 ? 1 : -1));
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.87;
      if (detail) {
        ctx.shadowBlur = unit * 0.54;
        ctx.shadowColor = color;
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0.4, -1.37);
      ctx.quadraticCurveTo(4, -0.48, 1.35, 1.31);
      ctx.quadraticCurveTo(3.34, -0.41, 0.4, -1.37);
      ctx.fill();
      ctx.restore();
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
