import type { Stage } from "./stage.ts";
import type { Brawl } from "./brawl.ts";
import { sockets } from "./scenery.ts";
import { district } from "./worlds.ts";

// Client-only rigid fragments. Timers and deck geometry come from the match,
// never feed cosmetic collisions back into damage, AI, RNG or rollback.
const materials = {
  timber: [0.18, 0.52, 0xe18743, 0x88422a, 0xffce85],
  alloy: [0.38, 0.74, 0x627398, 0x263350, 0xb0caee],
  ice: [0.48, 0.91, 0x4dbbff, 0x83edff, 0xd6fbff],
  stone: [0.12, 0.47, 0x84738c, 0x504461, 0xbba59b],
  barrel: [0.44, 0.73, 0xee4232, 0x5c2032, 0xffb234],
  glass: [0.29, 0.81, 0x22adb9, 0x26528e, 0xb6fff9],
} as const;
type Material = keyof typeof materials;
export type Piece = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  w: number;
  h: number;
  d: number;
  roll: number;
  yaw: number;
  spin: number;
  age: number;
  life: number;
  shade: number;
  kind: Material;
};
export function surface(stage: Stage, x: number, y: number, z: number) {
  let top = -Infinity;
  if (stage.plan) {
    if (
      y >= 0 &&
      Math.abs(x - stage.center) + Math.abs(z) <= 9.21 * stage.width
    )
      top = 0;
    for (const l of stage.plan) {
      if (l.hidden || l.y > y || l.y <= top) continue;
      const dx = Math.abs(x - l.x),
        dz = Math.abs(z - l.z);
      if (l.depth ? dx <= l.w && dz <= l.depth : dx + dz <= l.w) top = l.y;
    }
  } else {
    for (const [a, b, h] of stage.surfaces)
      if (x >= a && x <= b && h <= y && h > top) top = h;
  }
  return top;
}
// Only kiosks, buildings and the cover block have solid sides. Keep the
// bridge, lifts, steps and overhanging platforms passable from underneath.
function reflectWalls(p: Piece, stage: Stage, x: number, z: number) {
  if (!stage.plan || p.y < 0) return;
  for (const i of [0, 1, 2, 3, 6]) {
    const l = stage.plan[i];
    if (l.hidden || p.y >= l.y) continue;
    const dx = p.x - l.x,
      dz = p.z - l.z;
    const a = Math.abs(dx),
      b = Math.abs(dz);
    let nx = Math.sign(dx),
      nz = Math.sign(dz);
    if (l.depth) {
      if (a >= l.w || b >= l.depth) continue;
      if (Math.abs(x - l.x) >= l.w) nz = 0;
      else if (Math.abs(z - l.z) >= l.depth) nx = 0;
      else continue;
    } else {
      if (a + b >= l.w || Math.abs(x - l.x) + Math.abs(z - l.z) < l.w) continue;
      nx *= Math.SQRT1_2;
      nz *= Math.SQRT1_2;
    }
    const approach = p.vx * nx + p.vz * nz;
    if (approach >= 0) continue;
    const impulse = approach * (1 + materials[p.kind][0]);
    p.x = x;
    p.z = z;
    p.vx -= nx * impulse;
    p.vz -= nz * impulse;
    p.spin = p.spin * -0.54 + approach * 0.39;
    return;
  }
}
function extent(p: Piece) {
  return Math.abs(Math.cos(p.roll)) * p.h + Math.abs(Math.sin(p.roll)) * p.w;
}
export function integrate(p: Piece, stage: Stage, dt: number) {
  const bottom = p.y - extent(p),
    x = p.x,
    z = p.z;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  reflectWalls(p, stage, x, z);
  p.vy -= 32 * dt;
  p.y += p.vy * dt;
  p.roll += p.spin * dt;
  p.yaw += p.spin * 0.55 * dt;
  p.age += dt;
  if (p.vy >= 0) return;
  const floor = surface(stage, p.x, bottom + 0.012, p.z);
  if (p.y - extent(p) > floor) return;
  const [bounce, friction] = materials[p.kind];

  p.vy = p.vy < -2 ? -p.vy * bounce : 0;
  p.vx *= friction;
  p.vz *= friction;
  p.spin *= -friction * 0.66;
  if (!p.vy) p.roll += (Math.round(p.roll / Math.PI) * Math.PI - p.roll) * 0.45;
  p.y = floor + extent(p);
}
export class Fractures {
  pieces: Piece[] = [];
  private time = -1;
  private timers = new Map<string, number>();
  private motion: { x: number; z: number }[] = [];
  private spare = 0;
  emit(
    kind: Material,
    x: number,
    y: number,
    z: number,
    count: number,
    accent: number,
    span = 0,
    vx = 0,
    vz = 0,
  ) {
    let seed = (Math.round((x + 83) * 813 + y * 79 + z * 513) ^ count) >>> 0;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < count; i++) {
      const a = (6.283 * (i + random())) / count,
        power = (kind === "barrel" ? 13 : 8) * (0.29 + random() * 0.86);
      const size = (span ? 0.34 : 0.19) * (0.47 + random());
      const u = span
        ? span * 2 * ((i + 0.5) / count - 0.5)
        : Math.cos(a) * 0.43;
      this.pieces.push({
        kind,
        x: x + u,
        y: y + 0.21 + random() * (span ? 0.17 : 0.85),
        z: z + Math.sin(a) * (span ? 1.36 : 0.38),
        vx: Math.cos(a) * power + 0.29 * vx,
        vy: (span ? -0.8 : 3) + random() * (kind === "barrel" ? 11 : 6),
        vz: Math.sin(a) * power + 0.29 * vz,
        w: size * (kind === "timber" ? 1.72 : 1),
        h: size * (kind === "stone" ? 0.65 : 0.26),
        d: size * (0.34 + 0.55 * random()),
        roll: a,
        yaw: a * 3,
        spin: (random() - 0.5) * 31,
        age: 0,
        life: 1.22 + random() * 0.86,
        shade: i % 5 === 0 ? accent : materials[kind][2 + (i % 3)],
      });
    }
  }
  step(q: Brawl, level: number, reduce: boolean) {
    const stage = q.stage!,
      t = q.elapsed;
    const dt = t - this.time;
    const reset = this.time < 0 || dt < 0 || dt > 0.38;
    if (reset || reduce) {
      this.pieces.length = 0;
      this.spare = 0;
    }
    this.time = t;
    const count = [8, 16, 26][level];
    const event = (key: string, value: number) => {
      const prev = this.timers.get(key) ?? 0;
      this.timers.set(key, value);
      return !reduce && !reset && value > 0 && prev === 0;
    };
    const theme = stage.plan ? district(stage.id).accent : 0xffde8e;
    const kind =
      stage.id === 9 || stage.id === 3
        ? "ice"
        : stage.id === 6
          ? "timber"
          : stage.id === 7 || stage.id === 10
            ? "stone"
            : "alloy";
    if (stage.plan) {
      const s = q.scenery,
        b = stage.plan[4];
      if (event("bridge", s.broken))
        this.emit(kind, b.x, b.y, b.z, count * 2, theme, b.w);
      if (event("crack", s.bridgeLock) && !s.broken)
        this.emit(
          kind,
          b.x,
          b.y,
          b.z,
          Math.ceil(count * 0.38),
          theme,
          b.w * 0.6,
        );
    } else
      stage.lifts.forEach((l, i) => {
        if (event("lift" + i, l.fall))
          this.emit(kind, l.x, l.y, l.z, count, theme, l.w);
      });
    if (q.cargo.length) {
      const s = q.scenery;
      const { relay, vending, sign, pipe } = sockets(stage);
      if (event("sign", s.sign))
        this.emit(
          "glass",
          sign.x,
          1,
          sign.z,
          count,
          stage.plan ? district(stage.id).alt : 0x45faff,
        );
      if (event("pipe", s.pipe))
        this.emit("alloy", pipe.x, 0.74, pipe.z, count, 0xff9955);
      if (stage.id === 9)
        for (const l of stage.plan!.slice(-2)) {
          if (event(l.x < stage.center ? "iceLeft" : "iceRight", +l.hidden))
            this.emit("ice", l.x, l.y, l.z, count, 0xbcffff, l.w);
        }
      if (event("relay", s.relay))
        this.emit("glass", relay.x, 0.74, relay.z, count, theme);
      if (event("vending", s.vending))
        this.emit("alloy", vending.x, 1.12, vending.z, count, 0x88ff55);
      q.cargo.forEach((c, i) => {
        const v = (this.motion[i] ??= { x: 0, z: 0 });
        if (event("cargo" + i, c.reset) && c.y >= -1)
          this.emit(
            c.kind === "barrel" ? "barrel" : "timber",
            c.x,
            c.y,
            c.z,
            count,
            c.kind === "barrel" ? 0xffd754 : theme,
            0,
            v.x,
            v.z,
          );
        v.x = c.vx;
        v.z = c.vz;
      });
    }
    const list = this.pieces;
    if (!list.length) return;
    const max = count * 4;
    if (list.length > max) list.splice(0, list.length - max);
    this.spare += dt;
    const h = 1 / 90;
    while (this.spare >= h) {
      for (const piece of list) integrate(piece, stage, h);
      this.spare -= h;
    }
    let n = 0;
    for (const p of list) if (p.age < p.life && p.y > -7) list[n++] = p;
    list.length = n;
  }
}
