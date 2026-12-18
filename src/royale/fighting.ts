import { clip } from "../motion.ts";
import { styles } from "../duel.ts";
import { dist, type Tile } from "./map.ts";
import type { Actor, Royale } from "./game.ts";

// Initiative, spacing, defensive choices and confirmed strings differ by hero.
export const tactics = [
  {
    moves: ["jab", "rush", "finish"],
    range: 3.55,
    guard: 0.05,
    dodge: 0.23,
    dash: 2.4,
    air: 0.09,
    crowd: 0.7,
    wounded: 1.7,
    retreat: 0.42,
  },
  {
    moves: ["cross", "upper", "smash"],
    range: 3.55,
    guard: 0.22,
    dodge: 0.04,
    dash: 1.5,
    air: 0.04,
    crowd: 0.06,
    wounded: 0.65,
    retreat: 0.23,
  },
  {
    moves: ["sweep", "heel", "finish"],
    range: 3.65,
    guard: 0.08,
    dodge: 0.2,
    dash: 2,
    air: 0.57,
    crowd: 0.36,
    wounded: 1,
    retreat: 0.4,
  },
  {
    moves: ["jab", "cross", "upper"],
    range: 3.7,
    guard: 0.29,
    dodge: 0.05,
    dash: 1.25,
    air: 0.06,
    crowd: 0.58,
    wounded: 0.85,
    retreat: 0.46,
  },
  {
    moves: ["rush", "sweep", "smash"],
    range: 3.8,
    guard: 0.1,
    dodge: 0.18,
    dash: 1.75,
    air: 0.13,
    crowd: 0.04,
    wounded: 1.35,
    retreat: 0.2,
  },
];
export type Beat = {
  at: number;
  by: number;
  to: number;
  label: string;
  score: number;
  heavy: boolean;
};
export function record(
  q: Royale,
  a: Actor,
  b: Actor,
  label: string,
  score: number,
  heavy = true,
) {
  const beat = { at: q.elapsed, by: a.id, to: b.id, label, score, heavy };
  q.beats.push(beat);
  if (!q.best || score > q.best.score) q.best = beat;
}
function free(q: Royale, t: Tile, a: Actor) {
  return (
    !q.map.crates.some((c) => c.tile === t && c.hp > 0) &&
    !q.fighters.some(
      (v) => v !== a && v.hp && (v.tile === t || v.edge?.to === t),
    )
  );
}
export function react(q: Royale, a: Actor, live: Actor[]) {
  if (
    a.guard ||
    a.roll > 0 ||
    a.edge ||
    a.punch >= 0 ||
    a.storm >= 0 ||
    a.hitAt >= 0 ||
    a.defenseCD > 0 ||
    !a.ground
  )
    return;
  const threat = live.find(
    (v) =>
      v.victim === a &&
      v.hitAt > q.elapsed &&
      v.hitAt - q.elapsed <= 0.18 &&
      q.map.visible(v, a),
  );
  if (!threat || threat.hitAt === a.readAt) return;
  a.readAt = threat.hitAt;
  const p = tactics[a.hero],
    r = q.random();
  if (r >= p.guard + p.dodge) return;
  a.heading = Math.atan2(threat.x - a.x, threat.z - a.z);
  a.defenseCD = 2.1;
  if (r >= p.guard) {
    const exit = a.tile.links
      .filter(
        (e) =>
          e.kind === "walk" &&
          free(q, e.to, a) &&
          Math.hypot(e.to.x, e.to.z) < q.radius,
      )
      .sort((p, r) => dist(r.to, threat) - dist(p.to, threat))[0];
    if (exit) {
      a.plan = [exit];
      a.roll = 0.32;
      a.dash = 0.085;
      a.think = 0.34;
      a.evading = true;
      q.effect(a, "dodge", "#62fcff");
      return;
    }
  }
  a.guard = true;
  a.blockUntil = threat.hitAt + 0.12;
  a.vx = 0;
}
export function strike(
  q: Royale,
  a: Actor,
  b: Actor,
  counter = false,
  power?: boolean,
) {
  const p = tactics[a.hero];
  const chain =
    q.elapsed - a.lastStrike < 1.4 && a.connected && a.victim === b && !counter;
  a.cadence = chain ? (a.cadence + 1) % 3 : 0;
  a.connected = false;
  a.victim = b;
  a.heading = Math.atan2(b.x - a.x, b.z - a.z);
  a.vx = 0;
  a.guard = false;
  a.evading = false;
  if (a.energy >= 100 && !counter && power !== false) {
    a.energy = 0;
    a.storm = 0;
    a.hitAt = q.elapsed + 0.65;
    a.lockout = 1.5;
    q.effect(a, "charge", styles[a.hero].color);
    return;
  }
  a.action = counter ? "counter" : p.moves[a.cadence];
  if (
    !counter &&
    (power === undefined ? a.cadence < 2 && q.random() < p.air : a.leap > 0)
  ) {
    a.action = a.hero === 2 && chain ? "dive" : "air";
    if (!a.leap) a.leap = 0.46;
    a.ground = false;
  }
  a.punch = 0;
  a.lastStrike = q.elapsed;
  const [start, active, frames] = clip(a);
  a.strikeLength = frames.length / 60;
  a.hitAt = q.elapsed + (start + active * 0.5) / 60;
  a.lockout = Math.max(
    a.strikeLength + 0.08,
    ((a.cadence === 2 ? 1.25 : 0.68) + q.random() * 0.29) / styles[a.hero].pace,
  );
}
export function defend(q: Royale, a: Actor, b: Actor, power: boolean) {
  if (b.roll > 0.065) {
    q.effect(b, "miss", "#8efaff");
    return true;
  }
  if (!b.guard) return false;
  const incoming = Math.atan2(a.x - b.x, a.z - b.z);
  if (Math.cos(incoming - b.heading) < 0.25) return false;
  b.guard = false;
  b.energy = Math.min(100, b.energy + 14);
  q.effect(b, "block", "#91faff", a);
  if (power) {
    q.damage(b, styles[a.hero].damage * 0.38, a);
    return true;
  }
  if (a.hp && dist(a, b) < 3.95) {
    strike(q, b, a, true);
    a.lockout = Math.max(a.lockout, 0.42);
  }
  return true;
}
