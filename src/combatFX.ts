import type { Brawl } from "./brawl";
import { trajectory } from "./cargo";
import { clamp } from "./sim";

const tau = Math.PI * 2;
export function combatFX(
  c: CanvasRenderingContext2D,
  q: Brawl,
  u: number,
  sx: (v: number) => number,
  sy: (v: number, z: number) => number,
  reduced: boolean,
  detail: number,
) {
  const f = q.player;
  if (!f.lives || q.countdown || q.winner !== null) return;
  const { width: w, height: h } = c.canvas;
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  const held = q.cargo.find((item) => item.carrier === q.local);
  if (held) {
    const { path, target } = trajectory(q, held),
      end = path[path.length - 1];
    const color = target < 0 ? "#ffdf85" : "#83fff2";
    c.beginPath();
    for (const p of path) c.lineTo(sx(p.x), sy(p.y + 0.69, p.z));
    c.strokeStyle = "#080724af";
    c.lineWidth = 0.2 * u;
    c.stroke();
    c.setLineDash([u * 0.28, u * 0.25]);
    c.lineWidth = u * 0.095;
    c.strokeStyle = color;
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(sx(end.x), sy(end.y + 0.69, end.z), 0.42 * u, 0, tau);
    c.stroke();
    if (target >= 0) {
      const v = q.fighters[target];
      c.beginPath();
      c.ellipse(sx(v.x), sy(v.y + 0.12, v.z), u * 1.46, u * 0.66, 0, 0, tau);
      c.stroke();
    }
  }
  for (const p of q.cargo) {
    if (p.owner < 0 || q.side(p.owner) === q.side(q.local)) continue;
    const dx = f.x - p.x,
      dz = f.z - p.z,
      t = (dx * p.vx + dz * p.vz) / (p.vx * p.vx + p.vz * p.vz);
    const altitude = p.y + p.vy * t - 15 * t * t - f.y;
    if (
      !(t > 0 && t < 0.5) ||
      Math.hypot(dx - p.vx * t, dz - p.vz * t) > 1.4 * f.size ||
      altitude > 3.2 * f.size ||
      altitude < -1.4
    )
      continue;
    c.beginPath();
    c.arc(sx(p.x), sy(p.y + 0.69, p.z), u * 1.09, 0, tau);
    c.lineWidth = 0.1 * u;
    c.strokeStyle = t < 0.21 ? "#70ffdc" : "#ff9239";
    c.stroke();
  }
  // Mark the actual floor below a jump, including upper floors and moving decks.
  const floor = f.surfaces.find(
    ([a, b, y]) => f.x >= a && f.x <= b && f.y > y + 0.55,
  );
  if (floor && !f.ground && !f.hang && f.y - floor[2] > 0.75) {
    const x = sx(f.x),
      y = sy(floor[2] + 0.04, f.z);
    c.strokeStyle = "#68ebff";
    c.lineWidth = 0.074 * u;
    c.beginPath();
    c.ellipse(x, y, u * 0.94, u * 0.44, 0, 0, tau);
    c.stroke();
    c.globalAlpha = 0.48;
    c.setLineDash([0.15 * u, 0.21 * u]);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, sy(f.y, f.z));
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
  }
  // Directional trails follow horizontal and vertical velocity in screen space.
  if (!reduced)
    for (const v of q.fighters) {
      if (!v.lives || (!v.roll && !v.dash && !v.launched)) continue;
      const dx = v.vx * u,
        dy = sy(v.y + v.vy, v.z + v.vz) - sy(v.y, v.z);
      if (Math.hypot(dx, dy) < 7 * u) continue;
      c.save();
      c.translate(sx(v.x), sy(v.y + 1.56, v.z));
      c.rotate(Math.atan2(dy, dx));
      const len = Math.min(u * 4.7, Math.hypot(dx, dy) * 0.2);
      const gradient = c.createLinearGradient(-len, 0, 0, 0);
      gradient.addColorStop(0, "#90caff00");
      gradient.addColorStop(1, v.launched ? "#ff8a47c4" : "#6aefffab");
      c.fillStyle = gradient;
      for (let i = 0; i < (detail ? 5 : 3); i++) {
        const y = u * (i - 1) * 0.33;
        c.beginPath();
        c.moveTo(-len * (1 - (i % 2) * 0.34), y);
        c.lineTo(-0.45 * u, y - u * 0.08);
        c.lineTo(-0.48 * u, y + u * 0.08);
        c.fill();
      }
      c.restore();
    }
  // Show a route back to the nearest lip, including along the depth axis.
  if (f.outside && !f.ground && !f.hang && f.y < 2.8) {
    const x = f.x - q.stage!.center,
      z = f.z;
    const over = (Math.abs(x) + Math.abs(z) - q.width * 9.21) * 0.5;
    const dx = -Math.sign(x) * Math.min(Math.abs(x), over + 0.8);
    const dz = -Math.sign(z) * Math.min(Math.abs(z), over + 0.8);
    c.save();
    c.translate(sx(f.x), sy(f.y + 1.6, f.z));
    c.rotate(Math.atan2(sy(0, dz) - sy(0, 0), u * dx));
    c.scale(u, u);
    c.lineWidth = 0.15;
    for (const offset of [1.9, 2.43]) {
      c.beginPath();
      c.moveTo(offset, -0.49);
      c.lineTo(offset + 0.4, 0);
      c.lineTo(offset, 0.49);
      c.strokeStyle = "#ffb743";
      c.stroke();
    }
    c.restore();
  }
  const age = q.elapsed - f.runAt;
  if (age >= 0 && age < 0.93 && f.runHits >= 2) {
    const accent = f.runHits >= 4 ? "#ff9857" : "#65faff";
    const s = h * 0.056;
    c.translate(w * 0.056, h * 0.285);
    const pop = reduced ? 1 : 1 + 0.16 * (1 - clamp(age / 0.14)) ** 2;
    c.scale(s * pop, s * pop);
    c.globalAlpha = reduced ? 1 : clamp((0.93 - age) * 6);
    c.fillStyle = "#0c0b29de";
    c.beginPath();
    c.moveTo(-0.35, -0.96);
    c.lineTo(4.35, -0.96);
    c.lineTo(3.78, 0.59);
    c.lineTo(-0.72, 0.59);
    c.fill();
    c.fillStyle = accent;
    c.fillRect(-0.66, 0.62, 4.42 * (1 - age / 0.93), 0.075);
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    c.font = "italic 900 1.18px Montserrat,Arial";
    c.fillText(String(f.runHits), -0.29, 0.03, 1.32);
    c.fillStyle = "white";
    c.font = "italic 900 .64px Montserrat,Arial";
    c.fillText("HITS", 1.18, -0.23);
    c.fillStyle = accent;
    c.font = "700 .53px 'Barlow Condensed',Arial";
    c.fillText(Math.round(f.runDamage) + "% DAMAGE", 0.12, 0.47, 3.48);
  }
  c.restore();
}
