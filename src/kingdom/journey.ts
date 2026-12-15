import { Sim, clamp, smooth } from "../sim.ts";
import { bank } from "../baked.ts";
import clips from "./clips.json" with { type: "json" };
// Both simulation and visuals read the exact same Story-only Blender samples.
for (const [i, actions] of clips.entries()) Object.assign(bank[i], actions);
import { tip } from "../motion.ts";
const { abs, sin, cos, min, max, sign, PI } = Math;
// Each letter is a ten-metre span. The route is continuous across chapter beats.
// _ gap, + ascent, - descent, ^ upper trail, ~ lift, ! collapsing, | split lane, * lightning
export const roads = [
  [
    "After the fall",
    "Reach the bell tower",
    "FURY",
    "Volt… if you can hear me, run.",
    "...a.._...w.^.._..k...",
  ],
  [
    "The bell tower",
    "Follow Fury’s signal",
    "VOLT",
    "Three bells. That was our signal. She’s still out there.",
    "..+.+.b..^._..g..-.-..p.^^..m.",
  ],
  [
    "Glass causeway",
    "Lead Fury across the bridge",
    "FURY",
    "I slipped the chains, Volt. The glass won’t hold!",
    "..!..k.!_..!!..t..!.._..!!.p..!..",
  ],
  [
    "The watch",
    "Reach the forest gate",
    "VOLT",
    "Fury made it across. I’ll draw the pack away.",
    ".g.^.p..|..m..^.....r...",
  ],
  [
    "Wings of the lost",
    "Steer through the rings",
    "FURY",
    "Open your arms. The wind knows the way.",
    "flight",
  ],
  [
    "Rootsong",
    "Track the amber lights",
    "FURY",
    "The roots remember every voice. Listen.",
    "..a.^.+.w.~.+..g.^..a.-._..-.^..w...",
  ],
  [
    "The high canopy",
    "Climb to the green shrine",
    "VOLT",
    "I can see your scarf in the branches. Hold on.",
    "..+..~.w..+..^._.a..~.+.g..~..w..^..",
  ],
  [
    "A borrowed heartbeat",
    "Follow the winged echoes",
    "FURY",
    "When your heart stopped I gave you half of mine.",
    "..w..-.a..|..^..g.+.a.~.w.._..-..g..^..",
  ],
  [
    "Fury’s memory",
    "Run to the last lantern",
    "FURY",
    "I was here before the fall. This is how I found you.",
    "...a..a..^.w..*..g..!.._..a..~..w..g...^..a..*..!..+..g..a...",
  ],
  [
    "The hollow",
    "Cross the hunting grounds",
    "VOLT",
    "I remember now. We used to race through here.",
    "..a..a.+.g..^..w..|.a..-._.a..^.g..w.a..",
  ],
  [
    "Run, little spark",
    "Outrun the guardian",
    "FURY",
    "Behind you! Don’t turn around. Just keep moving.",
    ".....!.._...!...|....!!.._...!..!..._...!!....",
  ],
  [
    "Cinder steps",
    "Dodge the falling embers",
    "VOLT",
    "Ash on the wind. We’re above the clouds again.",
    "...*..w.+..*..g..^..*..a.-..*..|..w..g..",
  ],
  [
    "Into the fire",
    "Fly past the storm",
    "VOLT",
    "Fury, keep talking. Your voice cuts through the storm.",
    "flight",
  ],
  [
    "The last procession",
    "Reach the ruined crown",
    "FURY",
    "That giant carried us out of the fire when we were small.",
    "..g.^.w..*.a..+..g..|..w..~.a..*..g..^..w..",
  ],
  [
    "Eclipse",
    "Break through to Fury",
    "VOLT",
    "It’s the crown. It’s making him do this.",
    "...!.a..*.w..!..g..^..*..a..+.~..!..*..g...",
  ],
  [
    "The broken oath",
    "Free Titan from the crown",
    "FURY",
    "Break the crown, Volt. Not his heart.",
    "......",
  ],
];
export const last = roads.length - 1;
export type Floor = {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  type: string;
  drop: number;
  base: number;
};
export type Enemy = {
  cast?: number;
  pressure?: number;
  aim?: number;
  lane?: number;
  wound?: number;
  collision?: boolean;
  kind: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  max: number;
  dir: number;
  mode: string;
  t: number;
  vx: number;
  vy: number;
  flash: number;
  wind: number;
  home: number;
  base: number;
};
export type Spark = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  life: number;
  max: number;
};
export const blue = "#56eeff",
  gold = "#ffbc51",
  pink = "#ff3869";
