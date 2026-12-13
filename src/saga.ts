import { Fighter } from "./duel.ts";
import { clamp } from "./sim.ts";
import { clip, tip } from "./motion.ts";
export const crew = ["volt", "fury", "aero", "ion", "blaze"];
export const relics = [
  "Thunder Gauntlets",
  "Chaos Core",
  "Celestial Wings",
  "Frost Crown",
  "Phoenix Soul",
];
export const rarity = ["Common", "Rare", "Epic", "Legendary", "Mythic"];
export const magic = [
  "Overload",
  "Inferno",
  "Divine Shield",
  "Time Warp",
  "Heart Bloom",
  "Phantom",
  "Sky Wings",
  "Super Form",
];
export const chapters = [
  [
    "Sky Ruins",
    "Titan",
    "Flash Step",
    "sky",
    "68eaff",
    "When I woke up, the city was floating in the sky. Can you hear the voice inside my heart?",
    "I was guarding the first shard. Listen to the roots of the forest.",
  ],
  [
    "Whispering Woods",
    "Thorn",
    "Wall Climb",
    "sky",
    "7effab",
    "The trees whisper Fury’s name. Someone remembers the night we were torn apart.",
    "My roots became chains. You freed Fury. Now hear her out.",
  ],
  [
    "Magma Lands",
    "Magmor",
    "Fire Essence",
    "inferno",
    "ff9740",
    "Fury carries a spark. The blast that shattered the Core came from within.",
    "No one betrayed you. Find the memory beneath the ice.",
  ],
  [
    "Ice Kingdom",
    "Glacia",
    "Ice Bridge",
    "crystal",
    "a0edff",
    "Aero’s wings are trapped in the glacier. When the ice melts, the past will wake.",
    "Aero is free. The machines that made those wings are still running.",
  ],
  [
    "Iron Foundry",
    "Mechax",
    "Magnetic Pull",
    "forge",
    "ffc567",
    "Every machine here mimics a heartbeat. Why?",
    "Omega built another heart deep beneath the lost city.",
  ],
  [
    "Lost Atlantis",
    "Abyss",
    "Water Breathing",
    "crystal",
    "43ffe0",
    "Ion gave his last breath to keep the dome intact. Pull him out of the current.",
    "Ion remembers now. We started the storm.",
  ],
  [
    "Storm Keep",
    "Tempest",
    "Glide",
    "thunder",
    "fff47a",
    "That voice cutting through the sky is a cry for help. Omega is waiting for us.",
    "We left Omega alone. Follow the shadow to find Blaze.",
  ],
  [
    "Shadow Realm",
    "Nexus",
    "Teleport",
    "forge",
    "ff87ed",
    "Blaze is fighting his own shadow. We have to face the darkness to get through.",
    "Blaze found his light. The last memory beyond the gate is yours.",
  ],
  [
    "Celestial Gate",
    "Eclipse",
    "Time Fracture",
    "sky",
    "ffe5a1",
    "I remember. I asked Omega to split the heart. Only one world would have survived.",
    "You have nine shards. The keeper of the last one has a heart, too.",
  ],
  [
    "The Last Heart",
    "Omega",
    "Heart Core",
    "thunder",
    "ff537c",
    "For a thousand years I’ve kept the ten worlds apart. Defeat me and the choice is yours.",
    "Will every heart beat as one, or will each world find its own voice?",
  ],
];
export const regions = [
  "Broken Arches · Echo Cave · Guardian’s Path",
  "Roots · Pollen Grove · Thorn Crown",
  "Ash River · Ember Mine · Crater",
  "Rime · Mirror Lake · Crystal Palace",
  "Foundry · Pistons · Clock Tower",
  "Sunken Port · Coral Reef · Silent Dome",
  "Wind Trail · Thunder · Lightning Rod",
  "Shadow Gate · Violet Mist · The Forgotten",
  "Sunset · Star Bridge · Eclipse",
  "The Void · Memory Garden · Final Threshold",
];
export const key = "battleverse.shattered.v1";
export function fresh() {
  return {
    cycle: 0,
    chapter: 0,
    hero: 0,
    done: 0,
    seen: false,
    ending: "",
    xp: 0,
    coins: 0,
    builds: crew.map(() => [0, 0, 0]),
    levels: [0, 0, 0],
    gear: [0, 0, 0, 0, 0],
    wear: true,
    skin: 0,
    flags: {} as Record<string, boolean>,
    checks: Array(10).fill(0) as number[],
  };
}
export type Save = ReturnType<typeof fresh>;
export function restore(raw: string | null) {
  try {
    const d = JSON.parse(raw || "null");
    if (
      !d ||
      ![d.cycle, d.chapter, d.hero, d.done, d.xp, d.coins, d.skin].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      d.done > 10 ||
      d.chapter > Math.min(9, d.done) ||
      d.hero > Math.min(4, d.done >> 1) ||
      d.skin > 2 ||
      !d.flags ||
      typeof d.flags !== "object" ||
      Array.isArray(d.flags)
    )
      return fresh();
    for (const [a, len, max] of [
      [d.checks, 10, 3],
      [d.levels, 3, 16],
      [d.gear, 5, 4],
    ] as const)
      if (
        !Array.isArray(a) ||
        a.length !== len ||
        !a.every((n) => Number.isInteger(n) && n >= 0 && n <= max)
      )
        return fresh();
    if (
      !Array.isArray(d.builds) ||
      d.builds.length !== 5 ||
      !d.builds.every(
        (row: unknown) =>
          Array.isArray(row) &&
          row.length === 3 &&
          row.every((v) => Number.isInteger(v) && v >= 0 && v <= 16),
      )
    )
      d.builds = fresh().builds;
    d.builds[d.hero] = d.levels;
    return Object.assign(fresh(), d) as Save;
  } catch {
    return fresh();
  }
}
export const level = (s: Save) => Math.min(50, 1 + Math.floor(s.xp / 260));
export const points = (s: Save) =>
  level(s) - 1 - s.levels.reduce((a, b) => a + b, 0);
