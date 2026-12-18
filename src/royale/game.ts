import { Player, type Input } from "./player.ts";
import {
  tactics,
  react,
  strike,
  defend,
  record,
  type Beat,
} from "./fighting.ts";
import { project } from "./layout.ts";
import { styles } from "../duel.ts";
import { Sim, clamp } from "../sim.ts";
import {
  District,
  dist,
  flight,
  gravity,
  type Tile,
  type Size,
  type Point,
  type Edge,
} from "./map.ts";
export const names = ["Volt", "Fury", "Aero", "Ion", "Blaze"];
export const inks = [
  "#ff953c",
  "#97ff35",
  "#ffdf3f",
  "#ff5ca5",
  "#35faff",
  "#db65ff",
  "#75afff",
  "#ff424f",
];
export const rules = {
  4: 60,
  8: 90,
  hp: 380,
  warning: 3,
  collapse: 15,
  fall: 20,
  refresh: 7,
};
export const dt = 1 / 60;
export type Settings = { size: Size; hero: number; seed: number };
type Loot = { tile: Tile; kind: number; next: number; site: number };
export type Effect = Point & {
  type: string;
  color: string;
  age: number;
  from?: Point;
};
const origin = { x: 0, y: 0, z: 0 };
export class Actor extends Sim {
  z = 0;
  hp = rules.hp;
  energy = 0;
  dealt = 0;
  kills = 0;
  out = Infinity;
  shield = 0;
  boost = 0;
  evading = false;
  name: string;
  id: number;
  tile: Tile;
  heading = 0;
  defenseCD = 0;
  readAt = -1;
  blockUntil = 0;
  sprintCD = 0;
  leap = 0;

  recoil?: {
    y: number;
    x: number;
    z: number;
    elapsed: number;
    duration: number;
    fall: boolean;
    height: number;
  };
  cadence = 0;
  lastStrike = -10;
  strikeLength = 0;

