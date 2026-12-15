import timed from "./precision.json" with { type: "json" };
import { bank } from "./baked.ts";
import { clamp, type Sim } from "./sim.ts";
export const attacks = Object.keys(bank[0]).slice(0, 31);
const finishers = timed as unknown as typeof bank;
export function clip(f: Sim & { precision?: boolean }) {
  if (f.precision && finishers[f.hero]?.[f.action])
    return finishers[f.hero][f.action];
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
export function tip(f: Sim & { readonly size?: number }) {
  const [start, length, rows] = clip(f),
    frame = f.punch * 60;
  if (frame < start - 1e-5 || frame >= start + length) return null;
  const value = sample(f, frame),
    n = rows[0].length;
  const scale = f.size ?? 1;
  return [f.x + f.dir * value(n - 2) * scale, f.y + value(n - 1) * scale];
}
const beats: Record<string, string> = {
  chin: "shockHigh",
  rib: "shockBody",
  ankle: "shockLow",
  braceHit: "shieldSnap",
  plant: "slipBack",
  takeoff: "edgeKick",
  pivotStop: "airBank",
  airDodge: "airBreak",
};
export function layer(g: Sim): [string, number] {
  if (g.preview) return [g.preview, g.phase];
  if (g.beat) {
    const name =
      g.performance === "reelHeavy" && Math.abs(g.vx) > 15
        ? "spinOut"
        : (beats[g.performance] ?? g.performance);
    return [name, 1 - g.beat / g.span];
  }
  if (g.result) return [g.result > 0 ? "podium" : "stumble", clamp(g.phase)];
  if (g.hang) return ["hang", g.t % 1];
  if (g.tech)
    return [Math.abs(g.vx) > 2 ? "wakeRoll" : "tech", 1 - g.tech / 0.3];
  if (g.recovery) return ["rescue", 1 - g.recovery / 0.43];
  if (g.kickoff) return ["wall", 1 - g.kickoff / 0.28];
  if (g.hurt) return ["hurt", 1 - g.hurt / (g.launched ? 0.49 : 0.27)];
  if (g.roll) return [g.airRoll ? "airDodge" : "roll", 1 - g.roll / 0.32];
  if (g.guard) return ["guard", (g.t * 2) % 1];
  if (g.windup) return ["charge", g.windup * 0.57];
  if (g.storm >= 0) {
    // Align the release of each authored 192-frame action to the real hit tick.
    const release = [0.59, 0.58, 0.62, 0.56, 0.59][g.hero];
    return [
      "ultimate",
      g.storm < 0.68
        ? (release * g.storm) / 0.68
        : release + ((1 - release) * (g.storm - 0.68)) / 0.73,
    ];
  }
  if (g.dash) return ["dash", 1 - g.dash / 0.132];
  if (g.brake) return ["brakeHard", 1 - g.brake / 0.2];
  if (!g.ground) {
    if (g.vy < -15) return ["diveFast", clamp(-g.vy / 32)];
    if (Math.abs(g.vy) < 2.75) return ["apex", 0.5 - g.vy / 5.5];
    if (g.vy > 10)
      return [
        g.jumps === 2 ? "doubleRise" : "toeOff",
        clamp((17.5 - g.vy) / 7.5),
      ];
  }
  if (!g.ground)
    return g.vy > 0 ? ["spring", 1 - g.vy / 17] : ["fall", -g.vy / 19];
  if (g.land) return ["touchSoft", 1 - g.land / 0.17];
  if (
    Math.abs(g.vx) > 5 &&
    (g.hero === 0 ? g.element >= 3 : g.hero === 1 && g.element >= 0.75)
  )
    return ["chargeStep", 0.5 + 0.5 * Math.sin(g.walk)];
  if (Math.abs(g.vx) > 0.4)
    return [
      Math.abs(g.vx) > 5 ? "surfrun" : "signatureWalk",
      (g.walk / (2 * Math.PI)) % 1,
    ];
  return ["readyBreath", (g.t / [1.26, 0.79, 1.47, 1.7, 1.03][g.hero]) % 1];
}
