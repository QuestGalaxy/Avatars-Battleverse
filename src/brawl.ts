import { steer } from "./districtAI.ts";
import { isDistrict } from "./worlds.ts";
import { initialScenery, stepScenery, behindCover } from "./scenery.ts";
import { travel, section, wallContact } from "./neon.ts";
import { spawnCargo, stepCargo, interact, type Cargo } from "./cargo.ts";
import { Duel, Fighter } from "./duel.ts";
import { Stage } from "./stage.ts";
import { step } from "./sim.ts";
import { stepField } from "./schools.ts";
import { Mayhem, relicHit } from "./mayhem.ts";
export const rules = [
  "Last Standing",
  "Team Battle",
  "KO Rush",
  "Mayhem",
  "Giant Battle",
  "King of the Hill",
  "Sudden Death",
  "Boss Raid",
  "Tournament",
  "Survival",
];
export type Settings = {
  mode: number;
  count: number;
  hero: number;
  arena: number;
  level: number;
  live: boolean;
  size?: number;
  items?: boolean;
  props?: boolean;
  round?: number;
  party?: import("./party.ts").Party;
  humans?: number;
  picks?: number[];
  draw?: number[];
};
export function scaleArena(n: number, size = 2, arena = 0) {
  if (isDistrict(arena))
    return (1.86 + 0.077 * (n - 2)) * ([0.9, 0.96, 1, 1.18][size] ?? 1);
  const base = 1.65 + (n - 2) * 0.255;
  return Math.max(1.42, base * ([0.87, 1.11, 1.39, 1.79][size] ?? 1.39));
}
export function lineup({
  count,
  hero,
  mode,
  round = 0,
  draw,
  picks,
  party,
  humans,
}: Settings) {
  if (party)
    return Array.from(
      { length: count },
      (_, i) => party.seats[i]?.hero ?? (hero + i) % 5,
    );
  if (
    humans &&
    picks?.length === count &&
    picks.every((v) => Number.isInteger(v) && v >= 0 && v < 5)
  )
    return picks.slice();
  if (mode === 8 && draw) return draw.slice(0, 2);
  return Array.from(
    { length: count },
    (_, i) => (hero + i + (mode === 8 && i ? round : 0)) % 5,
  );
}
export class Brawl extends Duel {
  cargo: Cargo[] = [];
  scenery = initialScenery();
  readonly fighters: Fighter[];
  readonly brains: Duel[];
  dealt: number[];
  falls: number[];
  readonly kos: number[];
  readonly lastHit = new Map<Fighter, { by: number; at: number }>();
  readonly width: number;
  readonly settings: Settings;
  countdown = 2;
  local = 0;
  top = -1;
  mayhem?: Mayhem;
  hill = 0;
  control: number[];
  wave = 1;
  serial = 0;
  tactics = Array.from({ length: 8 }, () => ({
    until: 0,
    axis: 0,
    read: new Map<number, { last: string; hits: number; repeats: number }>(),
  }));