  target?: Actor;
  plan: Edge[] = [];
  edge?: Edge;
  progress = 0;
  think = 0;
  lockout = 0;
  hitAt = -1;
  victim?: Actor;
  last?: Actor;
  lastTime = -10;
  warn?: Tile;
  stall = 0;
  visited = new Set<number>();
  constructor(t: Tile, id: number, hero: number) {
    super();
    this.tile = t;
    this.id = id;
    this.hero = hero;
    this.name = names[hero] + (id >= 5 ? " II" : "");
    this.x = t.x;
    this.z = t.z;
    this.y = t.y;
    this.heading = Math.atan2(-t.x, -t.z);
  }
}
export class Royale {
  map: District;
  fighters: Actor[];
  items: Loot[];
  effects: Effect[] = [];
  elapsed = 0;
  limit: number;
  zone = Infinity;
  radius = 100;
  done = false;
  draw = false;
  seed: number;
  initial: Settings;
  beats: Beat[] = [];
  best?: Beat;
  crowd = 0;
  stuck = 0;
  replans = 0;
  constructor({ size, hero, seed }: Settings) {
    this.initial = { size, hero, seed };
    this.seed = seed;
    this.map = new District(size);
    this.limit = rules[size];
    const spots = this.map.spawns.slice();
    for (let i = size - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    this.fighters = spots.map((t, i) => new Actor(t, i, (hero + i) % 5));
    this.items = this.map.sites
      .slice(0, 4)
      .map((tile, kind) => ({ tile, kind, site: kind, next: 0 }));
  }
  random() {
    return (
      (this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0) /
      4294967296
    );
  }
  get alive() {
    return this.fighters.filter((a) => a.hp > 0);
  }
  get ranking() {
    return this.fighters
      .slice()
      .sort((a, b) => b.out - a.out || b.hp - a.hp || b.dealt - a.dealt);
  }
  get time() {
    return Math.max(0, this.limit - this.elapsed);
  }
  effect(a: Point, type: string, color: string, from?: Point) {
    this.effects.push({
      x: a.x,
      y: a.y,
      z: a.z,
      type,
      color,
      age: 0,
      from: from && { x: from.x, y: from.y, z: from.z },
    });
  }
  damage(a: Actor, n: number, b?: Actor) {
    const hit = Math.min(
      a.hp,
      n *
        (b
          ? [1.06, 0.91, 0.96, 1.06, 0.93][a.hero] * (a.shield > 0 ? 0.35 : 1)
          : 1),
    );
    a.hp -= hit;
    if (b && hit) {
      a.last = b;
      a.lastTime = this.elapsed;
      b.dealt += hit;
      a.hurt = 0.22;
      a.energy = Math.min(100, a.energy + hit * 0.65);
      this.effect(a, "hit", inks[b.id], b);
    }
  }
  fall(a: Actor) {
    this.damage(a, rules.fall);
    a.edge = undefined;
    a.recoil = undefined;
    a.warn = undefined;
    a.plan = [];
    a.progress = 0;
    a.x = a.tile.x;
    a.z = a.tile.z;
    a.y = a.tile.y;
    a.ground = true;
    a.vy = 0;
    a.think = 0;
    this.effect(a, "fall", "#ff7353");
  }
  settle() {
    for (const a of this.fighters)
      if (!a.hp && a.out === Infinity) {
        a.out = this.elapsed;
        if (a.last && this.elapsed - a.lastTime < 3) a.last.kills++;
        this.effect(a, "ko", inks[a.id]);
      }
    const live = this.alive;
    if (live.length > 1 && this.time > 0) return;
    this.done = true;
    const [first, second] = this.ranking;
    this.draw =
      !live.length ||
      (live.length > 1 &&
        first.hp === second.hp &&
        first.dealt === second.dealt);
    if (!this.draw) first.result = 1;
  }
  decide(a: Actor, live: Actor[]) {
    a.evading = false;
    const p = tactics[a.hero];
    const speed = styles[a.hero].speed;
    const cost = (v: Point) =>
      dist(a, v) / speed +
      Math.abs(a.y - v.y) * 0.19 +
      (this.map.visible(a, v) ? 0 : 0.55);
    let best = Infinity,
      goal = a.tile;
    const old = a.target;
    for (const b of live)
      if (b !== a) {
        const pressure = live.filter((v) => v !== a && v.target === b).length;
        const crowd = live.filter(
          (v) =>
            v !== a && v !== b && dist(v, b) < 5 && Math.abs(v.y - b.y) < 2,
        ).length;
        const score =
          cost(b) +
          pressure * 1.35 +
          crowd * p.crowd +
          (b.energy > 80 ? 0.5 : 0) +
          (b.hp / 260) * p.wounded -
          (a.hero === 2 && b.y > a.y ? 0.55 : 0) -
          (a.hero === 0 && b.hurt > 0 ? 0.5 : 0) -
          (b === old ? 0.95 : 0) -
          (b.target === a ? 0.45 : 0) +
          this.random() * 0.28;
        if (score < best) {
          best = score;
          goal = b.tile;
          a.target = b;
        }
      }
    const b = a.target!;
    for (const item of this.items)
      if (item.next === 0) {
        const t = item.tile;
        const value = [
          a.hp < rules.hp * p.retreat ? 6 : 0,
          (100 - a.energy) / 55,
          2,
          1.6,
        ][item.kind];
        if (
          !value ||
          live.some((v) => v !== a && dist(v, t) < 2 && v.y === t.y)
        )
          continue;
        const score = cost(t) - value - (a.hero === 2 ? t.y * 0.14 : 0) + 1.55;
        if (score < best) {
          best = score;
          goal = t;
        }
      }
    if (
      dist(a, origin) > this.radius - 0.45 ||
      (this.radius < 9 && goal.y > 0)
    ) {
      const angle = (a.id * 2 * Math.PI) / this.map.size;
      goal = this.map.at(
        Math.round(2 * Math.cos(angle)),
        Math.round(2 * Math.sin(angle)),
      )[0];
      if (this.map.crates.some((c) => c.hp > 0 && c.tile === goal))
        goal = this.map.at(0, 0)[0];
    } else if (goal === b.tile && this.map.visible(a, b)) {
      const close = dist(a, b);
      if (
        close < 2.1 ||
        ((b.windup > 0 ||
          live.some((v) => v.warn && dist(v.warn, a) < 3) ||
          (a.hero === 3 && close < 2.6 && a.energy > 60)) &&
          this.random() < 0.75)
      ) {
        a.evading = true;
        goal =
          a.tile.links
            .filter(
              (e) => e.kind === "walk" && !live.some((v) => v.tile === e.to),
            )
            .sort((p, q) => dist(q.to, b) - dist(p.to, b))[0]?.to ?? a.tile;
      } else if (
        close < p.range ||
        (a.energy >= 100 && close < styles[a.hero].reach)
      )
        goal = a.tile;
    }
    const overlap = live.find(
      (v) => v !== a && v.y === a.y && dist(a, v) < 1.65,
    );
    if (overlap) {
      const free = a.tile.links.filter(
        (e) =>
          e.kind === "walk" &&
          !live.some((v) => v.tile === e.to || v.edge?.to === e.to) &&
          !this.map.crates.some((c) => c.tile === e.to && c.hp > 0),
      );
      const score = (t: Point) =>
        dist(t, overlap) +
        0.4 * Math.abs(t.x - overlap.x) +
        0.1 * (a.id % 2 ? t.x : -t.x);
      goal = free.sort((a, b) => score(b.to) - score(a.to))[0]?.to ?? goal;
      a.evading = true;
    }
    // Flank vertically aligned rivals so both silhouettes stay visible.
    if (
      goal === a.tile &&
      Math.abs(a.x - b.x) < 2.1 &&
      a.y === b.y &&
      a.id < b.id &&
      a.lockout > 0
    ) {
      const side = a.tile.links.find(
        (e) =>
          e.kind === "walk" &&
          Math.abs(e.to.x - b.x) > Math.abs(a.x - b.x) &&
          dist(e.to, b) <= 3.7 &&
          !live.some((v) => v.tile === e.to),
      );
      if (side) goal = side.to;
    }
    // Reserve a landing spot and favor a lateral approach when silhouettes line up.
    const plan = this.map.route(a.tile, goal);
    const next = plan[0];
    if (next?.kind === "walk" && !a.evading) {
      const penalty = (t: Tile) =>
        live.reduce((cost, v) => {
          if (v === a) return cost;
          const landing = v.edge?.to ?? v.tile;
          const separation = Math.hypot(
            t.x - landing.x,
            project(t.z, t.y) - project(landing.z, landing.y),
          );
          return (
            cost + Math.max(0, 2.85 - separation) ** 2 + (landing === t ? 7 : 0)
          );
        }, 0);
      if (penalty(next.to) > 1) {
        const score = (e: Edge) => dist(e.to, goal) + penalty(e.to) * 0.82;
        const side = a.tile.links
          .filter(
            (e) =>
              e.kind === "walk" &&
              dist(e.to, goal) <= dist(a.tile, goal) + 0.3 &&
              !this.map.crates.some((c) => c.tile === e.to && c.hp > 0),
          )
          .sort((p, q) => score(p) - score(q))[0];
        if (side && score(side) + 0.25 < score(next)) {
          a.plan = [side];
          a.think = 0.15;
          return;
        }
      }
    }
    a.plan = plan;
    a.think = 0.32 + this.random() * 0.24;
  }
  move(a: Actor) {
    if (!a.edge) {
      const e = a.plan.shift();
      if (
        e &&
        a.target &&
        (a.target.tile === e.to ||
          (!a.evading &&
            dist(e.to, a.target) < 2.35 &&
            dist(a, a.target) >= 2.35 &&
            dist(a, a.target) < 3.65)) &&
        e.kind === "walk" &&
        this.map.visible(a, a.target)
      ) {
        a.plan = [];
        a.think = 0;
        a.vx = 0;
        return;
      }
      if (!e) {
        a.vx = 0;
        return;
      }
      if (
        e.kind === "walk" &&
        a.sprintCD <= 0 &&
        !a.roll &&
        a.target &&
        dist(a, a.target) > 4.2 &&
        a.plan.length > 1
      ) {
        a.dash = 0.085;
        a.sprintCD = 3.5 / tactics[a.hero].dash;
        this.effect(a, "dash", inks[a.id]);
      }
      a.edge = e;
      a.progress = 0;
      if (e.kind === "drop" && a.target && dist(e.to, a.target) < 4)
        a.warn = e.to;
    }
    const e = a.edge,
      t = e.to,
      p = a.tile;
    const duration =
      flight(e.kind) ||
      dist(p, t) /
        (styles[a.hero].speed *
          (a.boost > 0 ? 1.45 : 1) *
          0.78 *
          (a.roll > 0 ? 2.5 : a.dash > 0 ? tactics[a.hero].dash : 1));
    const u = (a.progress = Math.min(1, a.progress + dt / duration));
    a.x = p.x + (t.x - p.x) * u;
    a.z = p.z + (t.z - p.z) * u;
    a.heading = Math.atan2(t.x - p.x, t.z - p.z);
    a.vx = dist(p, t) / duration;
    a.walk += dt * a.vx * 1.7;
    a.ground = e.kind === "walk" || e.kind === "stairs";
    const prev = a.y;
    a.y = p.y + (t.y - p.y) * u;
    if (!a.ground) {
      // Ballistic arc with a second velocity impulse halfway through a double jump.
      const impulse = e.kind === "double" ? 10 : 0;
      a.y +=
        (gravity * duration ** 2 * u * (1 - u)) / 2 -
        (impulse * duration * Math.min(u, 1 - u)) / 2;
    }
    a.vy = (a.y - prev) / dt;
    if (u >= 1) {
      a.tile = t;
      a.edge = undefined;
      a.ground = true;
      a.vy = 0;
      if (a.warn) {
        for (const v of this.alive)
          if (v !== a && v.y === t.y && dist(v, t) < 2.5) this.damage(v, 11, a);
        a.warn = undefined;
      }
    }
  }
  attack(a: Actor, b: Actor) {
    if (!b.hp) return;
    const spec = styles[a.hero],
      power = a.storm >= 0;
    const aerial = a.leap > 0 || b.leap > 0;
    if (
      !this.map.visible(aerial ? a.tile : a, aerial ? b.tile : b) ||
      dist(a, b) > (power ? spec.reach + 1 : 4.05)
    )
      return;
    const c = this.map.cover(aerial ? a.tile : a, aerial ? b.tile : b);
    if (c) {
      c.hp -= power ? 35 : 16;
      this.effect(c.tile, "hit", "#ffb747");
      return;
    }
    if (defend(this, a, b, power)) return;
    const counter = a.action === "counter" && !power;
    const finisher = a.cadence === 2 && !power;
    const heavy = power || counter || finisher;
    a.connected = !power;
    const hit = power
      ? spec.damage
      : Math.round(
          (8 + this.random() * 5) *
            spec.power *
            (counter ? 1.55 : finisher ? 1.5 : a.leap ? 1.2 : 1),
        );
    this.damage(
      b,
      hit * [1, 1.24, 1, 1, 1.25][a.hero] * (this.map.size === 8 ? 0.76 : 1.05),
      a,
    );
    const label = power
      ? spec.title
      : counter
        ? "Riposte"
        : finisher
          ? "Triple hit"
          : a.leap
            ? "Air strike"
            : a.action;
    record(
      this,
      a,
      b,
      label,
      (power ? 55 : counter ? 40 : finisher ? 46 : a.leap ? 31 : 10) +
        (!b.hp ? 65 : 0) +
        hit * 0.2,
      heavy || !b.hp,
    );
    if (power) {
      this.effect(b, "power", spec.color, a);
      if (a.hero === 3) {
        b.lockout += 1.1;
        b.sprintCD = 2.4;
      }
      if (a.hero === 4) {
        a.boost = 1.5;
        a.energy = 15;
      }
      if (a.hero === 0) a.boost = 1.4;
      if (a.hero === 1) a.shield = 1;
      if (a.hero === 0 || a.hero === 2 || a.hero === 4)
        for (const v of this.alive)
          if (
            v !== a &&
            v !== b &&
            this.map.visible(v, b) &&
            dist(v, b) < 4 &&
            !this.map.cover(v, b)
          ) {
            this.damage(v, hit * (a.hero === 4 ? 0.58 : 0.33), a);
            this.effect(v, "power", spec.color, b);
          }
    }
    if (!b.edge && !b.recoil && b.hp) {
      const start = { x: b.x, z: b.z, y: b.y };
      let fall = false;
      let drop = false;
      const dx = Math.sign(b.x - a.x),
        dz = Math.sign(b.z - a.z);
      for (let i = 0; i < (power ? 3 : finisher ? 2 : 1); i++) {
        const tiles = this.map.at(b.tile.x + dx, b.tile.z + dz),
          t = tiles.find((v) => v.y === b.y);
        if (!tiles.length) {
          fall = true;
          break;
        }
        if (!t && heavy) {
          const landing = b.tile.links.find(
            (e) =>
              e.kind === "drop" &&
              e.to.x === b.tile.x + dx &&
              e.to.z === b.tile.z + dz &&
              e.to.y < b.tile.y &&
              !this.map.crates.some((c) => c.tile === e.to && c.hp > 0),
          );
          if (landing) {
            b.tile = landing.to;
            drop = true;
          }
          break;
        }
        if (!t || this.map.crates.some((c) => c.tile === t && c.hp > 0)) break;
        b.tile = t;

        b.plan = [];
        b.think = 0;
      }
      if (fall || drop || dist(b.tile, start) > 0) {
        b.plan = [];
        b.think = 0;
        b.leap = 0;
        if (drop) {
          record(this, a, b, "Rooftop throw", 72);
          b.ground = false;
        }
        const launch = (power && a.hero === 2) || (finisher && a.hero === 1);
        if (launch) b.ground = false;
        b.recoil = {
          ...start,
          elapsed: 0,
          duration: drop ? 0.64 : launch ? 0.52 : heavy ? 0.27 : 0.15,
          height: drop ? 1.1 : launch ? 2.3 : heavy ? 0.75 : 0.24,
          fall,
        };
        b.vx = 0;
      }
    }
  }
  player = new Player();
  // Replays consume the exact sampled controls at each fixed simulation step.
  tape: Input[] = [];
  playback?: readonly Input[];
  tick(input?: Input) {
    if (this.done) return;
    input ??= this.playback?.[Math.round(this.elapsed * 60)];
    if (input && !this.playback) this.tape.push({ ...input });
    if (input) this.player.sample(input, this.elapsed);
    this.elapsed = Math.round((this.elapsed + dt) * 60) / 60;
    this.effects = this.effects.filter((e) => (e.age += dt) < 0.55);
    const live = this.alive;
    if (live.length <= 2 || this.time <= 20)
      this.zone = Math.min(this.zone, this.elapsed);
    const closing = this.elapsed - this.zone - rules.warning;
    this.radius = this.map.l * (1 - clamp(closing / rules.collapse)) + 2.8;
    if (
      live.length > 2 &&
      live.every((a) => dist(a, live[0]) < 6 && Math.abs(a.y - live[0].y) < 2)
    )
      this.crowd += dt;
    const hits: [Actor, Actor][] = [];
    for (const a of live) {
      a.t += dt;
      a.defenseCD -= dt;
      a.sprintCD -= dt;
      a.dash = Math.max(0, a.dash - dt);
      a.roll = Math.max(0, a.roll - dt);
      if (this.elapsed >= a.blockUntil) a.guard = false;
      if (a.leap > 0) {
        a.leap = Math.max(0, a.leap - dt);
        a.y = a.tile.y + (gravity * a.leap * (0.46 - a.leap)) / 2;
        a.vy = gravity * (a.leap - 0.23);
        if (!a.leap) {
          a.ground = true;
          a.vy = 0;
        }
      }
      a.visited.add(a.tile.y);
      a.cloth(dt);
      a.think -= dt;
      a.lockout -= dt;
      a.hurt = Math.max(0, a.hurt - dt);
      a.energy = Math.min(100, a.energy + dt * 9);
      a.boost -= dt;
      a.shield -= dt;
      if (closing > 0 && dist(a, origin) > this.radius)
        this.damage(a, dt * (4 + closing * 0.9));
      if (a.punch >= 0 && (a.punch += dt) > a.strikeLength) a.punch = -1;
      if (a.storm >= 0 && (a.storm += dt) > 1.41) a.storm = -1;
      a.windup = Math.max(0, a.hitAt - this.elapsed);
      if (a.hitAt >= 0 && a.hitAt <= this.elapsed) {
        hits.push([a, a.victim!]);
        a.hitAt = -1;
      }
      if (a.recoil) {
        const r = a.recoil;
        const u = Math.min(1, (r.elapsed += dt) / r.duration),
          k = 1 - (1 - u) ** 2;
        a.x = r.x + (a.tile.x - r.x) * k;
        a.z = r.z + (a.tile.z - r.z) * k;
        a.y = r.y + (a.tile.y - r.y) * u + 4 * r.height * u * (1 - u);
        if (u === 1) {
          a.y = a.tile.y;
          a.ground = true;
          a.vy = 0;
          a.recoil = undefined;
          if (r.fall) this.fall(a);
        }
        continue;
      }
      if (input && a.id === 0) {
        this.player.control(this, a, live, input);
        continue;
      }
      react(this, a, live);
      if (a.guard || a.leap > 0) continue;
      if (
        !a.edge &&
        (a.think <= 0 ||
          !a.target?.hp ||
          live.some((v) => v.warn && dist(v.warn, a) < 2.5))
      )
        this.decide(a, live);
      const b = a.target!;
      if (
        !a.edge &&
        !a.evading &&
        !a.roll &&
        a.lockout <= 0 &&
        this.map.visible(a, b) &&
        dist(a, b) <
          (a.energy >= 100 ? styles[a.hero].reach : tactics[a.hero].range)
      ) {
        strike(this, a, b);
      } else if (a.edge || (a.hitAt < 0 && a.storm < 0 && a.punch < 0))
        this.move(a);
      if (
        !a.edge &&
        !a.plan.length &&
        a.hitAt < 0 &&
        a.lockout <= 0 &&
        dist(a, b) > 4
      ) {
        a.stall += dt;
        if (a.stall > 0.9 && a.stall < 0.9 + dt) {
          this.replans++;
          a.think = 0.45;
          a.plan = this.map.route(a.tile, this.map.at(0, 0)[0]);
        }
        if (a.stall > 2) {
          this.stuck++;
          a.stall = 0;
        }
      } else a.stall = 0;
    }
    for (const [a, b] of hits) this.attack(a, b);
    for (const item of this.items) {
      if (item.next && this.elapsed >= item.next) {
        item.site = (item.site + 4) % 8;
        item.tile = this.map.sites[item.site];
        item.next = 0;
      }
      if (item.next) continue;
      const a = live.find(
        (v) =>
          v.hp &&
          v.y === item.tile.y &&
          dist(v, item.tile) < 1.1 &&
          (item.kind !== 0 || v.hp < rules.hp),
      );
      if (!a) continue;
      if (item.kind === 0) a.hp = Math.min(rules.hp, a.hp + 70);
      if (item.kind === 1) a.energy = 100;
      if (item.kind === 2) a.shield = 5;
      if (item.kind === 3) a.boost = 5;
      item.next = this.elapsed + rules.refresh;
      this.effect(a, "pickup", "#70ffad");
    }
    this.settle();
  }
}
