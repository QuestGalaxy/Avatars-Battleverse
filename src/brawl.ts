import { Duel, Fighter } from "./duel.ts";
import { Stage } from "./stage.ts";
import { step } from "./sim.ts";
import { stepField } from "./schools.ts";
export const rules = ["Last Standing", "Team Battle", "KO Rush"];
export type Settings = {
  mode: number;
  count: number;
  hero: number;
  arena: number;
  level: number;
  live: boolean;
};
export function lineup({ count, hero }: Settings) {
  return Array.from({ length: count }, (_, i) => (hero + i) % 5);
}
export class Brawl extends Duel {
  readonly fighters: Fighter[];
  readonly brains: Duel[];
  readonly kos: number[];
  readonly lastHit = new Map<Fighter, { by: number; at: number }>();
  readonly width: number;
  readonly settings: Settings;
  countdown = 2;
  top = -1;
  get timed() {
    return this.settings.mode === 2;
  }
  get teams() {
    return this.settings.mode === 1;
  }
  get visibleFighters() {
    return this.fighters.filter((f) => f.lives > 0);
  }
  side(i: number) {
    return this.teams ? i % 2 : i;
  }
  constructor(s: Settings, random = Math.random) {
    const ids = lineup(s);
    super(ids[0], ids[1], s.level, random);
    if (
      s.count < 2 ||
      s.count > 8 ||
      !Number.isInteger(s.count) ||
      !rules[s.mode] ||
      (s.mode === 1 && (s.count % 2 || s.count < 4))
    )
      throw Error("Invalid lineup");
    this.settings = { ...s };
    this.time = this.timed ? 60 : 120;
    this.width = 1 + Math.max(0, s.count - 3) * 0.155;
    this.stage = new Stage(s.arena, s.live, this.width);
    this.fighters = ids.map((id, i) =>
      i === 0 ? this.player : i === 1 ? this.cpu : new Fighter(id, -1),
    );
    this.kos = ids.map(() => 0);
    this.brains = this.fighters.map((f, i) => {
      const brain = new Duel(s.hero, f.hero, s.level, random);
      brain.cpu = f;
      brain.stage = this.stage;
      brain.decision = 0.17 + 0.39 * random();
      brain.powerDelay = 2 + random() * 4;
      f.arenaWidth = this.width;
      f.bounds = [-9.75 * this.width - 3, 8.67 * this.width + 3];
      f.lives = this.timed ? 1 : 2;
      const slot = i % 2 === 0 ? i / 2 : s.count - 1 - (i - 1) / 2;
      f.x =
        (slot / (s.count - 1) - 0.5) *
          Math.min(13 * this.width, 4.9 * (s.count - 1)) -
        0.54 * this.width;
      f.dir = f.face = f.x < 0 ? 1 : -1;
      f.terrain = f.surfaces = this.stage!.surfaces;
      return brain;
    });
    this.aimAll();
  }
  private aimAll() {
    for (const [i, f] of this.fighters.entries()) {
      if (!f.lives) continue;
      const busy = f.punch >= 0 || f.storm >= 0 || f.grapple || f.windup;
      const previous = f.rival;
      let best = Infinity;
      for (const [j, v] of this.fighters.entries()) {
        if (!v.lives || this.side(i) === this.side(j)) continue;
        const cost =
          Math.hypot(f.x - v.x, (f.y - v.y) * 1.35) +
          (v.safe ? 4 : 0) -
          (v === previous ? (busy ? 100 : 0.52) : 0);
        if (cost < best) {
          f.rival = v;
          best = cost;
        }
      }
      f.tx = f.rival.x;
      f.ty = f.rival.y + 1.95;
      this.brains[i].player = f.rival;
    }
  }
  private finishMatch() {
    const sides = this.teams ? [0, 1] : this.fighters.map((_, i) => i);
    const scores = sides.map((side) =>
      this.fighters.reduce(
        (total, f, i) =>
          this.side(i) !== side
            ? total
            : total +
              (this.timed
                ? this.kos[i]
                : f.lives * 10000 - (f.lives ? Math.min(999, f.percent) : 0)),
        0,
      ),
    );
    const best = Math.max(...scores);
    this.top = scores.indexOf(best);
    const tie = scores.lastIndexOf(best) !== this.top;
    this.winner = scores[0] === best ? (tie ? 0 : 1) : -1;
    if (tie) this.top = -1;
    for (const [i, f] of this.fighters.entries()) {
      f.cancel();
      f.storm = f.flash = -1;
      f.result = this.side(i) === this.top ? 1 : 0;
    }
    if (this.winner) this.player.sound(this.winner === 1 ? "win" : "lose");
  }
  private eliminate(f: Fighter, i: number) {
    const hit = this.lastHit.get(f);
    if (hit && this.elapsed - hit.at < 6) this.kos[hit.by]++;
    else if (this.timed) this.kos[i]--;
    this.lastHit.delete(f);
    this.koX = f.x;
    this.koY = f.y;
    this.ko = 0.65;
    for (const other of this.fighters) if (other.rival === f) other.grapple = 0;
    if (this.timed) f.lives = 2;
    if (f.lives > 1) {
      super.ringOut(f);
      f.x =
        (((i * 3) % this.fighters.length) / (this.fighters.length - 1) - 0.5) *
        10 *
        this.width;
      f.y = 6;
      f.grapple = f.hang = 0;
      f.stick = f.vertical = 0;
    } else {
      f.lives = 0;
      f.cancel();
      f.grapple = 0;
      f.sound("ko");
    }
    this.announce(
      (i ? "P" + (i + 1) : "YOU") + (f.lives ? " · KO" : " · OUT"),
      0.84,
    );
  }
  override tick(axis: number, d = step) {
    if (this.winner !== null) {
      this.finish += d;
      for (const f of this.visibleFighters) f.t += d;
      return;
    }
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - d);
      if (!this.countdown) {
        this.announce("FIGHT!", 0.6);
        this.player.sound("fight");
      }
      return;
    }
    this.time = Math.max(0, this.time - d);
    if (!this.time) {
      this.finishMatch();
      return;
    }
    this.elapsed += d;
    this.slow = 0;
    this.banner -= d;
    this.ko = Math.max(0, this.ko - d);
    if (this.freeze > 0) {
      this.freeze -= d;
      return;
    }
    const all = this.fighters,
      alive = this.visibleFighters;
    this.stage!.step(d, alive);
    this.aimAll();
    for (const [i, f] of all.entries()) {
      if (!f.lives) continue;
      const held = alive.find((a) => a.grapple && a.rival === f);
      if (held) {
        f.rival = held;
        f.lock = 0.32;
      }
      const brain = this.brains[i];
      if (i && !held) {
        brain.elapsed = this.elapsed;
        brain.feintLock -= d;
        brain.think(d);
      }
      const input = i ? brain.axis : axis;
      f.stick = input;
      f.advance(input, d);
    }
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      if (!a.lives) continue;
      if (a.grapple) {
        this.grappleStep(a, i ? this.brains[i].axis : axis, d);
        if (!a.grapple) this.lastHit.set(a.rival, { by: i, at: this.elapsed });
      }
      for (let j = i + 1; j < all.length; j++)
        if (all[j].lives) this.separate(a, all[j], d);
    }
    for (const [i, a] of all.entries()) {
      if (!a.lives) continue;
      if (a.y < -3.55 || a.x < a.bounds[0] + 0.01 || a.x > a.bounds[1] - 0.01) {
        this.eliminate(a, i);
        continue;
      }
      if (
        a.ground &&
        !a.surfaces.some(
          ([l, r, y]) => a.x >= l && a.x <= r && Math.abs(a.y - y) < 0.01,
        )
      )
        a.ground = false;
    }
    if (
      !this.timed &&
      new Set(
        all.map((a, i) => (a.lives ? this.side(i) : -1)).filter((i) => i >= 0),
      ).size <= 1
    ) {
      this.finishMatch();
      return;
    }
    this.aimAll();
    for (const [i, a] of all.entries()) {
      if (!a.lives || a.grapple || a.rival.grapple) continue;
      const focus = a.rival;
      const record = (b: Fighter, before: number) => {
        if (b.percent > before)
          this.lastHit.set(b, { by: i, at: this.elapsed });
      };
      // Projectiles and punches can intersect a different enemy than the one the bot is tracking.
      const enemy = (v: Fighter, j: number) =>
        v.lives > 0 && this.side(j) !== this.side(i) && !v.grapple && !v.safe;
      if (a.mine || a.lava) {
        const x = a.mine ? a.mineX : a.lavaX;
        for (const [j, v] of all.entries())
          if (enemy(v, j) && Math.abs(v.x - x) < Math.abs(a.rival.x - x))
            a.rival = v;
        const trap = a.rival,
          before = trap.percent;
        this.traps(a, d);
        record(trap, before);
      }
      a.rival = focus;
      if (!a.connected && (a.punch >= 0 || a.storm >= 0)) {
        let point = this.target(a);
        if (!point)
          for (const [j, v] of all.entries()) {
            if (v === focus || !enemy(v, j)) continue;
            a.rival = v;
            point = this.target(a);
            if (point) break;
          }
        if (point) {
          const target = a.rival,
            before = target.percent;
          this.contact(a, point);
          record(target, before);
        }
      }
      a.rival = focus;
      if (a.field) {
        const p = a.field;
        let best = Infinity;
        for (const [j, v] of all.entries())
          if (enemy(v, j)) {
            const gap = Math.hypot(v.x - p.x, v.y + 1.23 - p.y);
            if (gap < best) {
              best = gap;
              a.rival = v;
            }
          }
        const target = a.rival,
          before = target.percent;
        stepField(a, d);
        record(target, before);
        a.rival = focus;
      }
    }
    // Group attacks resolve in real time so other fighters keep control.
    this.ultimate = undefined;
    this.slow = 0;
    this.freeze = Math.min(
      this.freeze,
      this.fighters.length > 4 ? 0.018 : 0.043,
    );
  }
}