export function chooseHero(s: Save, i: number) {
  if (!Number.isInteger(i) || i < 0 || i > 4 || i * 2 > s.done) return false;
  s.builds[s.hero] = s.levels;
  s.hero = i;
  s.levels = s.builds[i];
  return true;
}
export function upgrade(s: Save, i: number) {
  if (i === 3) {
    const cost = (1 + s.gear[s.hero]) * 25;
    if (s.coins < cost || s.gear[s.hero] >= 4) return false;
    s.coins -= cost;
    s.gear[s.hero]++;
  } else if (i >= 0 && i < 3 && points(s) > 0 && s.levels[i] < 16)
    s.levels[i]++;
  else return false;
  return true;
}
export function plus(s: Save) {
  if (s.done !== 10 || !s.ending) return false;
  chooseHero(s, 0);
  Object.assign(s, {
    cycle: s.cycle + 1,
    chapter: 0,
    hero: 0,
    done: 0,
    ending: "",
    flags: {},
    checks: Array(10).fill(0),
  });
  return true;
}
export type Mode =
  | "opening"
  | "field"
  | "challenge"
  | "battle"
  | "fall"
  | "reward"
  | "lost"
  | "transform"
  | "ending";
export const sentries = [
  "Scout",
  "Dusk",
  "Stoneguard",
  "Spark",
  "Bastion",
  "Crown Guard",
];
const skyline = [
  [0, 0, 0, -1, 1, 2, 0, -2, 0, 2, 2],
  [0, 2, 3, 1, -2, -2, 0, 2, 3, 1, -1, 0],
  [0, -2, 0, 3, 4, 2, 0, 0, 2, 3, 4, 2, 0],
];
export type Item = {
  species?: number;
  stun?: number;
  kick?: number;
  warning?: boolean;
  max?: number;
  focus?: number;
  rise?: number;
  homeY?: number;
  x: number;
  y: number;
  kind: string;
  id: string;
  hp: number;
  time: number;
  base: number;
};
type Floor = {
  bridge?: boolean;
  crack?: number;
  x: number;
  y: number;
  base: number;
  w: number;
  moving: boolean;
  hidden: boolean;
};
export class Journey {
  g: Fighter;
  pauseHit = 0;
  wall = 0;
  wallTime = 0;
  guardPressed = false;
  lastSafe = 0;
  mode: Mode = "field";
  time = 0;
  clock = 0;
  hp = 100;
  energy = 0;
  inv = 0;
  buff = Array(8).fill(0) as number[];
  last = 0;
  phase = 0;
  boss = 0;
  bx = 0;
  attack = 0;
  cycle = 0;
  target = 0;
  flash = 0;
  impact = 0;
  ix = 0;
  iy = 0;
  chain = 0;
  hold = 0;
  lock = 0;
  lost = 0;
  floors: Floor[] = [];
  items: Item[] = [];
  message = "";
  ttl = 0;
  zone = 0;
  armourTime = 0;
  comboHits = 0;
  comboTimer = 0;
  checkpoint = 0;
  lastX = 0;
  lastY = 0;
  projectiles: { x: number; y: number; vx: number; life: number }[] = [];
  end = 0;
  seal = 0;
  ice = 0;
  iceX = 0;
  iceY = 0;
  transformBack: Mode = "field";
  dash = 0;
  cave = false;
  backX = 0;
  backY = 0;
  resonance = 0;
  barrier = true;
  destination = 11;
  echo = 0;
  s: Save;
  persist: () => void;
  sound: (n: string) => void;
  constructor(s: Save, persist = () => {}, sound = (n: string) => {}) {
    this.s = s;
    this.persist = persist;
    this.sound = sound;
    this.g = new Fighter(s.hero, 1);
    this.g.expedition = true;
    this.g.cd = 0;
    this.g.rival = new Fighter((s.hero + 1) % 5, -1);
    this.g.rival.rival = this.g;
    this.g.sound = sound;
    this.hp = this.max;
    this.zone = s.checks[s.chapter];
    this.build();
    if (!s.seen) this.scene("opening");
  }
  get id() {
    return this.s.chapter;
  }
  get max() {
    return 105 + level(this.s) * 2 + this.s.levels[2] * 5;
  }
  get maxBoss() {
    return (465 + this.id * 108) * (1 + 0.4 * this.s.cycle);
  }
  get power() {
    return this.s.wear ? this.s.gear[this.s.hero] + 1 : 0;
  }
  get prefix() {
    return this.id + "." + this.zone + ".";
  }
  returnPath?: { floors: Floor[]; items: Item[]; end: number };
  get name() {
    return chapters[this.id][1];
  }
  get playing() {
    return this.mode === "field" || this.mode === "battle";
  }
  scene(m: Mode) {
    this.mode = m;
    this.guardPressed = false;
    this.time = 0;
    this.g.cancel();
    this.g.release();
    this.g.lock = this.g.roll = 0;
    this.g.punch = -1;
    this.g.vx = this.g.vy = 0;
    this.g.guard = false;
    this.g.preview = "";
  }
  note(m: string) {
    this.message = m;
    this.ttl = 2.8;
  }
  reward(id: string, xp: number, c: number) {
    if (this.s.flags[id]) return false;
    this.s.flags[id] = true;
    this.s.xp += xp;
    this.s.coins += c;
    this.persist();
    return true;
  }
  retry() {
    if (this.mode !== "lost") return;
    this.hp = this.max;
    if (this.zone === 3) {
      this.build();
      return;
    }
    this.scene("field");
    this.g.x = this.lastSafe;
    this.g.y = (this.floors.find((l) => l.x === this.lastSafe)?.y ?? 0) + 0.3;
    this.g.ground = false;
    this.g.jumps =
      this.g.hurt =
      this.lock =
      this.comboTimer =
      this.pauseHit =
        0;
    this.inv = 2;
    this.projectiles = [];
    this.note("Health restored · Keep moving right");
  }
  build() {
    this.cave = false;
    this.resonance = 0;
    this.returnPath = undefined;
    const g = this.g;
    this.ttl = 0;
    this.lastSafe = this.wall = this.wallTime = this.pauseHit = 0;
    g.x = 0;
    g.y = 0;
    g.ground = true;
    g.jumps = 0;
    g.dir = g.face = 1;
    g.preview = "";
    g.beat = 0;
    g.hurt = g.land = g.dash = 0;
    this.projectiles = [];
    this.comboHits = this.comboTimer = this.checkpoint = 0;
    this.items = [];
    this.floors = [];
    this.seal = 0;
    this.ice =
      this.dash =
      this.hold =
      this.inv =
      this.lost =
      this.flash =
      this.lock =
        0;
    this.scene("field");
    const land = (
      x: number,
      y: number,
      w: number,
      moving = false,
      hidden = false,
    ) => this.floors.push({ x, y, w, base: y, moving, hidden });
    const add = (x: number, y: number, kind: string, n: number, hp = 1) => {
      const id = this.prefix + kind + n;
      if (this.s.flags[id] && kind !== "bot" && kind !== "friend") {
        if (kind === "seal") this.seal++;
        return;
      }
      const species =
        kind === "bot"
          ? [
              [0, 1, 2],
              [3, 4, 1],
              [2, 4, 5],
            ][this.zone][Math.floor((n - 2) / 3)]
          : undefined;
      if (species !== undefined)
        hp = Math.round(hp * [0.8, 0.92, 1.16, 0.88, 1.26, 2.15][species]);
      this.items.push({
        x,
        y,
        homeY: y,
        base: x,
        kind,
        id,
        hp,
        max: hp,
        time: 0,
        species,
        stun: 0,
        kick: 0,
        rise: 0,
      });
    };
    if (this.zone === 3) {
      this.barrier = true;
      this.destination = 11;
      land(4, 0, 16);
      this.bx = 11;
      this.boss = this.maxBoss;
      this.phase = this.cycle = 0;
      this.attack = 2;
      this.scene("challenge");
      return;
    }
    const seed = this.id * 3 + this.zone,
      n = 10 + (seed % 3);
    for (let i = 0; i <= n; i++) {
      const x = i * 12,
        y =
          this.id === 0
            ? skyline[this.zone][i]
            : i === 0 || i === n
              ? 0
              : Math.round(Math.sin((i + seed) * 1.7) * 1.55);
      land(
        x,
        y,
        i === 0 || i === n
          ? 6
          : this.id === 0
            ? [5.93, 5.46, 5.96, 5.82, 5.01][(i + this.zone) % 5]
            : 5.1,
      );
      if (!this.id) {
        const floor = this.floors.at(-1)!;
        if (i === 4 || i === 7 || (i === 10 && i < n)) {
          floor.bridge = true;
          floor.crack = 0;
        }
        if (i && i < n && i % 3 === 2) {
          land(x - 7, y + 6.3, 3.4, true);
          land(x + 3, y + 7.4, 3.2);
          add(x + 3, y + 8.7, "vein", i);
        }
        if (i === 5) add(x + 4, y + 1, "save", i);
      }
      if (i === 0) {
        add(4, 1, "friend", 0);
        continue;
      }
      if (i === n) {
        this.end = x;
        add(x, y + 1, "gate", 0);
        continue;
      }
      if (i % 3 === 1) {
        land(x - 3, y + 4, 3.35);
        add(x - 3, y + 5.3, "shard", i);
      }
      if (i === 2 || i === 5 || i === 8) {
        add(x + 2, y + 1.6, "seal", i);
        add(x - 2, y + 1.65, "bot", i, 55 + this.id * 10 + this.zone * 8);
      } else if (i % 3 === 0) {
        land(x + 1, y + 4.2, 3.2, true);
        add(x + 1, y + 5.5, "chest", i);
      }
      if (i === 1 || i === 4 || i === 7 || i === 9)
        add(x + 2, y + 1.7, "buff", i);
      if (i === 3 && !this.s.flags[this.prefix + "cavern"]) {
        add(x + 1, y + 6, "portal", i);
      }
      if (i === 6) {
        land(x + 2, y + 9, 3.1, false, true);
        add(x + 2, y + 10.4, "secret", i);
      }
      if (i === 3 || i === 7) add(x, y + 0.1, "trap", i);
    }
    this.note("Move right · Gates open automatically");
    this.persist();
  }
  enterCave() {
    this.returnPath = { floors: this.floors, items: this.items, end: this.end };
    this.backX = this.g.x;
    this.backY = this.g.y;
    this.cave = true;
    this.echo = 0;
    this.g.x = 0;
    this.g.y = 0;
    this.g.vy = this.g.vx = 0;
    this.g.jumps = 0;
    this.lastSafe = 0;
    this.end = 72;
    this.items = [];
    this.floors = [];
    this.resonance = 0;
    for (let i = 0; i <= 9; i++) {
      const x = i * 8,
        y =
          i === 0 || i === 9
            ? 0
            : Math.round(3 * Math.sin((i + this.id) * 1.2));
      this.floors.push({
        x,
        y,
        w: 3.42,
        base: y,
        moving: i % 3 === 1,
        hidden: false,
      });
      this.items.push({
        x,
        y: y + 1.4,
        base: x,
        kind: i === 0 ? "exit" : i === 9 ? "vault" : i % 2 ? "crystal" : "trap",
        hp: 1,
        time: 0,
        id: "c" + i,
      });
    }
    this.note("Bonus · Collect 4 lights for treasure");
    this.sound("charge");
  }
  exitCave() {
    if (!this.returnPath) return;
    Object.assign(this, this.returnPath);
    this.cave = false;
    this.returnPath = undefined;
    if (this.s.flags[this.prefix + "cavern"])
      for (const item of this.items) if (item.kind === "portal") item.hp = 0;
    this.lastSafe =
      this.floors.find(
        (l) => l.w >= 4 && !l.bridge && Math.abs(l.x - this.backX) < l.w,
      )?.x ?? 0;
    this.g.x = this.backX + 2.2;
    this.g.y = this.backY;
    this.g.vy = 0;
    this.g.ground = false;
  }
  get finishX() {
    return this.end - 1.72;
  }
  get objective() {
    if (this.cave) return "Head to the exit →";
    if (this.zone === 3) {
      if (this.attack <= 0.85) return this.warning;
      if (this.barrier) return "Shield up · Dodge";
      return Math.abs(this.g.x - this.bx) > 4
        ? "Move closer and hit"
        : "Strike now!";
    }
    return this.zone === 2 ? "Reach the boss gate →" : "Head to the gate →";
  }
  skip() {
    const s = this.s;
    if (this.mode === "opening") {
      s.seen = true;
      this.persist();
      this.scene("field");
      this.g.land = 0.17;
    } else if (this.mode === "challenge") {
      this.scene("battle");
      this.attack = 2.2;
    } else if (this.mode === "fall") {
      this.reward(this.id + ".boss", 240, 60);
      s.done = Math.max(s.done, this.id + 1);
      s.checks[this.id] = 0;
      this.scene("reward");
      this.persist();
    } else if (this.mode === "transform") {
      this.scene(this.transformBack);
      this.buff[7] = this.s.done === 10 ? 16 : 10;
      this.inv = 1;
    }
  }
  jump() {
    const g = this.g;
    if (!this.playing || this.lock || !g.free) return;
    if (this.wall && !g.ground) {
      g.vy = 16;
      g.vx = -this.wall * 10;
      g.dir = -this.wall;
      g.jumps = 1;
      g.dash = 0.135;
      g.kickoff = 0.28;
      this.wall = 0;
      this.wallTime = 0.44;
      this.sound("jump");
      return;
    }
    if (this.buff[6] || (this.id === 5 && this.s.done >= 6))
      g.jumps = Math.min(g.jumps, 1);
    g.jumpDown();
  }
  special() {
    if (!this.playing || this.lock > 0) return;
    if (this.energy >= 100 && !this.buff[7]) {
      this.energy = 0;
      this.form();
      return;
    }
    if (!this.g.free) return;
    if (Math.abs(this.g.vertical) > 0.55 || Math.abs(this.g.stick) > 0.58) {
      this.g.direction(this.g.stick, this.g.vertical);
      return;
    }
    if (this.g.cd > 0) return;
    const g = this.g;
    g.cd = Math.max(1.1, 3.3 - this.s.levels[2] * 0.1);
    this.inv = 0.41;
    if (this.power) {
      if (g.hero === 0) this.energy = Math.min(100, this.energy + 12);
      if (g.hero === 1) this.buff[1] = 2;
      if (g.hero === 2) {
        g.vy = 13;
        g.ground = false;
        this.buff[6] = 1.2;
      }
      if (g.hero === 3) this.buff[3] = 1.7;
      if (g.hero === 4) this.hp = Math.min(this.max, this.hp + 6);
    }
    this.hit([8, 6, 9, 7, 8][g.hero], [32, 43, 28, 33, 38][g.hero]);
    this.dash = 0.16;
    g.dash = 0.16;
    g.vx = g.dir * (this.s.done ? 27 : 15);
    g.perform("follow", 0.25);
    this.sound("thunder");
    if (this.s.done >= 4 && !g.ground) {
      this.ice = 3;
      this.iceX = g.x + 4 * g.dir;
      this.iceY = g.y - 0.45;
    }
    if (this.s.done >= 8)
      g.x = clamp(g.x + g.dir * 3, -4, this.zone === 3 ? 18 : this.end + 3);
    if (this.s.done >= 9) this.buff[3] = 2;
  }
  form() {
    this.transformBack = this.mode;
    this.scene("transform");
    this.sound("charge");
  }
  aim() {
    const g = this.g;
    const target = this.items
      .filter((o) => o.kind === "bot" && o.hp > 0 && Math.abs(g.x - o.x) < 6)
      .sort((a, b) => Math.abs(a.x - g.x) - Math.abs(b.x - g.x))[0];
    g.tx = g.rival.x =
      this.zone === 3 ? this.bx : (target?.x ?? g.x + g.dir * 6);
    g.ty = this.zone === 3 ? 4.2 : (target?.y ?? g.y + 2);
    g.rival.y = g.ty - 1.7;
  }
  strike(held = false) {
    const g = this.g;
    if (!this.playing || this.lock || (g.guard && !g.counter)) return;
    this.aim();
    if (held) g.press();
    else g.strike();
  }
  burst(x: number, y: number) {
    this.comboHits = this.comboTimer > 0 ? this.comboHits + 1 : 1;
    this.comboTimer = 0.95;
    this.impact = 0.27;
    const g = this.g;
    g.connected = true;
    g.flash = 0;
    g.confirmed = g.combo;
    this.pauseHit = g.combo === 3 || g.revenge ? 0.082 : 0.045;
    if (g.combo === 3) this.sound("heavy");

    this.ix = x;
    this.iy = y;
    this.sound("hit");
  }
  hit(range: number, dmg: number) {
    const g = this.g,
      s = this.s;
    dmg = Math.round(
      (dmg +
        this.power * 2 +
        s.levels[0] * 1.8 +
        level(s) * 0.38 +
        (s.done >= 3 ? 4 : 0)) *
        (this.buff[0] ? 1.5 : 1) *
        (this.buff[1] ? 1.35 : 1) *
        (this.buff[7] ? 2 : 1),
    );
    const near = (x: number) =>
      Math.abs(x - g.x) < range && (range > 5 || (x - g.x) * g.dir > -0.65);
    for (const o of this.items)
      if (
        o.hp > 0 &&
        o.kind === "bot" &&
        near(o.x) &&
        Math.abs(o.y - g.y - 1.7) < 3
      ) {
        const heavy =
          g.combo === 3 || g.revenge || g.smash || g.action === "quake";
        const defended = o.species === 4 && o.warning && !heavy && g.ground;
        o.hp -= defended ? Math.ceil(dmg * 0.3) : dmg;
        o.kick = g.dir * (heavy ? 7.6 : 3.2);
        o.stun = defended ? 0.06 : heavy ? 0.38 : 0.18;
        o.rise = ["upper", "rise", "vault", "linkSky"].includes(g.action)
          ? 9
          : heavy
            ? 4
            : 0;
        if (defended) this.note("Armored · Use a rising hit");
        this.burst(o.x, o.y);
        this.energy += 15;
        if (o.hp <= 0) {
          this.reward(o.id, 20, 4);
          this.note("Guard defeated");
          this.hp = Math.min(this.max, this.hp + 6);
        }
      }
    if (this.mode === "battle" && near(this.bx) && g.y < 7) {
      if (this.barrier) {
        this.sound("block");
        this.note("The shield drops after the first attack");
        return;
      }
      this.burst(
        this.bx - Math.sign(this.bx - g.x) * 2.35,
        Math.max(2, g.y + 1.8),
      );
      this.energy += 10;
      this.flash = 0.13;
      this.boss = Math.max(
        this.phase === 2 ? 0 : (this.maxBoss * (2 - this.phase)) / 3 - 0.01,
        this.boss - dmg,
      );
      if (!this.boss) {
        this.scene("fall");
        this.sound("thunder");
        return;
      }
      const phase = Math.min(2, Math.floor((1 - this.boss / this.maxBoss) * 3));
      if (phase > this.phase) {
        this.phase = phase;
        this.armourTime = 0.85;
        if (this.id === 0 && phase === 1)
          this.floors = [0, -1, 1].map((side) => ({
            x: 4 + side * 10.62,
            y: 0,
            base: 0,
            w: 5.31,
            moving: !!side,
            hidden: false,
          }));
        this.barrier = true;
        this.attack = 1.9;
        this.sound("charge");
        this.note(["", "II · FLOOR BREAKING", "III · CORE EXPOSED"][phase]);
        this.inv = 0.6;
      }
    }
    this.energy = Math.min(this.energy, 100);
  }
  hurt(n: number) {
    const g = this.g;
    if (g.safe || g.roll > 0.14) return;
    if (g.guard && g.guardTime <= 0.12 && !this.inv) {
      g.riposte = 0.28;
      g.counter = 0.38;
      g.blockSpark = 0.21;
      g.perform("braceHit", 0.19);
      this.energy = Math.min(100, this.energy + 18);
      this.inv = 0.63;
      this.note("PERFECT BLOCK · HIT");
      this.sound("block");
      return;
    }
    if (this.inv || this.buff[2] || this.buff[5] || !this.playing) return;
    this.hp = Math.max(
      0,
      this.hp - Math.ceil(n * (g.guard ? 0.21 : 1) * (1 + this.s.cycle * 0.22)),
    );
    this.inv = 0.85;
    this.sound("hit");
    if (!g.guard) {
      g.cancel();
      g.hurt = 0.27;
      g.lock = 0.18;
      g.punch = -1;
      this.lock = 0.18;
      g.vx = -g.dir * 7;
      g.vy = 5;
      g.ground = false;
    }
    if (!this.hp) this.scene("lost");
  }
  get pattern() {
    return this.cycle % 2 === 0 ? this.id : (this.id + this.phase + 1) % 10;
  }
  get warning() {
    return [
      "Jump",
      "Avoid the roots",
      "Slip between lava jets",
      "Stay grounded",
      "Dodge the presses",
      "Escape the rising water",
      "Dodge the lightning",
      "Avoid the shadows",
      "Get inside the ring",
      "Jump over the pulse",
    ][this.pattern];
  }
  get wave() {
    return this.attack <= 0 && this.attack > -0.58;
  }
  get zones(): number[][] {
    const x = this.target,
      k = clamp(-this.attack / 0.58);
    switch (this.pattern) {
      case 0:
        return [[4, 16, 0, 1.45]];
      case 1:
        return [[x, 3.5, 0, 8]];
      case 2:
        return [
          [x - 5, 1.7, 0, 5],
          [x, 1.3, 0, 5],
          [x + 5, 1.7, 0, 5],
        ];
      case 3:
        return [[4, 16, 1.8, 6]];
      case 4:
        return [
          [-5, 5 + 3 * k, 0, 8],
          [14, 5 + 2 * k, 0, 8],
        ];
      case 5:
        return [[4, 16, 0, 1 + 1.5 * k]];
      case 6:
        return [[x - 3 + 6 * k, 1.8, 0, 9]];
      case 7:
        return [
          [x, 2, 0, 8],
          [8 - x, 2, 0, 8],
        ];
      case 8:
        return [
          [x - 11, 8, 0, 8],
          [x + 11, 8, 0, 8],
        ];
      default:
        return [
          [4, 16, 0, 1.05],
          [x, 1.5, 0, 7],
        ];
    }
  }
  bossStep(dt: number) {
    const g = this.g,
      old = this.attack;
    this.attack -= dt;
    this.bx += (this.destination - this.bx) * Math.min(1, dt * 6);
    if (old > 0.79 && this.attack <= 0.79) this.target = g.x;
    if (old > 0 && this.attack <= 0) this.sound("thunder");
    if (
      this.wave &&
      this.zones.some(
        ([x, w, y, h]) =>
          Math.abs(g.x - x) < w && g.y + 0.12 >= y && g.y < y + h,
      )
    )
      this.hurt(17 + this.id * 1.7 + this.phase * 3);
    if (this.attack < -0.62) {
      this.barrier = false;
      this.attack = 2.7 - this.phase * 0.22 - this.id * 0.027;
      this.cycle++;
      this.destination = clamp(
        g.x + (g.x > 6 ? -1 : 1) * (5 + (this.id % 3)),
        -6,
        15,
      );
    }
  }
  private advance() {
    if (this.mode !== "field" || this.zone >= 3 || this.cave) return;
    this.reward(this.prefix + "door", 45, 8);
    this.zone++;
    this.s.checks[this.id] = Math.max(this.zone, this.s.checks[this.id]);
    this.hp = this.zone === 3 ? this.max : Math.min(this.max, this.hp + 40);
    this.sound("charge");
    this.build();
    if (this.zone < 3)
      this.note(
        "✓ Route " +
          this.zone +
          " complete · " +
          regions[this.id].split(" · ")[this.zone],
      );
    this.persist();
  }
  grab(o: Item) {
    const g = this.g,
      s = this.s;
    if (o.kind === "save") {
      if (this.checkpoint !== o.base) {
        this.checkpoint = o.base;
        this.hp = Math.min(this.max, this.hp + 24);
        this.note("Shelter · Health restored");
        this.sound("blink");
      }
      return;
    }
    if (o.kind === "vein") {
      o.hp = 0;
      this.reward(o.id, 35, 15);
      this.note("Sky ore · +15 crystals");
      this.sound("blink");
      return;
    }
    if (o.kind === "portal") {
      this.note("Bonus cave · Hold shield to enter");
      if (g.guard) this.enterCave();
      return;
    }
    if (o.kind === "exit") {
      if (this.echo && g.guard) this.exitCave();
      return;
    }
    if (o.kind === "crystal") {
      this.resonance++;
      o.hp = 0;
      this.sound("blink");
      return;
    }
    if (o.kind === "vault") {
      if (this.resonance < 4) {
        this.exitCave();
        this.note("Back on track · Move right");
        return;
      }
      this.reward(this.prefix + "cavern", 130, 45);
      this.exitCave();
      this.note("Echo treasure · +45 crystals");
      this.buff[7] = 12;
      return;
    }
    if (o.kind === "gate") {
      if (this.items.includes(o)) this.advance();
      return;
    }
    if (o.kind === "friend") {
      if (!s.flags[this.prefix + "quest"])
        this.note("Bonus · Find memories up high");
      return;
    }
    if (o.kind === "bot" || o.kind === "trap") return;
    if (o.kind === "secret" && s.done <= this.id) {
      this.note("Hidden vault · Return with the boss power");
      return;
    }
    o.hp = 0;
    this.sound("charge");
    if (o.kind === "buff") {
      const k = (this.id + this.zone + Number(o.id.slice(-1)) * 3) % 8;
      this.note(magic[k]);
      if (k === 4) this.hp = Math.min(this.max, this.hp + 50);
      else if (k === 7) this.form();
      else this.buff[k] = 8;
    } else {
      this.reward(
        o.id,
        o.kind === "secret" ? 90 : 25,
        o.kind === "secret" ? 40 : 8,
      );
      if (o.kind === "seal") {
        this.seal++;
        this.note("Bonus seal · " + this.seal + "/3");
      } else if (o.kind === "shard") {
        const left = this.items.filter(
          (a) => a.hp > 0 && a.kind === "shard",
        ).length;
        if (!left) {
          this.reward(this.prefix + "quest", 75, 30);
          this.note("NOVA · Memories restored! +30 crystals");
        } else this.note("Bonus memory · Remaining " + left);
      } else {
        this.note(
          o.kind === "secret"
            ? "Hidden vault · +40 crystals"
            : "Chest · +8 crystals",
        );
        g.beat = g.span = 0.7;
        g.performance = "unseal";
        this.energy = Math.min(100, this.energy + 30);
      }
    }
  }
  enemy(o: Item, d: number) {
    const type = o.species ?? 0,
      g = this.g,
      dist = Math.abs(o.x - g.x),
      dir = Math.sign(g.x - o.x) || 1;
    const period = [2.2, 2.6, 2.85, 1.94, 2.65, 2.36][type];
    const active = dist < 12;
    o.stun = Math.max(0, (o.stun || 0) - d);
    const old = o.time;
    if (!o.stun && active) o.time = (o.time + d) % period;
    const fire = period - 0.47;
    o.warning = active && !o.stun && o.time >= fire - 0.54 && o.time < fire;
    if (o.warning && old < fire - 0.54) o.focus = g.x;
    const height = o.homeY ?? o.y;
    o.rise = (o.rise || 0) - d * 31;
    o.y = Math.max(height, o.y + o.rise * d);
    if (o.y <= height) o.rise = 0;
    if ((type === 1 || type === 3) && !o.stun)
      o.y = height + 0.45 + 0.61 * Math.sin(o.time * 3);
    if (o.kick) {
      o.x += o.kick * d;
      o.kick *= Math.exp(-9 * d);
    }
    const speed = [1.7, 2.8, 1.28, 3.25, 1.41, 2.9][type];
    if (active && !o.stun && !o.warning && dist > 2.12) o.x += dir * speed * d;
    o.x = clamp(o.x, o.base - 2.4, o.base + 5.36);
    if (old < fire && o.time >= fire) {
      if (type === 0 || type === 3) {
        for (const vy of type === 3 ? [0, 1.65] : [0])
          this.projectiles.push({
            x: o.x,
            y: o.y + vy,
            vx: dir * (type === 3 ? 11 : 8),
            life: 1.27,
          });
      } else if (type === 1 || type === 4) {
        o.kick = dir * 19;
      } else if (
        Math.abs(g.x - (o.focus ?? o.x)) < (type === 5 ? 4.5 : 2.86) &&
        Math.abs(g.y + 1.62 - height) < 2.9
      )
        this.hurt(type === 5 ? 21 : 14);
    }
    if (
      !o.stun &&
      o.time >= fire &&
      dist < 2.38 &&
      Math.abs(g.y + 1.6 - o.y) < 2.15
    )
      this.hurt(10 + type + this.id);
  }
  tick(dt: number, x = 0, guard = false, flight = false, vertical = 0) {
    const g = this.g;
    this.time += dt;
    if (this.pauseHit > 0) {
      this.pauseHit = Math.max(0, this.pauseHit - dt);
      return;
    }
    if (!this.playing) g.t += dt;
    this.clock += dt;
    if (!this.playing) {
      this.impact = Math.max(0, this.impact - dt);
      this.flash = Math.max(0, this.flash - dt);
      const seconds = {
        opening: 12,
        challenge: 4.6,
        fall: 2.5,
        transform: 1.05,
        reward: Infinity,
        lost: Infinity,
        ending: Infinity,
        field: 0,
        battle: 0,
      };
      if (this.time >= seconds[this.mode]) this.skip();
      return;
    }
    for (const k of [
      "inv",
      "chain",
      "hold",
      "impact",
      "flash",
      "dash",
      "ttl",
      "lock",
      "ice",
    ] as const)
      this[k] = Math.max(0, this[k] - dt);
    this.buff = this.buff.map((v) => Math.max(0, v - dt));
    this.armourTime = Math.max(0, this.armourTime - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    g.cd = Math.max(0, g.cd - dt);
    const slow = dt * (this.buff[3] ? 0.38 : 1);
    g.stick = x;
    g.vertical = vertical;
    g.jumpHeld = flight;
    this.aim();
    if (guard && !this.guardPressed) g.defend(x);
    if (!guard && this.guardPressed) g.release();
    this.guardPressed = guard;
    if (this.cave && !guard) this.echo = 1;
    if (this.cave && this.echo && g.guard) {
      this.exitCave();
      return;
    }
    const surfaces: number[][] = [];
    g.dropAllowed = false;
    const edge = this.zone === 3 ? 18 : this.end + 3;
    g.bounds = [-4, edge];
    g.mobility = 1 + this.s.levels[1] * 0.019;
    g.gravity = this.id === 5 ? 17 : 31;
    this.wallTime = Math.max(0, this.wallTime - dt);
    this.wall = 0;
    for (const l of this.floors) {
      if (l.hidden && this.s.done <= this.id) continue;
      if (l.bridge) {
        if (l.crack) {
          l.crack += dt;
          if (l.crack > 3.5) l.crack = 0;
        }
        if (
          !l.crack &&
          g.ground &&
          Math.abs(g.x - l.x) < l.w &&
          Math.abs(g.y - l.y) < 0.08
        ) {
          l.crack = 0.001;
          this.sound("wall");
        }
        if ((l.crack || 0) > 1.48) continue;
      }
      const y = l.y;
      if (l.moving) {
        l.y =
          this.id === 0 && this.zone === 3
            ? Math.sign(l.x - 4) *
              Math.sin(this.clock * 1.78) *
              (this.phase === 2 ? 1.45 : 0.82) *
              Math.min(1, (0.85 - this.armourTime) * 2)
            : l.base + Math.sin(this.clock * 1.75) * 1.05;
        if (
          g.ground &&
          Math.abs(g.x - l.x) <= l.w + 0.18 &&
          Math.abs(g.y - y) < 0.01
        )
          g.y = l.y;
      }
      if (Math.abs(g.x - l.x) > l.w + 3) continue;
      surfaces.push([l.x - l.w - 0.18, l.x + l.w + 0.18, l.y]);
      if (
        g.ground &&
        Math.abs(l.y - g.y) < 0.025 &&
        Math.abs(g.x - l.x) <= l.w + 0.18
      ) {
        g.dropAllowed = l.w < 4 && !this.cave;
        if (!l.bridge && (l.w >= 4 || this.cave)) this.lastSafe = l.x;
      }
      const dir = Math.sign(l.x - g.x);
      if (
        (l.w >= 4 || vertical > 0.45) &&
        !this.wallTime &&
        g.vy <= 1 &&
        !g.ground &&
        Math.abs(Math.abs(l.x - g.x) - l.w) < 0.54 &&
        g.y < l.y - 0.06 &&
        g.y > l.y - 3.7 &&
        dir * x > 0.28
      ) {
        this.wall = dir;
        g.vx = 0;
        g.vy = Math.max(g.vy, vertical > 0.4 ? 7 : -2.4);
        g.kickoff = 0.15;
        if (g.y > l.y - 1.28 && vertical >= 0 && g.vy <= 1) {
          g.x = l.x - dir * (l.w - 0.32);
          g.y = l.y;
          g.vy = 0;
          g.ground = true;
          g.jumps = 0;
          this.wall = 0;
          g.perform("ledgeVault", 0.27);
        }
      }
    }
    if (this.ice) surfaces.push([this.iceX - 4, this.iceX + 4, this.iceY]);
    g.terrain = surfaces.sort((a, b) => b[2] - a[2]);
    if (this.id === 3) g.slip = 0.03;
    if (flight && this.s.done >= 7 && g.vy < -2) {
      g.vy = -2;
      g.preview = "glide";
      g.phase = g.t % 1;
    } else g.preview = "";
    const was = g.ground,
      fallSpeed = g.vy;
    g.advance(this.wall ? 0 : x, dt);
    if (this.wall) {
      g.preview = "wallRun";
      g.phase = (g.t * 1.42) % 1;
    }
    if (!was && g.ground && fallSpeed < -13 && g.punch < 0)
      g.perform("vaultLand", 0.21);
    if (this.id === 6 && !g.ground) g.vx += Math.sin(g.t * 2) * dt * 21;
    if (g.punch >= 0 && !g.connected) {
      const point = tip(g);
      if (point) {
        const heavy = g.combo === 3 || g.revenge;
        const skill = ["surge", "vault", "quake", "reversal"].includes(
          g.action,
        );
        const reach = Math.abs(point[0] - g.x) + (this.zone === 3 ? 2.8 : 1.23);
        this.hit(
          skill ? Math.max(reach, 5.7) : reach,
          (heavy ? 29 : skill ? 24 : 15) + Math.round(g.smash * 20),
        );
        if (g.connected) {
          this.ix = point[0];
          this.iy = point[1];
        }
        if (!this.playing) return;
      }
    }
    if (g.y < -7) {
      g.x = clamp(this.lastSafe, 0, edge);
      g.y = (this.floors.find((l) => l.x === g.x)?.y ?? 0) + 3;
      g.vy = 0;
      g.jumps = 0;
      this.hurt(12);
      if (this.zone !== 3) this.note("Jump again in midair to go farther");
      return;
    }
    // The finish line spans the full jump height. Resolve it before hazards.
    if (this.mode === "field" && g.x >= this.finishX) {
      if (this.cave) {
        const vault = this.items.find((o) => o.kind === "vault");
        if (vault) this.grab(vault);
      } else this.advance();
      return;
    }
    for (const shot of this.projectiles) {
      shot.life -= dt;
      shot.x += slow * shot.vx;
      if (
        Math.abs(g.x - shot.x) < 1.24 &&
        Math.abs(g.y + 1.8 - shot.y) < 1.47
      ) {
        this.hurt(12);
        shot.life = 0;
      }
    }
    if (this.projectiles.length)
      this.projectiles = this.projectiles.filter((o) => o.life > 0);
    if (this.zone === 3) {
      g.tx = this.bx;
      g.ty = 4.2;
      this.bossStep(slow);
    } else {
      g.tx = g.x + g.dir * 6;
      g.ty = g.y + 2;
      for (const o of this.items) {
        if (o.hp <= 0) continue;
        if (o.kind === "bot") {
          this.enemy(o, slow);
        } else if (o.kind === "trap") {
          o.time += slow;
          if (
            Math.sin(o.time * 2) > 0.36 &&
            Math.abs(o.x - g.x) < 1.65 &&
            Math.abs(g.y - o.y) < 1.4
          )
            this.hurt(12);
        } else if (
          Math.abs(g.x - o.x) <
            (this.s.done >= 5 && ["shard", "buff"].includes(o.kind)
              ? 4
              : 1.72) &&
          Math.abs(g.y + 1.5 - o.y) < 2.35
        ) {
          this.grab(o);
          if (!this.playing || o.kind === "gate" || this.items.indexOf(o) < 0)
            break;
        }
      }
    }
  }
}