  highlight = 0;
  koZ = 0;
  knockout = -1;
  killer = -1;
  get raid() {
    return this.settings.mode === 7;
  }
  get survival() {
    return this.settings.mode === 9;
  }
  get king() {
    return this.settings.mode === 5;
  }
  get cup() {
    return this.settings.mode === 8;
  }
  private promoted?: number[];
  advanceDraw() {
    const draw =
      this.settings.draw ??
      [0, 1, 2, 3, 4, 2, 3, 1].map((id) => (this.settings.hero + id) % 5);
    if (!this.promoted) {
      this.promoted = [draw[0]];
      // Offscreen matches are resolved once. Replay and the results screen share this bracket.
      for (let i = 2; i < draw.length; i += 2)
        this.promoted.push(draw[i + Number(this.random() > 0.5)]);
    }
    return this.promoted;
  }
  get nextRound() {
    return this.cup && this.winner === 1 && (this.settings.round ?? 0) < 2;
  }
  get objective() {
    if (this.king)
      return this.visibleFighters.filter(
        (f) => Math.hypot(f.x - this.hill, f.z) < 3.3 && f.y < 3,
      ).length > 1
        ? "CONTESTED"
        : "HOLD THE BEACON";
    if (this.raid) return "BOSS · " + this.cpu.lives + " STOCKS";
    if (this.survival) return "WAVE " + this.wave;
    if (this.cup)
      return ["QUARTERFINAL", "SEMIFINAL", "FINAL"][this.settings.round ?? 0];
    return "";
  }
  get timed() {
    return this.settings.mode === 2 || this.king;
  }
  get teams() {
    return this.settings.mode === 1 || this.raid || this.survival;
  }
  get visibleFighters() {
    return this.fighters.filter((f) => f.lives > 0);
  }
  side(i: number) {
    if (this.raid) return Number(i === 1);
    if (this.survival) return Number(i !== 0);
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
      (s.mode === 8 && s.count !== 2) ||
      (s.mode === 1 && (s.count % 2 || s.count < 4))
    )
      throw Error("Invalid lineup");
    this.settings = { ...s };
    this.control = ids.map(() => 0);
    if (s.items || s.mode === 3) this.mayhem = new Mayhem();
    this.time = this.timed ? 60 : 120;
    this.width = scaleArena(s.count, s.size, s.arena);
    this.stage = new Stage(
      s.arena,
      s.live || s.mode === 3,
      this.width,
      s.count,
    );
    this.fighters = ids.map((id, i) =>
      i === 0 ? this.player : i === 1 ? this.cpu : new Fighter(id, -1),
    );
    this.dealt = ids.map(() => 0);
    this.falls = ids.map(() => 0);
    this.kos = ids.map(() => 0);
    this.brains = this.fighters.map((f, i) => {
      const brain = new Duel(s.hero, f.hero, s.level, random);
      brain.cpu = f;
      brain.stage = this.stage;
      brain.decision = 0.17 + 0.39 * random();
      brain.powerDelay = 2 + random() * 4;
      f.arenaWidth = this.width;
      f.bounds = [-9.75 * this.width - 3, 8.67 * this.width + 3];
      f.lives =
        this.timed || s.mode === 6 || (this.survival && i)
          ? 1
          : this.raid && i === 1
            ? s.count
            : 2;
      if (s.mode === 6) f.percent = 300;
      f.baseSize = this.raid && i === 1 ? 1.65 : s.mode === 4 ? 1.35 : 1;
      const start = this.stage!.spawn(i, s.count);
      f.neon = !!this.stage!.plan;
      f.z = start.z ?? 0;
      f.x = start.x;
      f.y = start.y;
      f.dir = f.face = f.x < 0 ? 1 : -1;
      f.terrain = f.surfaces = this.stage!.plan
        ? section(this.stage!.center, 9.21 * this.width, this.stage!.plan, f.z)
        : this.stage!.surfaces;
      return brain;
    });
    if (isDistrict(s.arena) || s.props || s.items || s.mode === 3) {
      this.cargo = spawnCargo(this);
      for (const f of this.fighters)
        f.cargoAction = (grab) => interact(this, f, grab);
    }
    this.aimAll();
  }
  credit(i: number, v: Fighter, damage: number) {
    if (damage <= 0) return;
    this.dealt[i] += damage;
    const f = this.fighters[i];
    if (f.neon) {
      const target = this.fighters.indexOf(v);
      const linked =
        f.runTarget === target &&
        this.elapsed - f.runAt < 0.93 &&
        this.lastHit.get(v)?.by === i;
      f.runHits = linked ? f.runHits + 1 : 1;
      f.runDamage = damage + (linked ? f.runDamage : 0);
      f.runAt = this.elapsed;
      f.runTarget = target;
      v.runHits = v.runDamage = 0;
      v.runTarget = -1;
    }
    this.lastHit.set(v, { by: i, at: this.elapsed });
  }
  private aimAll() {
    const assigned = new Map<Fighter, number>();
    const team = this.teams;
    for (const [i, f] of this.fighters.entries()) {
      if (!f.lives) continue;
      const busy = f.punch >= 0 || f.storm >= 0 || f.grapple || f.windup;
      const previous = f.rival;
      if (f.hitPause && previous.lives) continue;
      let best = Infinity;
      for (const [j, v] of this.fighters.entries()) {
        if (!v.lives || this.side(i) === this.side(j)) continue;
        // Split pressure, but let a nearby ally interrupt a punish.
        const rescue =
          team &&
          i &&
          v.rival &&
          v.rival.lives &&
          v.rival !== f &&
          v.rival.lock > 0 &&
          Math.abs(v.x - v.rival.x) < 3.6;
        const human =
          i < (this.settings.party?.seats.length ?? this.settings.humans ?? 1);
        const heading =
          f.neon && !busy && human && Math.hypot(f.stick, f.vertical) > 0.28
            ? ((v.x - f.x) * f.stick - (v.z - f.z) * f.vertical) /
              Math.max(0.1, Math.hypot(v.x - f.x, v.z - f.z))
            : 0;
        const cost =
          (f.neon && behindCover(this.stage!, f, v) ? 6 : 0) -
          heading * 1.9 +
          (i && !(human && f.neon) && !busy
            ? (assigned.get(v) ?? 0) * (team ? 3.6 : 2.35) - (rescue ? 2.1 : 0)
            : 0) +
          Math.hypot(f.x - v.x, (f.y - v.y) * 1.35, f.z - v.z) +
          (v.safe ? 4 : 0) -
          (v === previous ? (busy ? 100 : 0.52) : 0);
        if (cost < best) {
          f.rival = v;
          best = cost;
        }
      }
      assigned.set(f.rival, (assigned.get(f.rival) ?? 0) + 1);
      if (
        f.neon &&
        f.free &&
        !busy &&
        !f.guard &&
        Math.abs(f.stick) < 0.15 &&
        Math.hypot(f.rival.x - f.x, f.rival.z - f.z) < 5
      )
        f.faceTarget();
      f.tx = f.rival.x;
      f.ty = f.rival.y + 1.95;
      this.brains[i].player = f.rival;
    }
  }
  private stopPair(a: Fighter, b: Fighter) {
    if (this.freeze > 0) {
      const duration = Math.min(
        this.freeze,
        this.fighters.length > 4 ? 0.092 : 0.12,
      );
      a.hitPause = Math.max(a.hitPause, duration);
      b.hitPause = Math.max(b.hitPause, duration);
      a.stopLength = a.hitPause;
      b.stopLength = b.hitPause;
      this.freeze = 0;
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
                ? this.king
                  ? this.control[i]
                  : this.kos[i]
                : f.lives * 10000 - (f.lives ? Math.min(999, f.percent) : 0)),
        0,
      ),
    );
    const best = Math.max(...scores);
    this.top = scores.indexOf(best);
    const tie = scores.lastIndexOf(best) !== this.top;
    this.winner = scores[0] === best ? (tie ? 0 : 1) : -1;
    if (tie) this.top = -1;
    if (this.raid && !this.time && this.cpu.lives) {
      this.winner = -1;
      this.top = 1;
    }
    if (this.survival && this.player.lives) {
      this.winner = 1;
      this.top = 0;
    }
    for (const [i, f] of this.fighters.entries()) {
      f.cancel();
      f.storm = f.flash = -1;
      f.result = this.side(i) === this.top ? 1 : 0;
    }
    if (this.winner) this.player.sound(this.winner === 1 ? "win" : "lose");
  }
  private eliminate(f: Fighter, i: number) {
    if (f.relic === 8) {
      f.relic = -1;
      f.cancel();
      f.x = 0;
      f.y = 7;
      f.ground = false;
      f.vx = f.vy = 0;
      f.safe = 1.4;
      this.lastHit.delete(f);
      this.announce("PHOENIX RISE");
      return;
    }
    f.relic = -1;
    f.runTarget = -1;
    f.runHits = f.runDamage = 0;
    const hit = this.lastHit.get(f);
    const scorer = hit && this.elapsed - hit.at < 6 ? hit.by : -1;
    this.falls[i]++;
    this.serial++;
    this.highlight =
      1 + Math.hypot(f.vx, f.vy) + f.percent * 0.15 + (f.lives === 1 ? 10 : 0);
    this.knockout = i;
    this.killer = scorer;
    if (scorer >= 0) this.kos[scorer]++;
    else if (this.timed) this.kos[i]--;
    this.lastHit.delete(f);
    this.koX = f.x;
    this.koY = f.y;
    this.koZ = f.z;
    this.ko = 0.65;
    for (const other of this.fighters) if (other.rival === f) other.grapple = 0;
    if (this.timed) f.lives = 2;
    if (f.lives > 1) {
      super.ringOut(f);
      f.x =
        (((i * 3) % this.fighters.length) / (this.fighters.length - 1) - 0.5) *
        10 *
        this.width;
      f.z = f.vz = 0;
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
      (scorer >= 0 ? (scorer ? "P" + (scorer + 1) : "YOU") + "  →  " : "") +
        (i ? "P" + (i + 1) : "YOU") +
        (f.lives ? " · KO" : " · OUT"),
      0.84,
    );
  }
  cinematic = false;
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

    const all = this.fighters,
      alive = this.visibleFighters;
    if (this.cargo.length) stepScenery(this, d, alive);
    this.stage!.step(d, alive);
    if (this.cargo.length) stepCargo(this, d);
    this.mayhem?.step(this, d);
    if (this.king) {
      this.hill =
        [0, -5.5, 4.5, 0, 5, -6][Math.floor(this.elapsed / 10) % 6] *
        this.width;
      const inside = alive.filter(
        (f) => Math.hypot(f.x - this.hill, f.z) < 3.3 && f.y < 3 && f.y >= 0,
      );
      if (inside.length === 1) this.control[all.indexOf(inside[0])] += d;
    }
    if (this.stage!.eventTime > 0 && this.stage!.eventTime <= d + 0.00001)
      this.announce(this.stage!.phenomenon + " IN 2s", 2);
    this.aimAll();
    for (const [i, f] of all.entries()) {
      if (!f.lives) continue;
      if (f.hitPause > 0) {
        f.hitPause = Math.max(0, f.hitPause - d);
        if (
          i < (this.settings.party?.seats.length ?? this.settings.humans ?? 1)
        ) {
          f.stick = i ? this.brains[i].axis : axis;
          if (
            !f.hitPause &&
            (f.launched || f.launchPending) &&
            f.hurt &&
            !f.grapple &&
            this.lastHit.has(f)
          )
            f.adjustLaunch(f.stick);
        }
        if (!f.hitPause) f.launchPending = false;
        continue;
      }
      const held = alive.find((a) => a.grapple && a.rival === f);
      if (held) {
        f.rival = held;
        f.lock = 0.32;
      }
      const brain = this.brains[i];
      if (
        i >= (this.settings.party?.seats.length ?? this.settings.humans ?? 1) &&
        !held
      ) {
        brain.elapsed = this.elapsed;
        brain.feintLock -= d;
        const tactic = this.tactics[i],
          j = all.indexOf(f.rival);
        const entry = tactic.read.get(j) ?? { last: "", hits: -1, repeats: 0 };
        if (entry.hits !== f.rival.hitsStarted) {
          entry.repeats =
            entry.last === f.rival.action ? Math.min(4, entry.repeats + 1) : 0;
          entry.last = f.rival.action;
          entry.hits = f.rival.hitsStarted;
          tactic.read.set(j, entry);
        }
        if (this.settings.level >= 3) brain.pattern = entry.repeats;
        if (!this.stage!.plan || !this.cargo.some((c) => c.carrier === i))
          brain.think(d);
        if (f.free && !f.outside && !f.guard && f.punch < 0 && !f.hang) {
          const p = this.mayhem?.drop;
          const seek =
            p &&
            Math.abs(f.x - p.x) < 8 + this.settings.level * 2 &&
            f.relic < 0;
          if (
            !this.king &&
            !seek &&
            this.settings.level >= 2 &&
            f.ground &&
            !this.stage!.danger(f.x, f.y)
          ) {
            const dir = Math.sign(f.rival.x - f.x),
              dist = Math.abs(f.x - f.rival.x);
            if (f.rival.outside && f.rival.y < 2) {
              const ledge = f.rival.edge - dir * 1.5;
              brain.axis = Math.max(-1, Math.min(1, ledge - f.x));
              if (Math.abs(ledge - f.x) < 1 && dist < 3.6 && f.rival.y > -0.8) {
                f.vertical = -1;
                f.press();
                f.unpress();
              }
            } else if (
              tactic.until > this.elapsed &&
              Math.abs(f.x) < 7.4 * this.width
            )
              brain.axis = tactic.axis;
            else if (
              f.percent >= [95, 145, 85, 90, 125][f.hero] &&
              dist < 5 &&
              f.stamina < 0.54 &&
              Math.abs(f.x) < 6.5 * this.width
            ) {
              tactic.axis = -dir;
              tactic.until = this.elapsed + 0.44;
              brain.axis = -dir;
              f.jump();
            } else if (
              f.y > f.rival.y + 2 &&
              dist < 2.1 &&
              this.settings.level >= 3
            ) {
              f.vertical = -1;
            }
          }
          const goal = this.king ? this.hill : seek ? p.x : f.rival.x;
          const targetY = this.king ? 0 : seek ? p.floor : f.rival.y;
          if ((this.king && Math.abs(f.x - goal) > 2.25) || seek)
            brain.axis = Math.sign(goal - f.x);
          const stage = this.stage!,
            offset = f.x - stage.center;
          const atGate =
            !stage.plan &&
            stage.live &&
            f.ground &&
            f.y < 0.1 &&
            !f.gateLock &&
            Math.abs(Math.abs(offset) - stage.gate) < 1.2;
          const shortcut = stage.center - Math.sign(offset) * stage.gate;
          if (
            atGate &&
            Math.abs(shortcut - goal) + 6 < Math.abs(goal - f.x) &&
            f.free &&
            f.punch < 0
          ) {
            f.vertical = -1;
            brain.axis = 0;
          } else if (
            !stage.plan &&
            stage.live &&
            targetY - f.y > 5 &&
            f.y < 13 &&
            Math.abs(Math.abs(offset) - stage.pad) < 1.26 &&
            f.free
          ) {
            f.vertical = 1;
            brain.axis = 0;
          } else if (
            targetY > f.y + 1.1 &&
            !f.ground &&
            f.vy < 0.5 &&
            f.vy > -4 &&
            f.jumps === 1 &&
            f.free &&
            f.punch < 0
          ) {
            f.jump();
          } else if (targetY > f.y + 2.8 && f.ground) {
            const route = this.stage!.lifts.filter(
              (l) => !l.hidden && l.y > f.y + 0.45 && l.y < f.y + 5.25,
            ).sort(
              (a, b) =>
                Math.abs(a.x - f.x) +
                0.45 * Math.abs(a.x - goal) -
                Math.abs(b.x - f.x) -
                0.45 * Math.abs(b.x - goal),
            )[0];
            if (route) {
              brain.axis = Math.sign(route.x - f.x);
              if (Math.abs(route.x - f.x) < route.w + 2) f.jump();
            }
          } else if (f.ground && f.y > targetY + 2.8) {
            if (
              this.settings.level >= 3 &&
              !seek &&
              !this.king &&
              Math.abs(f.x - goal) < 4.6 &&
              Math.abs(f.x - goal) > 1.85
            )
              brain.axis = Math.sign(goal - f.x) * 0.48;
            else f.vertical = -1;
          } else if (
            !f.ground &&
            this.settings.level >= 3 &&
            f.y > targetY + 1.8 &&
            f.vy < 0 &&
            Math.abs(goal - f.x) < 2.25
          ) {
            f.vertical = -1;
            f.strike();
          }
        }
        // A second bot covers the retreat instead of running through its partner.
        if (
          this.teams &&
          f.free &&
          f.ground &&
          !f.outside &&
          !this.stage!.danger(f.x, f.y) &&
          Math.abs(f.x - f.rival.x) < 5 &&
          Math.abs(f.x - f.rival.x) > 2.9 &&
          all.some(
            (mate, j) =>
              j !== i &&
              mate.lives &&
              this.side(j) === this.side(i) &&
              mate.rival === f.rival &&
              mate.punch >= 0 &&
              Math.abs(mate.x - f.rival.x) < 2.8,
          )
        ) {
          brain.axis = 0;
          if (f.hero === 2 && f.rival.y > f.y + 1) f.jump();
        }
      }
      let input = i ? brain.axis : axis;
      const stage = this.stage!;
      if (stage.plan) {
        f.airChase = Math.max(0, f.airChase - d);
        if (
          f.airChase > 0 &&
          !f.ground &&
          f.free &&
          f.punch >= 0 &&
          !f.connected
        ) {
          const dx = f.rival.x - f.x,
            dz = f.rival.z - f.z,
            r = Math.hypot(dx, dz);
          if (r < 6.8 && r > 2.2 && !behindCover(stage, f, f.rival)) {
            f.vx = (dx / r) * 10;
            f.vz = (dz / r) * 10;
            f.vy = Math.min(10, Math.max(f.vy, (f.rival.y - f.y) * 4));
            f.airChase = 0;
          }
        }
        const bot =
          i >= (this.settings.party?.seats.length ?? this.settings.humans ?? 1);
        let direction = f.vertical;
        if (bot && !held) [input, direction] = steer(this, f, i, input);
        input = travel(
          f,
          input,
          direction,
          d,
          stage.center,
          9.21 * this.width,
          stage.plan,
        );
      }
      f.stick = input;
      const hanging = f.hang;
      const oldX = f.x;
      f.advance(input, d);
      if (stage.plan) {
        const cover = stage.plan[6];
        if (
          f.y < cover.y - 0.41 &&
          Math.abs(f.z - cover.z) < cover.depth &&
          Math.abs(oldX - cover.x) >= cover.w &&
          Math.abs(f.x - cover.x) < cover.w
        ) {
          f.x = cover.x + Math.sign(oldX - cover.x) * cover.w;
          wallContact(f, "vx");
        }
      }
      if (stage.plan)
        for (const l of stage.plan.slice(0, 4)) {
          const edge = l.w - Math.abs(f.z - l.z);
          if (
            f.y < l.y - 0.41 &&
            Math.abs(f.x - l.x) < edge &&
            Math.abs(oldX - l.x) >= edge
          ) {
            f.x = l.x + Math.sign(oldX - l.x) * edge;
            wallContact(f, "vx");
          }
        }
      if (!hanging && f.hang) {
        // Only the new arrival may hold this edge. A teammate retains their grip.
        const holder = alive.find(
          (v) => v !== f && v.hang && Math.sign(v.x) === Math.sign(f.x),
        );
        if (holder) {
          const displaced =
            this.side(all.indexOf(holder)) === this.side(i) ? f : holder;
          displaced.hang = 0;
          displaced.gripLock = 0.33;
          displaced.safe = 0.12;
          displaced.vx = Math.sign(f.x) * 2;
          displaced.vy = 5.6;
          displaced.perform("reelLow", 0.18);
        }
      }
    }
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      if (!a.lives || a.hitPause) continue;
      if (a.grapple) {
        const priorDamage = a.rival.percent;
        this.grappleStep(a, i ? this.brains[i].axis : axis, d);
        this.credit(i, a.rival, a.rival.percent - priorDamage);
        this.stopPair(a, a.rival);
        if (!a.grapple) this.lastHit.set(a.rival, { by: i, at: this.elapsed });
      }
      for (let j = i + 1; j < all.length; j++)
        if (!a.hitPause && all[j].lives && !all[j].hitPause)
          this.separate(a, all[j], d);
    }
    for (const [i, a] of all.entries()) {
      if (!a.lives) continue;
      if (
        (a.launched && a.y > this.stage!.ceiling) ||
        a.y < -3.55 ||
        a.x < a.bounds[0] + 0.01 ||
        a.x > a.bounds[1] - 0.01
      ) {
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
      this.survival &&
      this.player.lives &&
      all.slice(1).every((f) => !f.lives)
    ) {
      this.wave++;
      for (const [i, f] of all.entries())
        if (i) {
          f.lives = 2;
          super.ringOut(f);
          f.x = (i % 2 ? -1 : 1) * (3 + i);
          f.y = 7;
          f.baseSize = Math.min(1.5, 1 + 0.07 * (this.wave - 1));
        }
      this.announce("WAVE " + this.wave, 1.4);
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
      if (!a.lives || a.hitPause || a.grapple || a.rival.grapple) continue;
      const focus = a.rival;
      const record = (b: Fighter, before: number) => {
        this.credit(i, b, b.percent - before);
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
        let point = a.rival.hitPause ? null : this.target(a);
        if (!point)
          for (const [j, v] of all.entries()) {
            if (v === focus || v.hitPause || !enemy(v, j)) continue;
            a.rival = v;
            point = this.target(a);
            if (point) break;
          }
        if (point) {
          const target = a.rival,
            before = target.percent;
          if (
            target.rival === a &&
            !target.hitPause &&
            target.punch >= 0 &&
            this.target(target)
          ) {
            const prior = a.percent;
            this.resolve(a, target);
            this.credit(all.indexOf(target), a, a.percent - prior);
          } else this.contact(a, point);
          if (target.percent > before) {
            relicHit(a, target);
            if (a.neon && !a.ground && a.combo < 3) a.airChase = 0.46;
            if (a.neon && target.launched) {
              const dx = target.x - a.x,
                dz = target.z - a.z,
                r = Math.hypot(dx, dz);
              if (r > 0.01) {
                target.vz = (Math.abs(target.vx) * dz) / r;
                target.vx *= Math.abs(dx) / r;
                if (target.launchPending) target.launchX *= Math.abs(dx) / r;
              }
            }
          }
          this.stopPair(a, target);
          record(target, before);
        }
      }
      a.rival = focus;
      if (a.field) {
        const p = a.field;
        let best = Infinity;
        for (const [j, v] of all.entries())
          if (enemy(v, j)) {
            const gap = Math.hypot(
              v.x - p.x,
              v.y + 1.23 - p.y,
              v.z - (p.z ?? 0),
            );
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
    if (!this.cinematic || this.settings.humans || this.settings.count !== 2)
      this.ultimate = undefined;
    this.slow = 0;
    this.freeze = 0;
  }
}
