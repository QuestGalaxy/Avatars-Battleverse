import type { Brawl } from "./brawl.ts";
import type { Fighter } from "./duel.ts";
export const relics = [
  "Thunder Hammer",
  "Plasma Sword",
  "Gravity Orb",
  "Frost Cannon",
  "Rocket Boots",
  "Titan Potion",
  "Mirror Shield",
  "Black Hole",
  "Phoenix Feather",
  "Chaos Crystal",
];
export const traits = [
  "Heavy launches",
  "Fast strikes",
  "Pull nearby rivals",
  "Freeze on hit",
  "Boosted jumps",
  "Grow stronger",
  "Reflect a hit",
  "Gravity well",
  "Survive a fall",
  "Random relic",
];
export class Mayhem {
  next = 3;
  spawn = 0;
  drop?: {
    z?: number;
    lift?: number;
    x: number;
    y: number;
    floor: number;
    kind: number;
    age: number;
  };
  well?: { z?: number; x: number; y: number; life: number; side: number };
  step(q: Brawl, d: number) {
    const stage = q.stage!;
    if (!this.drop && q.elapsed >= this.next) {
      const lift = Math.floor(
        q.random() * (stage.plan ? 6 : stage.lifts.length),
      );
      const l = stage.lifts[lift];
      const x = this.spawn % 2 ? l.x : 0;
      const floor = this.spawn % 2 ? l.y : 0;
      this.drop = {
        z: this.spawn % 2 ? l.z : 0,
        lift: this.spawn % 2 ? lift : undefined,
        x,
        y: floor + 9,
        floor,
        kind: Math.floor(q.random() * 10),
        age: 0,
      };
      this.spawn++;
    }
    const p = this.drop;
    if (p) {
      if (p.lift !== undefined) {
        const island = stage.lifts[p.lift];
        if (island.hidden) {
          p.lift = undefined;
          p.floor = 0;
        } else {
          p.x = island.x;
          p.floor = island.y;
        }
      }
      p.age += d;
      p.y = Math.max(p.floor + 0.95, p.y - 6 * d);
      if (p.age > 10) {
        this.drop = undefined;
        this.next = q.elapsed + 1;
      }
    }
    const well = this.well;
    if (well && (well.life -= d) <= 0) this.well = undefined;
    for (const [i, f] of q.fighters.entries()) {
      if (!f.lives) continue;
      if (f.relicTime > 0 && (f.relicTime -= d) <= 0) f.relic = -1;
      if (
        p &&
        this.drop &&
        p.age > 1.36 &&
        Math.hypot(f.x - p.x, f.z - (p.z ?? 0), f.y + 1.4 - p.y) < 1.95
      ) {
        const k = p.kind === 9 ? Math.floor(q.random() * 9) : p.kind;
        f.relic = k;
        f.relicTime = k === 8 ? 24 : 10;
        if (k === 7)
          this.well = { z: f.z, x: f.x, y: f.y, life: 5, side: q.side(i) };
        f.sound("charge");
        q.announce(
          (i ? "P" + (i + 1) : "YOU") + " · " + relics[k].toUpperCase(),
          1.15,
        );
        this.drop = undefined;
        this.next = q.elapsed + 6;
      }
      if (f.relic === 4 && f.vy > 0 && !f.hurt) f.gravity *= 0.64;
      if (f.relic === 2)
        for (const [j, v] of q.fighters.entries()) {
          if (
            v.lives &&
            q.side(i) !== q.side(j) &&
            Math.hypot(v.x - f.x, v.y - f.y, v.z - f.z) < 8
          )
            v.vx += Math.sign(f.x - v.x) * 48 * d;
        }
      if (
        well &&
        q.side(i) !== well.side &&
        Math.hypot(well.x - f.x, well.y - f.y, (well.z ?? 0) - f.z) < 11
      ) {
        f.vx += Math.sign(well.x - f.x) * 89 * d;
        if (!f.ground) f.vy += Math.sign(well.y - f.y) * 23 * d;
      }
    }
  }
}
export function relicHit(a: Fighter, b: Fighter) {
  if (a.relic === 0) {
    b.vx *= 1.44;
    b.vy += 4;
    b.percent += 6;
    a.impact = 1.8;
  }
  if (a.relic === 3) b.ice = 0.41;
  if (a.size > 1) {
    b.vx *= a.size;
    b.percent += Math.ceil((a.size - 1) * 9);
  }
  if (b.relic === 6) {
    a.vx = -b.vx;
    a.vy = 6;
    a.lock = 0.23;
    a.percent += 9;
    b.vx *= 0.14;
    b.relic = -1;
    b.blockSpark = 0.25;
    b.sound("block");
  }
}