export const key = "battleverse.kingdom.1";
export type Save = {
  part: number;
  checkpoint?: number;
  beacons: string[];
  wins: number;
};
export const fresh = (): Save => ({ part: 0, beacons: [], wins: 0 });
export type Input = {
  x: number;
  z: number;
  jump: boolean;
  hit: boolean;
  guard: boolean;
  skill: boolean;
  dash: boolean;
  lift: boolean;
  ult: boolean;
  tag: boolean;
};
export function blank(): Input {
  return {
    x: 0,
    z: 0,
    jump: false,
    hit: false,
    guard: false,
    skill: false,
    dash: false,
    lift: false,
    ult: false,
    tag: false,
  };
}
export class Chapter {
  g = new Sim();
  map: Floor[] = [];
  foes: Enemy[] = [];
  sparks: Spark[] = [];
  echoes: { id: string; x: number; y: number; z: number }[] = [];
  z = 0;
  hp = 100;
  energy = 32;
  time = 0;
  age = 0;
  zone = 0;
  respawn = 0;
  checkpoint = 0;
  freeze = 0;
  shake = 0;
  inv = 0;
  dash = 0;
  dashCD = 0;
  lock = 0;
  skillCD = 0;
  combo = 0;
  chain = 0;
  hits = 0;
  hitCD = 0;
  buffer = 0;
  jumpBuffer = 0;
  guardTime = 0;
  liftBuffer = 0;
  counter = 0;
  contact = { x: 0, y: 0, z: 0, life: 0, strong: false };
  bell = 0;
  style = 0;
  lastMoves: string[] = [];
  styleTime = 0;
  moveName = "";
  dodge = 0;
  skillQueue = 0;
  dashQueue = 0;
  furyTime = 0;
  slow = 0;
  finishTime = 0;
  gateSeen = false;
  shocks: { x: number; y: number; z: number; life: number; type: string }[] =
    [];
  markers: { x: number; y: number; broken: boolean }[] = [];
  bolts: { x: number; y: number; z: number; vx: number; life: number }[] = [];
  get grade() {
    return ["D", "C", "B", "A", "S", "SS", "SSS"][
      min(6, Math.floor(this.style / 35))
    ];
  }
  get regent() {
    return this.part === 3
      ? this.foes.find((e) => e.kind === "Regent")
      : undefined;
  }
  get showdown() {
    return !!this.regent && this.regent.hp > 0 && this.gateSeen;
  }
  rank(move: string, credit: number, label: string) {
    const repeat = this.lastMoves.includes(move);
    this.style = min(245, this.style + (repeat ? 3 : credit));
    this.lastMoves = [move, ...this.lastMoves.slice(0, 4)];
    this.moveName = label;
    this.styleTime = 4.5;
  }
  shock(x: number, y: number, z: number, type: string) {
    if (this.shocks.length >= 12) this.shocks.shift();
    this.shocks.push({ x, y, z, life: 0.74, type });
    this.burst(x, y + 0.25, z, type === "chain" ? blue : gold, 16, 10);
  }
  breakStone(x: number, y: number) {
    for (const m of this.markers)
      if (!m.broken && abs(m.x - x) < 2.9 && abs(m.y - y) < 3.6) {
        m.broken = true;
        this.shock(m.x, m.y, -2.4, "stone");
        this.energy = min(100, this.energy + 10);
        this.sound("shatter");
      }
  }
  windUp(e: Enemy) {
    e.mode = "wind";
    e.aim = this.g.x;
    e.lane = this.z;
    e.cast = (e.cast ?? 0) + 1;
    e.t = e.wind =
      e.kind === "Regent" ? (e.hp < e.max * 0.5 ? 0.59 : 0.94) : 0.86;
  }
  endRegent(e: Enemy) {
    this.finishTime = 1.68;
    this.slow = 0.9;
    this.inv = 2.4;
    this.freeze = 0.135;
    this.shake = 0.27;
    this.bolts = [];
    e.t = 1.42;
    e.vx = this.g.dir * 11;
    e.vy = 6;
    this.rank("crown", 50, "Crown breaker");
    this.sound("shatter");
    this.shock(e.x, e.base, e.z, "stone");
    this.say("FURY   /   The gate is open. Jump, Volt!", 3);
  }
  line = "";
  sayTime = 0;
  film = "";
  filmTime = 0;
  duration = 0;
  end = 0;
  trail = -19;
  phase = 0;
  bossHP = 100;
  cycle = 0;
  clock = 0;
  target = 0;
  move = 0;
  bossX = 36;
  bossFlash = 0;
  rage = 0;
  finishing = false;
  done = false;
  groundTime = 0;
  land = 0;
  echoPulse = 0;
  get boss() {
    return this.part === last;
  }
  get chase() {
    return this.part === 10;
  }
  get flying() {
    return this.row[4] === "flight";
  }
  get memory() {
    return this.g.hero === 1;
  }
  stormBuffer = 0;
  sparksHeld = 0;
  chargedStrike = false;
  tagCD = 0;
  tagBuffer = 0;
  relay = 0;
  duo = 0;
  contributors = 0;
  reserveCD = 0;
  get canTag() {
    return (
      !this.flying &&
      !this.boss &&
      this.part !== 8 &&
      !this.finishTime &&
      !this.respawn &&
      !this.film
    );
  }
  get duetReady() {
    return this.canTag && this.energy >= 100 && this.contributors === 3;
  }
  swap() {
    const g = this.g;
    const confirmed = g.connected && this.hitCD > 1.67;
    const rising = confirmed && g.action === "upper";
    const follow = confirmed || (this.hitCD > 1.72 && this.hits > 0);
    this.tagBuffer = 0;
    this.tagCD = follow ? 0.88 : 1.55;
    this.relay = 0.41;
    [this.skillCD, this.reserveCD] = [this.reserveCD, this.skillCD];
    this.shock(g.x, g.y + 1.3, this.z, "chain");
    this.sound("blink");
    g.hero = 1 - g.hero;
    g.connected = false;
    g.punch = -1;
    if (!follow) return;
    // Relay inherits the current launch instead of granting another double jump.
    if (rising && g.ground) {
      g.vy = 11.8;
      g.ground = false;
      g.jumps = 1;
      this.groundTime = 0;
    }
    const target = this.foes
      .filter(
        (e) =>
          e.hp > 0 &&
          e.mode !== "hide" &&
          abs(e.z - this.z) < 2.4 &&
          abs(e.x - g.x) < 6,
      )
      .sort((a, b) => abs(a.x - g.x) - abs(b.x - g.x))[0];
    if (target) {
      g.dir = g.face = sign(target.x - g.x) || g.dir;
      this.z += (target.z - this.z) * 0.52;
    }
    this.slow = 0.16;
    this.strike(g.ground ? "entry" : this.memory ? "diveIn" : "linkSky");
  }
  releaseStorm(dual: boolean) {
    const g = this.g;
    this.shake = 0.29;
    this.sound("storm");
    this.burst(g.x, g.y + 1.8, this.z, blue, dual ? 22 : 45, 19);
    if (dual) {
      this.freeze = 0.105;
      this.slow = 0.26;
      this.rank("duet", 48, "Twin Heartstorm");
      this.shock(g.x, g.y, this.z, "ground");
      this.burst(g.x, g.y + 1.6, this.z, pink, 20, 14);
    }
    for (const e of this.foes) {
      if (abs(g.x - e.x) >= (dual ? 15 : 12) || e.hp <= 0) continue;
      if (e.kind === "Regent") {
        if (!this.gateSeen) continue;
        e.hp -= dual ? 145 : 94;
        if (e.hp > 0) {
          e.mode = "stun";
          e.t = 0.95;
          e.flash = 0.19;
          continue;
        }
      }
      if (!dual) this.rank("heart", 31, "Heartstorm");
      e.hp = 0;
      e.mode = "dead";
      e.t = 0.76;
      e.vx = sign(e.x - g.x) * 13;
      e.vy = 10;
      if (e.kind === "Regent") this.endRegent(e);
    }
    if (this.boss && abs(g.x - this.bossX) < 14 && g.y + 2 >= this.anchor)
      this.bossHit(25);
  }
  get caught() {
    return this.foes.some(
      (e) => e.mode === "wind" && Math.abs(this.g.x - e.x) < 7,
    );
  }
  get far() {
    return this.part === 12;
  }
  debris: { x: number; y: number; collected: boolean }[] = [];
  get region() {
    return this.part < 5 ? 0 : this.part < 11 ? 1 : 2;
  }
  get part() {
    return this.save.part;
  }
  get row() {
    return roads[this.part];
  }

