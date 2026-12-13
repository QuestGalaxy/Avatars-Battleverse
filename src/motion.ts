import { bank } from "./baked.ts";
import { clamp, type Sim } from "./sim.ts";
export const attacks = Object.keys(bank[0]).slice(0, 31);
export function clip(f: Sim) {
  return bank[f.hero]?.[f.action];
}
export function sample(f: Sim, frame: number) {
  const rows = clip(f)[2],
    t = clamp(frame, 0, rows.length - 1),
    i = Math.floor(t),
    a = rows[i],
    b = rows[Math.min(i + 1, rows.length - 1)];
  return (k: number) => (a[k] + (b[k] - a[k]) * (t - i)) * 0.001;
}
export function tip(f: Sim) {
  const [start, length, rows] = clip(f),
    frame = f.punch * 60;
  if (frame < start - 1e-5 || frame >= start + length) return null;
  const value = sample(f, frame),
    n = rows[0].length;
  return [f.x + f.dir * value(n - 2), f.y + value(n - 1)];
}
export function layer(g: Sim): [string, number] {
  if (g.preview) return [g.preview, g.phase];
  if (g.beat) return [g.performance, 1 - g.beat / g.span];
  if (g.result) return [g.result > 0 ? "podium" : "stumble", clamp(g.phase)];
  if (g.hang) return ["hang", g.t % 1];
  if (g.tech) return ["tech", 1 - g.tech / 0.3];
  if (g.recovery) return ["rescue", 1 - g.recovery / 0.43];
  if (g.kickoff) return ["wall", 1 - g.kickoff / 0.28];
  if (g.hurt) return ["hurt", 1 - g.hurt / (g.launched ? 0.49 : 0.27)];
  if (g.roll) return [g.airRoll ? "airDodge" : "roll", 1 - g.roll / 0.32];
  if (g.guard) return ["guard", (g.t * 2) % 1];
  if (g.windup) return ["charge", g.windup * 0.57];
  if (g.storm >= 0) return ["cast", g.storm / 1.41];
  if (g.dash) return ["dash", 1 - g.dash / 0.132];
  if (g.brake) return ["plant", 1 - g.brake / 0.2];
  if (!g.ground)
    return g.vy > 0 ? ["spring", 1 - g.vy / 17] : ["fall", -g.vy / 19];
  if (g.land) return ["land", 1 - g.land / 0.17];
  if (Math.abs(g.vx) > 0.4)
    return [
      Math.abs(g.vx) > 5 ? "surfrun" : "signatureWalk",
      (g.walk / (2 * Math.PI)) % 1,
    ];
  return ["readyBreath", (g.t / [1.26, 0.79, 1.47, 1.7, 1.03][g.hero]) % 1];
}