  get anchor() {
    return this.phase === 1 ? 4.5 : 0;
  }
  save: Save;
  persist: () => void;
  sound: (name: string) => void;
  constructor(save: Save, persist = () => {}, sound = (name: string) => {}) {
    this.save = save;
    this.persist = persist;
    this.sound = sound;
    this.build();
    const x =
      this.regent && save.checkpoint
        ? min(save.checkpoint, this.regent.home - 20)
        : save.checkpoint;
    if (
      x &&
      !this.boss &&
      x > 0 &&
      x < this.end &&
      (this.flying
        ? Number.isInteger(x / 144)
        : this.map.some((f) => f.type === "." && f.x === x))
    ) {
      this.checkpoint = x;
      this.film = "";
      this.reset();
    }
  }
  mark(x: number) {
    if (x <= this.checkpoint || x >= this.end) return;
    this.save.checkpoint = this.checkpoint = x;
    this.persist();
  }
  get jumpCue() {
    if (this.flying || this.boss || this.respawn || this.g.vx < 0) return "";
    const g = this.g;
    const span = Math.floor((g.x + 5) / 10);
    if (this.row[4][span] === "_") {
      if (g.jumps === 1 && g.vy < 2.6) return "Jump again";
      return g.jumps === 0 ? "Jump now" : "Keep moving right";
    }
    if (this.row[4][span + 1] !== "_") return "";
    if (!g.ground && g.jumps > 0) return "Keep moving right";
    return span * 10 + 5 - g.x < 2.3 ? "Jump now" : "Jump at the edge";
  }
  build() {
    this.shocks = [];
    this.bolts = [];
    this.markers = [];
    this.gateSeen = false;
    this.dodge =
      this.slow =
      this.finishTime =
      this.skillQueue =
      this.dashQueue =
      this.furyTime =
        0;
    this.map = [];
    this.foes = [];
    this.echoes = [];
    this.sparks = [];
    this.g = new Sim();
    this.g.hero = this.part === 2 || this.part === 8 ? 1 : 0;
    this.resetRelay();
    this.g.x = 0;
    this.g.tx = 8;
    this.z = 0;
    this.trail = -19;
    this.contact.life =
      this.liftBuffer =
      this.counter =
      this.bell =
      this.guardTime =
      this.hitCD =
      this.checkpoint =
      this.age =
      this.phase =
      this.cycle =
      this.shake =
      this.freeze =
      this.respawn =
      this.sayTime =
      this.dash =
      this.lock =
      this.rage =
      this.inv =
      this.hits =
      this.combo =
      this.buffer =
      this.jumpBuffer =
      this.skillCD =
      this.dashCD =
      this.land =
      this.groundTime =
      this.echoPulse =
      this.chain =
      this.bossFlash =
        0;
    this.bossHP = this.hp = 100;
    this.finishing = this.done = false;
    this.energy = max(this.energy, 30);
    this.clock = 3.6;
    this.move = 0;
    this.debris = [];
    if (this.flying) {
      this.g.ground = false;
      this.end = this.far ? 816 : 768;
      for (let i = 1; i * 24 < this.end; i++) {
        const x = i * 24,
          y = Math.sin(i * (this.far ? 2.2 : 1.36)) * 4.5;
        this.echo(x, y + 1.5, 0);
        this.debris.push({
          x: x + 13,
          y: (i % 2 ? 1 : -1) * (this.far ? 2.3 : 3.2),
          collected: false,
        });
      }
      this.cut("flight", 3.6);
      return;
    }
    let y = 0;
    const span = (x: number, y: number, type: string, z = 0, w = 5, d = 4.5) =>
      this.map.push({ x, y, z, w, d, type, base: y, drop: -1 });
    for (const [n, k] of [...this.row[4]].entries()) {
      const x = n * 10;
      if (k === "_") {
        this.echo(x, y + 3, 0);
        continue;
      }
      if (k === "+") y += 2.4;
      if (k === "-") y -= 2.4;
      span(
        x,
        y,
        k,
        k === "|" ? ((n + this.part) % 2 ? 2.2 : -2.2) : 0,
        5,
        k === "|" ? 2.3 : 4.5,
      );
      if (k === "^") {
        span(x, y + 3.35, "loft", -1.85, 4.2, 2);
        this.echo(x, y + 5, -1.85);
      }
      if (this.part < 4 && k === "^") {
        for (let m = 1; m <= 2; m++) {
          const lead = x + m * 9;
          span(lead, y + 3.35 + m * 0.52, "loft", -2.3, 4.6, 2.1);
          this.echo(lead, y + 5 + m * 0.52, -2.3);
        }
      }
      if (this.part < 4 && "aglpbt".includes(k))
        this.markers.push({ x: x - 2, y, broken: false });
      if ("awgkblpmtr".includes(k)) {
        const kind = (
            {
              m: "Oracle",
              t: "Phantom",
              r: "Regent",
              a: "Hound",
              p: "Hound",
              w: "Wisp",
              g: "Guard",
              k: "Kite",
              b: "Scarab",
              l: "Lynx",
            } as Record<string, string>
          )[k],
          hp =
            (k === "r"
              ? 390
              : k === "m"
                ? 78
                : k === "t"
                  ? 115
                  : this.part === 0 && k === "a"
                    ? 96
                    : kind === "Hound"
                      ? 56
                      : kind === "Wisp"
                        ? 44
                        : kind === "Kite"
                          ? 52
                          : kind === "Lynx"
                            ? 69
                            : 105) +
            this.region * 13;
        this.foes.push({
          x,
          y,
          z: 0,
          hp,
          max: hp,
          dir: -1,
          base: y,
          kind,
          home: x,
          t: 0.3,
          mode: "idle",
          vx: 0,
          vy: 0,
          flash: 0,
          wind: 0,
        });
        if (k === "p" || (this.part === 1 && k === "g"))
          this.foes.push({
            ...this.foes.at(-1)!,
            kind: k === "p" ? "Lynx" : "Hound",
            hp: 64,
            max: 64,
            x: x + 5,
            home: x + 5,
            z: -3,
            mode: "hide",
          });
      }
      if (!this.boss && n % 9 === 5 && k === ".")
        this.echo(x, y + 1.7, (n % 2 ? 1 : -1) * 2.25);
    }
    this.end = this.map.at(-1)!.x;
    if (this.part === 1) {
      const base = this.foes.find((e) => e.kind === "Guard")!;
      this.foes.push({
        ...base,
        x: 148,
        home: 148,
        z: 2.3,
        kind: "Wisp",
        hp: 44,
        max: 44,
      });
    }
    if (this.part === 0)
      for (const b of this.map) if ([70, 80, 90].includes(b.x)) b.type = "!";
    this.cut(
      this.part === 8
        ? "memory"
        : this.part === 0
          ? "wake"
          : this.boss
            ? "titan"
            : this.chase
              ? "pursuit"
              : "cross",
      this.part === 8
        ? 5
        : this.part === 0
          ? 11
          : this.boss
            ? 7
            : this.chase
              ? 4
              : 2.1,
    );
  }
  echo(x: number, y: number, z: number) {
    const id = this.part + "." + x;
    if (!this.save.beacons.includes(id)) this.echoes.push({ id, x, y, z });
  }
  cut(name: string, d: number) {
    this.film = name;
    this.filmTime = 0;
    this.duration = d;
    this.sound(name === "wake" ? "charge" : "thunder");
  }
  skip() {
    const s = this.film;
    this.film = "";
    this.filmTime = 0;
    if (s === "gate") {
      this.inv = 1.4;
      this.say("Break his guard with a launch or a counter", 2.6);
      return;
    }
    if (s === "heart") {
      this.done = true;
      this.save.wins++;
      this.save.part = 0;
      delete this.save.checkpoint;
      this.persist();
      this.sound("victory");
      return;
    }
    if (s === "rise" || s === "crown") {
      this.clock = 3.7;
      this.inv = 1;
      return;
    }
    this.say(this.row[2] + "   /   " + this.row[3], 4);
  }
  say(text: string, d = 2.4) {
    this.line = text;
    this.sayTime = d;
  }
  burst(x: number, y: number, z: number, color: string, n = 20, speed = 10) {
    for (let i = 0; i < n && this.sparks.length < 200; i++) {
      const a = Math.random() * PI * 2,
        v = (0.35 + Math.random()) * speed,
        l = 0.19 + Math.random() * 0.44;
      this.sparks.push({
        x,
        y,
        z,
        vx: v * cos(a),
        vy: v * sin(a) + 3,
        vz: Math.random() * 5 - 2.5,
        color: i % 4 ? color : "#fff6cb",
        life: l,
        max: l,
      });
    }
  }
  floor(x: number, z: number, top = Infinity) {
    let best: Floor | undefined;
    for (const f of this.map)
      if (
        f.y <= top &&
        f.drop < 1.7 &&
        abs(f.x - x) <= f.w + 0.12 &&
        abs(f.z - z) <= f.d + 0.12 &&
        (!best || f.y > best.y)
      )
        best = f;
    return best;
  }
  hurt(amount: number, dir: number) {
    if (
      this.inv > 0 ||
      this.dash > 0 ||
      this.rage > 0 ||
      this.respawn > 0 ||
      this.film
    )
      return;
    const g = this.g;
    if (g.guard && this.guardTime < 0.26) {
      this.inv = 0.65;
      this.energy = min(100, this.energy + 28);
      this.freeze = 0.094;
      this.counter = 0.84;
      this.rank("guard", 32, "Perfect guard");
      this.slow = 0.21;
      for (const e of this.foes)
        if (e.hp > 0 && e.mode === "rush" && abs(e.x - g.x) < 5) {
          e.mode = "stun";
          e.t = 0.84;
          e.vx = dir * 2;
          e.vy = 2;
          e.flash = 0.17;
        }
      this.sound("block");
      this.burst(g.x, g.y + 1.6, this.z, blue);
      this.say("Perfect guard  ·  Strike to counter", 1.1);
      return;
    }
    if (g.guard) {
      amount *= 0.21;
      this.sound("block");
    } else {
      g.hurt = 0.32;
      g.punch = -1;
      this.lock = 0.25;
      g.vx = dir * 8;
      g.vy = 4;
      g.ground = false;
      this.hits = 0;
      this.style = Math.floor(this.style * 0.48);
      this.lastMoves = [];
      this.furyTime = 0;
      this.sound("hurt");
    }
    this.hp = max(0, this.hp - amount);
    this.inv = 1.25;
    this.freeze = 0.049;
    this.shake = 0.22;
    this.burst(g.x, g.y + 1.9, this.z, pink);
    if (!this.hp) this.respawn = 1.25;
  }
  resetRelay() {
    this.tagCD =
      this.tagBuffer =
      this.relay =
      this.duo =
      this.contributors =
      this.reserveCD =
        0;
    this.stormBuffer = this.sparksHeld = 0;
    this.chargedStrike = false;
  }
  reset() {
    this.resetRelay();
    this.style = this.styleTime = this.furyTime = this.hits = this.dodge = 0;
    this.lastMoves = [];
    this.bolts = [];
    this.shocks = [];
    if (this.regent && this.regent.hp > 0) {
      const e = this.regent;
      e.x = e.home;
      e.y = e.base;
      e.z = 0;
      e.mode = "idle";
      e.t = 1;
      e.vx = e.vy = 0;
    }
    const g = this.g;
    if (this.flying) {
      g.x = this.checkpoint;
      g.y = g.vy = this.z = 0;
      this.hp = 100;
      this.inv = 3;
      return;
    }
    if (this.boss) {
      this.bossHP = 100;
      this.clock = 3.4;
      this.move = 0;
      this.finishing = false;
    }
    const x = this.boss ? 18 : this.checkpoint;
    for (const f of this.map)
      if (abs(f.x - x) < (this.part === 0 ? 52 : 32)) {
        f.drop = -1;
        f.y = f.base;
      }
    this.z = this.floor(x, 0)?.z || 0;
    g.x = x;
    g.y = (this.floor(x, this.z)?.y ?? 0) + 1;
    g.vy = g.vx = 0;
    g.ground = false;
    g.hurt = 0;
    this.inv = 2.5;
    this.hp = 100;
    this.trail = x - 15;
    this.say("Back at the last lantern", 1.4);
  }
  strike(act: string) {
    const g = this.g;
    if (this.counter > 0 && (act === "jab" || act === "linkRush")) {
      act = "riposte";
      this.counter = 0;
    }
    this.liftBuffer = 0;
    // Three landed blows charge Volt. Commit the cells on cast, even on a miss.
    this.chargedStrike =
      !this.memory &&
      this.sparksHeld === 3 &&
      ["surge", "linkPulse"].includes(act);
    if (this.chargedStrike) {
      this.sparksHeld = 0;
      this.dashCD = 0;
    }
    g.action = act;
    g.punch = 0;
    g.connected = false;
    this.buffer = 0;
    if (["surge", "linkPulse", "quake", "linkFloor"].includes(act)) {
      this.skillQueue = 0;
      this.skillCD = 3.1;
      this.sound("blink");
    } else this.sound("swing");
  }
  connect() {
    const g = this.g,
      p = tip(g);
    if (!p || g.connected) return;
    const big = [
        "entry",
        "diveIn",
        "finish",
        "surge",
        "upper",
        "meteor",
        "quake",
        "riposte",
        "linkRush",
        "linkFloor",
        "linkPulse",
        "airEnd",
        "smash",
      ].includes(g.action),
      reach = abs(p[0] - g.x);
    const dmg =
      (this.memory
        ? this.furyTime
          ? 1.58
          : 1.25
        : this.chargedStrike
          ? 1.42
          : 1) *
      (g.action === "riposte"
        ? 58
        : ["linkFloor", "airEnd", "quake", "smash"].includes(g.action)
          ? 45
          : g.action === "surge"
            ? 38
            : big
              ? 30
              : 17) *
      (1 + min(0.28, this.save.beacons.length * 0.014));
    if (big) this.breakStone(p[0], g.y);
    for (const e of this.foes) {
      if (
        e.hp <= 0 ||
        e.mode === "hide" ||
        abs(e.z - this.z) > 1.95 ||
        abs(e.y + 1.52 - p[1]) >
          (e.kind === "Regent" ? 3.8 : e.kind === "Guard" ? 2.4 : 1.82) ||
        (e.x - g.x) * g.dir < -0.48 ||
        abs(e.x - g.x) >
          reach + (e.kind === "Wisp" ? 1.06 : e.kind === "Guard" ? 1.53 : 1.64)
      )
        continue;
      const block =
        (e.kind === "Guard" || e.kind === "Scarab" || e.kind === "Regent") &&
        e.mode === "wind" &&
        !big &&
        e.hp > 5;
      const up = g.action === "upper",
        slam = ["diveIn", "meteor", "airEnd", "linkFloor", "quake"].includes(
          g.action,
        ),
        juggle = ["air", "linkSky"].includes(g.action);
      e.wound = clamp((p[1] - e.y - 1.48) * 1.4, -1, 1);
      e.collision = big && !block;
      e.hp -= block ? 5 : dmg;
      e.vx =
        g.dir *
        (up || block
          ? 1.6
          : e.hp <= 0
            ? 19
            : big
              ? this.memory
                ? 17
                : 14
              : 4);
      e.vy = up ? 12 : slam ? -19 : juggle ? 5 : e.hp <= 0 ? 8 : big ? 5 : 0;
      if (juggle) g.vy = max(g.vy, 3);
      if (slam) g.vy = 5;
      e.flash = 0.17;
      if (slam && !block) {
        this.shock(e.x, e.base, e.z, "ground");
        if (this.memory)
          for (const near of this.foes) {
            if (
              near === e ||
              near.hp <= 0 ||
              near.kind === "Regent" ||
              abs(near.x - e.x) > 5.6
            )
              continue;
            near.vy = 8;
            near.vx = sign(near.x - e.x) * 8;
            near.hp = max(1, near.hp - 12);
            near.mode = "stun";
            near.t = 0.57;
          }
      }
      if (e.kind === "Regent" && e.hp > 0) {
        e.vx *= 0.16;
        e.vy = 0;
        if (
          (e.mode === "wind" || e.mode === "rush") &&
          !["upper", "riposte", "linkPulse"].includes(g.action)
        ) {
          if (!block) this.impact(p[0], p[1], e.z, big);
          else {
            g.connected = true;
            this.sound("block");
          }
          continue;
        }
      }
      if (!block) {
        e.mode = e.hp <= 0 ? "dead" : "stun";
        e.t = e.hp <= 0 ? 0.65 : up ? 0.86 : juggle ? 0.48 : big ? 0.55 : 0.27;
      }
      // After four clean hits the Regent plants his feet and telegraphs a counter.
      if (
        e.kind === "Regent" &&
        e.hp > 0 &&
        !block &&
        (e.pressure = (e.pressure ?? 0) + 1) >= 4
      ) {
        e.pressure = 0;
        e.dir = sign(g.x - e.x) || 1;
        this.windUp(e);
      }
      if (block) {
        this.sound("block");
        g.connected = true;
        this.burst(e.x, p[1], e.z, gold, 9);
        continue;
      }
      if (e.hp <= 0)
        for (const other of this.foes) {
          if (
            other.hp > 0 &&
            (other.mode === "idle" || other.mode === "wind") &&
            abs(e.x - other.x) < 9
          ) {
            other.mode = "retreat";
            other.t = 0.48;
          }
        }
      this.impact(
        g.x + g.dir * min(abs(g.x - e.x), reach),
        clamp(p[1], e.y + 0.53, e.y + 2.41),
        e.z,
        big,
      );
      if (e.hp <= 0 && e.kind === "Regent") this.endRegent(e);
      else if (e.hp <= 0 && big) {
        this.slow = 0.31;
        this.sound("break");
      }
      if (g.action === "linkPulse" && !this.memory) {
        this.shock(e.x, e.y + 1.6, e.z, "chain");
        for (const other of this.foes)
          if (
            other !== e &&
            other.hp > 0 &&
            abs(e.x - other.x) < 8 &&
            other.kind !== "Regent"
          ) {
            other.hp = max(1, other.hp - 24);
            other.vx = g.dir * 5;
            other.vy = 4;
            other.flash = 0.17;
            other.mode = "stun";
            other.t = 0.43;
            this.shock(other.x, other.y + 1.6, other.z, "chain");
          }
      }
      if (e.hp <= 0) {
        this.hp = min(100, this.hp + 6);
        this.burst(e.x, e.y + 1.5, e.z, gold, 33);
      }
    }
    if (
      this.boss &&
      !this.finishing &&
      abs(g.x - this.bossX) < reach + 3.35 &&
      g.dir === 1 &&
      g.y + 1.4 >= this.anchor - 0.35
    ) {
      if (this.clock < 0.85 && this.clock > -0.55) {
        this.sound("block");
        this.burst(p[0], p[1], this.z, gold);
        g.connected = true;
        return;
      }
      this.bossHit(dmg * (this.phase === 1 ? 0.166 : 0.133));
      this.impact(g.x + g.dir * 2.5, g.y + 1.9, this.z, big);
    }
  }
  impact(x: number, y: number, z: number, big: boolean) {
    const g = this.g;
    g.connected = true;
    if (!this.memory && !this.chargedStrike)
      this.sparksHeld = min(3, this.sparksHeld + 1);
    this.contributors |= 1 << g.hero;
    this.contact = { x, y, z, strong: big, life: 0.17 };
    this.freeze =
      (big ? 0.074 : 0.035) +
      (this.memory ? 0.019 : 0) +
      (g.action === "riposte" ? 0.03 : this.relay ? 0.022 : 0);
    const title: Record<string, string> = {
      entry: this.memory ? "Fury crash" : "Flash relay",
      diveIn: "Crimson dive",
      jab: "First strike",
      cross: "Cross",
      upper: "Launcher",
      finish: "Knockback",
      air: "Air chase",
      linkSky: "Sky link",
      linkFloor: "Seismic throw",
      linkRush: "Dash strike",
      linkPulse: "Chain lightning",
      riposte: "Reversal",
      meteor: "Meteor",
      quake: "Fault line",
      airEnd: "Skybreaker",
      smash: "Guard crush",
      heel: "Heel turn",
      surge: "Surge",
    };
    this.rank(
      g.action,
      (big ? 24 : 12) + (!g.ground ? 8 : 0),
      this.chargedStrike ? "Overcharge" : (title[g.action] ?? "Impact"),
    );
    if (this.chargedStrike) {
      this.shock(x, y, z, "chain");
      this.slow = 0.14;
      this.skillCD = min(this.skillCD, 1.45);
    }
    if (this.memory && this.hits >= 2 && !this.furyTime) {
      this.furyTime = 4.2;
      this.sound("charge");
    }
    if (this.relay && ["entry", "diveIn", "linkSky"].includes(g.action)) {
      this.energy = min(100, this.energy + 12);
      this.shock(x, y, z, "chain");
      this.slow = 0.18;
    }
    if (big) this.shock(x, y, z, "hit");
    this.shake = big ? 0.21 : 0.09;
    this.hits++;
    this.hitCD = 2.25;
    this.energy = min(100, this.energy + (big ? 12 : 7));
    this.sound(big ? "heavy" : "hit");
    this.burst(
      x,
      y,
      z,
      big ? gold : this.memory ? pink : blue,
      big ? 25 : 9,
      big ? 14 : 8,
    );
  }
  bossHit(n: number) {
    if (this.finishing || this.film) return;
    this.bossHP = max(0, this.bossHP - n);
    this.bossFlash = 0.22;
    if (this.bossHP > 0) return;
    if (this.phase === 2) {
      this.finishing = true;
      this.energy = 100;
      this.sayTime = 0;
      return;
    }
    this.phase++;
    this.bossHP = 100;
    this.hp = min(100, this.hp + 45);
    this.move = this.phase;
    this.g.x = 18;
    this.g.y = 0;
    this.z = 0;
    this.g.punch = -1;
    this.lock = 0;
    this.rage = 0;
    this.map = this.map.filter((f) => f.type !== "arm");
    if (this.phase === 1)
      for (let i = 0; i < 2; i++)
        this.map.push({
          x: 24 + i * 7,
          y: 2.25 + i * 2.25,
          z: 0,
          w: 3.45,
          d: 3.9,
          type: "arm",
          base: 2.25 + i * 2.25,
          drop: -1,
        });
    this.cut(this.phase === 1 ? "rise" : "crown", 3.6);
  }
  titan(dt: number) {
    if (this.finishing) return;
    this.clock -= dt;
    if (this.clock > 0.97) this.target = this.g.x;
    if (this.clock <= 0 && this.clock > -dt) {
      this.sound("thunder");
      this.shake = 0.31;
      const x =
        this.move === 0
          ? this.target
          : this.move === 1
            ? this.bossX - 7
            : this.g.x;
      this.burst(x, this.anchor, 0, pink, 52, 16);
      if (
        this.move === 0
          ? abs(this.g.x - this.target) < 3.7
          : this.move === 1
            ? this.g.y < this.anchor + 1.35
            : abs(this.z) < 1.8
      )
        this.hurt(22 + this.phase * 3, -1);
    }
    if (this.clock < -1.42) {
      this.cycle++;
      this.clock = 2.55 - this.phase * 0.29;
      this.move = this.cycle % (this.phase + 1);
    }
  }
  ai(dt: number) {
    const g = this.g;
    for (const orb of this.bolts) {
      orb.life -= dt;
      orb.x += dt * orb.vx;
      if (
        abs(orb.x - g.x) < 0.95 &&
        abs(orb.z - this.z) < 1.3 &&
        abs(orb.y - g.y - 1.5) < 1.45
      ) {
        orb.life = 0;
        this.hurt(12, sign(orb.vx));
      }
    }
    if (this.bolts.length) this.bolts = this.bolts.filter((o) => o.life > 0);
    const regent = this.regent;
    if (regent && regent.hp > 0 && !this.gateSeen && g.x >= regent.home - 14) {
      this.gateSeen = true;
      this.cut("gate", 2.25);
      this.mark(regent.home - 20);
      return;
    }
    for (const e of this.foes) {
      if (abs(e.x - g.x) > 26) continue;
      e.t -= dt;
      e.flash = max(0, e.flash - dt);
      const dx = g.x - e.x,
        dz = this.z - e.z,
        d = abs(dx),
        kite = e.kind === "Kite",
        cat = e.kind === "Lynx",
        shell = e.kind === "Scarab",
        fly = e.kind === "Wisp" || kite,
        dog = e.kind === "Hound";
      if (e.mode === "hide") {
        if (d > 12) continue;
        e.mode = "idle";
        this.say("Ambush  ·  Watch the flank", 1.3);
      }
      if (e.mode === "retreat") {
        e.x -= sign(dx) * 5 * dt;
        if (e.t <= 0) e.mode = "idle";
        continue;
      }
      if (e.mode === "dead" || e.mode === "stun") {
        e.vy -= 29 * dt;
        e.y += e.vy * dt;
        e.x += e.vx * dt;
        if (e.collision && abs(e.vx) > 6) {
          this.breakStone(e.x, e.y);
          const wall = this.floor(e.x + sign(e.vx) * 0.92, e.z, e.y + 2.8);
          if (wall && wall.y > e.y + 1 && wall.type !== "loft") {
            e.vx *= -0.61;
            e.vy = 6;
            e.collision = false;
            this.rank("wall", 22, "Ricochet");
            this.shock(e.x, e.y + 1, e.z, "stone");
            this.sound("wall");
          }
          for (const b of this.foes)
            if (
              e.collision &&
              e !== b &&
              b.hp > 0 &&
              b.kind !== "Regent" &&
              b.mode !== "hide" &&
              abs(e.x - b.x) < 1.6 &&
              abs(e.y - b.y) < 2 &&
              abs(e.z - b.z) < 2
            ) {
              e.collision = false;
              b.vx = e.vx * 0.77;
              b.vy = 7;
              b.t = 0.45;
              b.mode = "stun";
              b.hp = max(1, b.hp - 18);
              b.flash = 0.19;
              this.shock(e.x, e.y + 1, e.z, "hit");
              this.rank("bowling", 22, "Double impact");
              this.sound("wall");
            }
        }
        e.vx *= Math.exp(-(e.collision ? 3.35 : 5) * dt);
        if (e.hp > 0 && e.y < e.base) {
          if (e.vy < -16) {
            this.burst(e.x, e.base, e.z, gold, 18);
            this.sound("wall");
            this.shake = 0.13;
          }
          e.y = e.base;
          e.vy = 0;
        }
        if (e.t <= 0 && e.hp > 0) {
          e.mode = "idle";
          e.t = 0.5;
        }
        continue;
      }
      if (e.kind === "Regent" || e.kind === "Oracle") {
        const giant = e.kind === "Regent",
          fast = e.hp < e.max * 0.5;
        if (giant && !this.gateSeen) continue;
        if (!giant) e.y = e.base + 0.51 + 0.35 * sin(this.time * 3.7);
        if (e.mode === "wind") {
          if (e.t <= 0) {
            const smash = giant && (e.cast ?? 0) % 2 === 1;
            if (giant) {
              const x = e.aim ?? g.x;
              this.shock(x, e.base, e.lane ?? 0, "ground");
              this.shake = 0.19;
              this.sound("wall");
              if (
                abs(g.x - x) < (smash ? 4.2 : 2.2) &&
                abs(this.z - (e.lane ?? 0)) < 2.5 &&
                g.y < e.base + (smash ? 0.98 : 3)
              )
                this.hurt(18, e.dir);
              if (!smash) e.x = clamp(x - e.dir * 2, e.home - 9, e.home + 4);
            } else {
              this.bolts.push({
                x: e.x,
                y: e.base + 1.5,
                z: e.lane ?? 0,
                vx: e.dir * 12,
                life: 1.6,
              });
              this.sound("swing");
            }
            if (e.mode === "wind") {
              e.mode = "rush";
              e.t = 0.22;
            }
          }
        } else if (e.mode === "rush") {
          if (e.t <= 0) {
            e.mode = "idle";
            e.t = giant ? (fast ? 0.48 : 0.88) : 1.28;
          }
        } else {
          e.dir = sign(dx) || 1;
          if (d < 16 && e.t <= 0) {
            e.z += clamp(dz, -1, 1) * dt * 4;
            if (giant && d > 4.1) e.x += e.dir * dt * 4.6;
            else {
              this.windUp(e);
            }
          }
        }
        continue;
      }
      if (e.kind === "Phantom" && e.mode === "idle" && e.t <= 0 && d < 9) {
        e.x = clamp(g.x + (e.cast ? 4 : -3), e.home - 7, e.home + 7);
        e.cast = (e.cast ?? 0) + 1;
        e.dir = sign(g.x - e.x) || 1;
        e.z = this.z;
        e.mode = "wind";
        e.t = e.wind = 0.64;
        this.shock(e.x, e.y + 1, e.z, "chain");
        continue;
      }
      if (fly) {
        const height = kite
          ? e.mode === "wind"
            ? 3.8
            : e.mode === "rush"
              ? 0.12
              : 2
          : 1.7;
        e.y +=
          (e.base + height + 0.44 * sin(this.time * 3 + e.home) - e.y) *
          min(1, dt * 10);
      }
      if (!fly) {
        const support = this.floor(e.x, e.z, e.y + 0.15);
        if (support) {
          e.base = support.y;
          e.y += max(-dt * 10, support.y - e.y);
        } else {
          e.y -= dt * 11;
          if (e.y < e.base - 3) {
            e.hp = 0;
            e.mode = "dead";
            e.t = 0.34;
          }
          continue;
        }
      }
      if (e.mode === "wind") {
        if (e.t <= 0) {
          e.mode = "rush";
          e.t = shell ? 0.64 : cat ? 0.36 : kite ? 0.4 : dog ? 0.29 : 0.21;
          e.vx =
            e.dir *
            (shell ? 13 : cat ? 21 : kite ? 19 : dog ? 16 : fly ? 23 : 5);
          this.sound("swing");
        }
      } else if (e.mode === "rush") {
        e.x += e.vx * dt;
        if (cat) e.y = e.base + 1.6 * sin(PI * clamp(e.t / 0.36));
        if (d < (dog ? 2.5 : 3.4) && abs(dz) < 2 && abs(g.y - e.y) < 2.75)
          this.hurt(cat ? 13 : shell ? 16 : dog ? 11 : fly ? 9 : 20, e.dir);
        if (e.t <= 0) {
          e.mode = "idle";
          e.t = 1.38;
        }
      } else {
        e.dir = sign(dx) || 1;
        if (d < 16 && e.t < 0) {
          if (
            d < (shell ? 8 : cat ? 6 : dog ? 6.6 : fly ? 7.5 : 3.9) &&
            abs(dz) < 2.1
          ) {
            if (
              this.foes.some(
                (o) =>
                  o !== e &&
                  (o.mode === "rush" || o.mode === "wind") &&
                  abs(o.x - e.x) < 10,
              )
            )
              continue;
            e.mode = "wind";
            e.wind = e.t = cat
              ? 0.45
              : shell
                ? 1.18
                : dog
                  ? 0.65
                  : fly
                    ? 0.84
                    : 1.09;
          } else {
            const nx =
              e.x + e.dir * dt * (cat ? 7.4 : dog ? 5.7 : fly ? 4.5 : 3.35);
            if (d > 2 && (fly || this.floor(nx, e.z, e.y + 1))) e.x = nx;
            e.z +=
              clamp(cat && d > 7 ? -2.8 - e.z : dz, -1, 1) * dt * (cat ? 7 : 3);
          }
        }
      }
    }
  }
  step(dt: number, input: Input) {
    if (this.done) return;
    const g = this.g;
    if (this.film) {
      this.filmTime += dt;
      if (this.filmTime >= this.duration) this.skip();
      return;
    }
    if (input.ult && !this.flying && this.energy === 100)
      this.stormBuffer = 0.34;
    if (input.tag && this.canTag) this.tagBuffer = 0.22;
    if (input.jump) this.jumpBuffer = 0.155;
    if (input.lift) this.liftBuffer = 0.18;
    if (input.hit) this.buffer = 0.2;
    if (!this.flying) {
      if (input.skill) this.skillQueue = 0.22;
      if (input.dash) this.dashQueue = 0.14;
    }
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.slow = max(0, this.slow - dt);
    this.finishTime = max(0, this.finishTime - dt);
    if (this.slow) dt *= this.finishTime ? 0.31 : 0.52;
    if (this.styleTime <= 0) this.style = max(0, this.style - dt * 4);
    if (this.shocks.length) {
      for (const effect of this.shocks) effect.life -= dt;
      this.shocks = this.shocks.filter((v) => v.life > 0);
    }
    this.contact.life = max(0, this.contact.life - dt);
    this.time += dt;
    if (
      this.part === 1 &&
      this.bell < 3 &&
      this.age > this.bell * 1.45 + 0.25
    ) {
      this.bell++;
      this.sound("chime");
    }
    this.age += dt;
    g.t += dt;
    for (const p of this.sparks) {
      p.life -= dt;
      p.vy -= 23 * dt;
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      p.z += dt * p.vz;
    }
    if (this.sparks.length) this.sparks = this.sparks.filter((p) => p.life > 0);
    for (const k of [
      "stormBuffer",
      "tagCD",
      "tagBuffer",
      "relay",
      "reserveCD",
      "liftBuffer",
      "skillQueue",
      "dashQueue",
      "styleTime",
      "dodge",
      "furyTime",
      "counter",
      "shake",
      "inv",
      "skillCD",
      "dash",
      "dashCD",
      "lock",
      "hitCD",
      "chain",
      "rage",
      "sayTime",
      "groundTime",
      "land",
      "echoPulse",
      "bossFlash",
    ] as const)
      this[k] = max(0, this[k] - dt);
    if (!this.hitCD) this.hits = 0;
    if (this.respawn > 0) {
      this.respawn -= dt;
      if (this.respawn <= 0) this.reset();
      return;
    }
    if (this.duo) {
      const old = this.duo;
      this.duo = max(0, this.duo - dt);
      if (old > 0.52 && this.duo <= 0.52) this.releaseStorm(true);
    }
    if (
      this.tagBuffer &&
      this.canTag &&
      !this.tagCD &&
      !this.lock &&
      !this.rage &&
      !this.dash &&
      (g.punch < 0 || g.connected)
    )
      this.swap();
    if (this.finishing && (input.ult || input.skill || input.hit)) {
      this.cut("heart", 9);
      return;
    }
    g.tx = g.x + g.dir * 6;
    g.ty = g.y + 2;
    if (this.flying) {
      g.vx = this.dash ? 28 : 12 + input.x * 3;
      g.x += g.vx * dt;
      if (input.dash && this.dashCD <= 0) {
        this.dash = 0.42;
        this.dashCD = 1.15;
        this.sound("blink");
      }
      if (input.skill && !this.skillCD) {
        this.rage = 0.65;
        this.skillCD = 2;
        this.sound("charge");
      }
      g.vy += (clamp(-input.z, -1, 1) * 11 - g.vy) * (1 - Math.exp(-dt * 9));
      if (input.jump) g.vy = 17;
      g.y = clamp(g.y + dt * g.vy, -5.4, 5.4);
      g.cloth(dt);
      this.mark(Math.floor(g.x / 144) * 144);
      for (const d of this.debris)
        if (!d.collected && abs(g.x - d.x) < 2.1 && abs(g.y - d.y) < 2.4) {
          d.collected = true;
          if (this.rage || this.dash || input.hit) {
            this.sound("heavy");
            this.burst(g.x + 1, g.y + 2, 0, gold, 26);
            this.energy = min(100, this.energy + 12);
          } else this.hurt(12, 1);
        }
    } else {
      if (this.boss) this.titan(dt);
      if (this.chase) {
        this.trail += dt * clamp(7.1 + (g.x - this.trail - 10) * 1.17, 5.3, 18);
        for (const f of this.map)
          if (f.drop < 0 && f.x < this.trail + 1.1) f.drop = 1.22;
        if (this.trail > g.x - 2) {
          this.hurt(18, 1);
          this.trail = g.x - 14;
        }
      }
      for (const f of this.map) {
        if (f.type === "~") f.y = f.base + 1.75 * sin(this.time * 1.8 + f.x);
        if (f.drop >= 0) {
          f.drop += dt;
          f.y = f.base - 22 * max(0, f.drop - 1.52) ** 2;
        }
        if (
          f.type === "*" &&
          (this.time + f.x) % 3.6 < 0.25 &&
          abs(g.x - f.x) < 3.5 &&
          g.y < f.y + 2
        )
          this.hurt(15, -1);
      }
      g.hurt = max(0, g.hurt - dt);
      if (g.punch >= 0) {
        g.punch += dt;
        if (
          g.connected &&
          g.action === "upper" &&
          g.punch > 0.16 &&
          (this.jumpBuffer > 0 || this.buffer > 0)
        ) {
          g.punch = -1;
          this.jumpBuffer = 0.1;
        } else if (
          g.connected &&
          g.punch * 60 >=
            bank[g.hero][g.action][0] + bank[g.hero][g.action][1] &&
          (this.dashQueue ||
            this.liftBuffer ||
            (this.skillQueue && !this.skillCD) ||
            (this.buffer > 0 &&
              ["jab", "cross", "air", "linkSky"].includes(g.action) &&
              g.punch > 0.205))
        ) {
          g.punch = -1;
        } else if (g.punch * 60 >= bank[g.hero][g.action][2].length - 1)
          g.punch = -1;
      }
      const free =
        this.rage <= 0 && this.lock <= 0 && g.punch < 0 && this.dash <= 0;
      g.guard = input.guard && free;
      this.guardTime = g.guard ? this.guardTime + dt : 0;
      if (this.dashQueue && free && this.dashCD <= 0) {
        this.dashQueue = 0;
        if (
          this.foes.some(
            (e) =>
              e.hp > 0 && abs(e.x - g.x) < 7 && e.mode === "wind" && e.t < 0.29,
          )
        ) {
          this.dodge = 0.92;
          this.slow = 0.38;
          this.rank("evade", 29, "Perfect dodge");
          this.say("Perfect dodge  ·  Strike now", 0.85);
        }
        this.dash = 0.22;
        this.dashCD = 0.78;
        this.inv = 0.28;
        this.sound("blink");
      }
      if (free && !g.guard && this.dash <= 0) {
        if (abs(input.x) > 0.15) g.face = g.dir = sign(input.x);
        if (
          this.jumpBuffer > 0 &&
          (g.ground || this.groundTime || g.jumps < 2)
        ) {
          g.jumps = g.ground || this.groundTime ? 1 : 2;
          g.ground = false;
          this.groundTime = 0;
          g.vy = g.jumps === 1 ? 14.9 : 13.9;
          this.jumpBuffer = 0;
          this.sound("jump");
          this.burst(g.x, g.y, this.z, blue, 8, 4);
        }
        if (this.stormBuffer && this.energy >= 100) {
          this.stormBuffer = 0;
          g.punch = -1;
          const dual = this.duetReady;
          this.energy = 0;
          this.contributors = 0;
          this.rage = 0.78;
          this.inv = 1;
          if (dual) {
            this.duo = 0.78;
            this.relay = 0;
            this.sound("charge");
            this.say("VOLT × FURY   /   Twin Heartstorm", 1.5);
          } else this.releaseStorm(false);
        } else if (
          (this.skillQueue && this.skillCD <= 0) ||
          this.buffer > 0 ||
          this.liftBuffer > 0
        ) {
          const enemy = this.foes
            .filter(
              (e) =>
                e.hp > 0 &&
                e.mode !== "hide" &&
                abs(g.x - e.x) < 5.6 &&
                abs(e.z - this.z) < 3.4,
            )
            .sort((a, b) => abs(a.x - g.x) - abs(b.x - g.x))[0];
          if ((!input.x || this.boss || this.showdown) && (enemy || this.boss))
            g.face = g.dir = sign((enemy?.x ?? this.bossX) - g.x) || 1;
          if (enemy && abs(enemy.z - this.z) < 3.4)
            this.z += (enemy.z - this.z) * 0.49;
          this.combo = this.chain && !this.counter ? (this.combo + 1) % 3 : 0;
          this.chain = 0.79;
          const link = this.hits > 0 && this.hitCD > 1.28;
          let action = ["jab", "cross", "finish"][this.combo];
          if (this.counter) action = "jab";
          else if (this.dodge) {
            action = "linkRush";
            this.dodge = 0;
          } else if (this.skillQueue && this.skillCD <= 0) {
            if (this.memory)
              action =
                link && enemy && enemy.kind !== "Regent"
                  ? "linkFloor"
                  : "quake";
            else if (link) {
              action = "linkPulse";
              // Blink only to a supported landing, never across a chasm.
              const target = this.foes
                .filter(
                  (e) =>
                    e.hp > 0 &&
                    e.mode !== "hide" &&
                    (e.x - g.x) * g.dir > 3 &&
                    abs(e.x - g.x) < 9,
                )
                .sort((a, b) => abs(g.x - b.x) - abs(g.x - a.x))[0];
              if (
                target &&
                this.floor(target.x - g.dir * 2, target.z, g.y + 0.3) &&
                this.floor((g.x + target.x) / 2, this.z, g.y + 0.3)
              ) {
                this.shock(g.x, g.y + 1, this.z, "chain");
                g.x = target.x - g.dir * 2;
                this.z = target.z;
                this.inv = 0.24;
              }
            } else action = "surge";
          } else if (this.liftBuffer) action = g.ground ? "upper" : "linkSky";
          else if (!g.ground && input.z > 0.58) {
            action = "meteor";
            g.vy = -14;
          } else if (!g.ground)
            action = g.vy < 0 ? "meteor" : this.combo === 2 ? "airEnd" : "air";
          else if (this.combo === 2 && this.memory) action = "smash";
          else if (this.combo === 1 && abs(input.x) > 0.75)
            action = this.memory ? "linkRush" : "heel";
          this.strike(action);
        }
      }
      this.buffer -= dt;
      this.jumpBuffer -= dt;
      const old = g.y,
        stride = Math.floor(g.walk / PI);
      if (g.ground) this.groundTime = 0.112;
      if (!this.lock) {
        const speed = g.guard ? 2.2 : 8.25;
        g.vx +=
          ((this.dash
            ? g.dir * 23
            : g.punch >= 0
              ? g.dir *
                (g.action === "linkRush"
                  ? 14
                  : g.action === "surge"
                    ? 12
                    : this.finishTime
                      ? 0
                      : g.punch < 0.14
                        ? 5
                        : 1)
              : input.x * speed) -
            g.vx) *
          (1 - Math.exp(-dt * 22));
        this.z = clamp(this.z + input.z * dt * 7, -3.55, 3.55);
      }
      // Vault the low steps before reaching their vertical faces.
      if (this.part < 4 && g.ground && input.x > 0.2 && g.vx > 0) {
        const step = this.floor(g.x + 2.9, this.z, g.y + 2.5);
        if (step && step.y > g.y + 1.8 && step.type !== "loft") {
          g.vy = 13.6;
          g.ground = false;
          g.jumps = 1;
          this.groundTime = 0;
          this.sound("jump");
        }
      }
      g.x = clamp(
        g.x + g.vx * dt,
        -3,
        this.boss ? this.bossX - 3 : this.end + 1,
      );
      if (this.showdown) {
        const e = this.regent!;
        g.x = clamp(g.x, e.home - 15, e.home + 7);
        e.x = clamp(e.x, e.home - 9, e.home + 5);
      }
      if (
        this.memory &&
        g.action === "linkFloor" &&
        g.punch >= 0 &&
        g.punch < 0.14
      ) {
        const grab = this.foes.find(
          (e) =>
            e.kind !== "Regent" &&
            e.hp > 0 &&
            abs(e.x - g.x) < 4 &&
            abs(e.z - this.z) < 2.2,
        );
        if (grab) {
          grab.x = g.x + g.dir * 2;
          grab.vx = 0;
          grab.vy = 0;
          grab.y = g.y + 1.26 * sin((PI * g.punch) / 0.145);
          grab.mode = "stun";
          grab.t = 0.32;
        }
      }
      g.vy -= 31 * dt;
      g.y += g.vy * dt;
      g.walk += abs(g.vx) * dt * 1.97;
      g.cloth(dt);
      const f = this.floor(g.x, this.z, old + 0.12);
      if (f && g.y <= f.y + 0.03 && g.vy <= 0) {
        if (g.ground && Math.floor(g.walk / PI) !== stride)
          this.burst(
            g.x - g.dir * 0.84,
            g.y + 0.07,
            this.z,
            this.region === 0 ? "#86c4f1" : gold,
            3,
            1.35,
          );
        if (!g.ground && g.vy < -7) {
          this.land = 0.19;
          this.burst(g.x, f.y, this.z, gold, 6, 3);
          this.sound("wall");
        }
        g.y = f.y;
        g.vy = 0;
        g.jumps = 0;
        g.ground = true;
        if (this.part !== 0 && f.type === "!" && f.drop < 0) {
          f.drop = 0;
          this.sound("lava");
        }
        if (
          !this.boss &&
          f.type === "." &&
          !this.showdown &&
          f.x > this.checkpoint + 42
        ) {
          this.mark(f.x);
        }
      } else g.ground = false;
      if (!g.ground && g.vy < 0 && input.x > 0.25 && g.jumps > 0) {
        const ledge = this.floor(g.x + 0.9, this.z, g.y + 1.28);
        if (ledge && ledge.y >= g.y && g.x < ledge.x - ledge.w) {
          g.x = ledge.x - ledge.w + 0.17;
          g.y = ledge.y + 0.15;
          g.vy = 2.3;
          this.land = 0.18;
        }
      }
      if (g.y < (this.map.find((f) => abs(f.x - g.x) < 11)?.base ?? 0) - 8) {
        this.respawn = 0.7;
        this.sound("lava");
        return;
      }
      if (this.part === 0 && g.x > 67 && g.x < 93)
        for (const b of this.map)
          if (b.type === "!" && g.x > b.x + 1 && b.drop < 0) b.drop = 0;
      this.ai(dt);
      this.connect();
    }

    for (const e of this.echoes)
      if (
        abs(g.x - e.x) < 1.85 &&
        abs(g.y + 1.65 - e.y) < 2.25 &&
        abs(this.z - e.z) < 2.7
      ) {
        this.save.beacons.push(e.id);
        this.echoes.splice(this.echoes.indexOf(e), 1);
        this.persist();
        this.sound("charge");
        this.energy = min(100, this.energy + 32);
        this.hp = min(100, this.hp + 24);
        this.echoPulse = 1.15;
        this.burst(e.x, e.y, e.z, blue, 25);
      }
    if (!this.boss && !this.showdown && g.x >= this.end) {
      delete this.save.checkpoint;
      this.save.part++;
      this.persist();
      this.build();
    }
  }
}
