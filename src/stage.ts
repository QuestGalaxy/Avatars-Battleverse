import { layouts } from "./platformData.ts";
import type { Fighter } from "./duel.ts";
import { smooth, clamp } from "./sim.ts";
export const models = ["sanctuary", "factory", "magma", "frozen", "citadel"];
export const hints = [
  "Ride the golden updraft. Islands drift sideways.",
  "Watch the lifts. Leave the center platform when it cracks.",
  "Avoid orange markers. Climb as the lava rises.",
  "Brake early on ice. Jump off the cracking bridge.",
  "Blue marks show where lightning will strike.",
];
export class Stage {
  crowded = false;
  time = 0;
  eventTime = 0;
  finale = 0;
  get pad() {
    return this.width * 4.72;
  }
  get gate() {
    return this.width * 7.44;
  }
  get center() {
    return -0.54 * this.width;
  }

  ceiling = 24;
  get phenomenon() {
    return [
      "SKY FRACTURE",
      "TRANSIT RUSH",
      "ERUPTION",
      "WHITEOUT",
      "LOW GRAVITY",
    ][this.id];
  }
  zone = 0;
  warning = 0;
  strike = 0;
  lava = -4;
  wind = 0;
  lifts;
  surfaces: number[][] = [];
  id: number;
  live: boolean;
  readonly width: number;
  constructor(id: number, live: boolean, width = 1, count = 2) {
    this.crowded = count > 2;
    this.width = width;
    this.id = id;
    this.live = live;
    // Each island uses the corresponding Blender mesh. Widths here are half extents.
    const custom = width > 1;
    const rise = 3.28 + id * 0.065 + count * 0.025;
    const tiers = [
      [[-0.74, -0.05, 0.72], [-0.46, 0.38], [0]],
      [[-0.69, 0.04, 0.72], [-0.34, 0.42], [-0.04]],
      [[-0.65, 0.62], [-0.31, 0.34], [0]],
      [
        [-0.74, -0.23, 0.26, 0.75],
        [-0.48, 0.49],
        [-0.13, 0.18],
      ],
      [[-0.76, 0, 0.74], [-0.38, 0.36], [0]],
    ][id];
    const islands = custom
      ? tiers.flatMap((row, k) =>
          row.map((frac, j) => {
            const half = 9.21 * width;
            const y = rise * (k + 1) + (id === 2 && j === 1 ? 0.48 : 0);
            const w = Math.min(
              half *
                (row.length === 4 ? 0.182 : row.length === 3 ? 0.222 : 0.258),
              k === 2 ? 3.55 : 4.3,
            );
            return [frac * half - 0.54 * width, y, w];
          }),
        )
      : layouts[id];
    if (custom && count >= 5) {
      for (const dir of [-1, 1])
        islands.push([dir * 7.4 * width - 0.54 * width, 3 * rise, 3.1]);
      if (count >= 7)
        for (const dir of [-1, 1])
          islands.push([dir * 3.68 * width - 0.54 * width, 4 * rise, 3.55]);
    }
    this.lifts = islands.map(([x, y, w], i) => {
      const source = i % layouts[id].length;
      return {
        x,
        y,
        w,
        source,
        scale: w / (width * layouts[id][source][2]),
        homeX: x,
        homeY: y,
        stress: 0,
        hidden: false,
        fall: 0,
      };
    });
    this.ceiling = Math.max(...this.lifts.map((l) => l.homeY)) + 8.6;
    this.step(0, []);
  }
  danger(x: number, y: number) {
    if (!this.live) return false;
    if (this.id === 2 && this.lava > -0.6 && y < 1) return true;
    if (
      (this.id === 2 || this.id === 4) &&
      (this.warning || this.strike) &&
      Math.abs(x - this.zone) < 1.74
    )
      return true;
    return this.lifts.some(
      (l) =>
        l.stress > 0.4 &&
        Math.abs(x - l.x) < l.w + 0.2 &&
        Math.abs(y - l.y) < 0.45,
    );
  }
  step(d: number, players: Fighter[]) {
    const t = (this.time += d),
      id = this.id;
    const phase = t % 18;
    this.eventTime =
      this.live && this.width > 1 && phase >= 11 ? phase - 11 : 0;
    const surge =
      smooth((this.eventTime - 2) / 1.2) * smooth((7 - this.eventTime) / 1.2);
    this.surfaces = [[-9.75 * this.width, 8.67 * this.width, 0]];
    if (this.live) {
      const cycle = id === 4 ? 6.3 : 8.4,
        p = t % cycle;
      this.zone =
        this.width * [-4.7, 3.8, 0, 6.2, -1.9][Math.floor(t / cycle) % 5];
      this.warning = clamp((p - cycle + 2) / 1.42) * (p < cycle - 0.58 ? 1 : 0);
      this.strike = p > cycle - 0.58 ? 1 : 0;
      if (id === 2) {
        const u = t % 14;
        this.lava =
          -3.9 + 4.55 * smooth((u - 8) / 3) * (1 - smooth((u - 12) / 2));
      }
      if (!id) {
        this.zone = this.width * 5.7 * Math.sin(t * 0.48);
        this.wind = smooth(t / 2) * (0.76 + 0.24 * Math.sin(t * 2.5));
      }
    }
    if (id === 2) this.lava = Math.max(this.lava, -4 + surge * 6.25);
    if (this.live && this.width > 1 && this.crowded && players.length === 2)
      this.finale = Math.min(1, this.finale + d * 0.28);
    this.lifts.forEach((l, j) => {
      const x = l.x,
        y = l.y;
      if (this.live) {
        if (!id && this.width === 1) {
          l.x = l.homeX + Math.sin(t * 0.76 + j * 2.2) * (j === 2 ? 2.9 : 1.18);
          l.y = l.homeY + 0.41 * Math.sin(t * 1.33 + j);
        }
        if (id === 1 && j !== 1 && this.width === 1)
          l.y = l.homeY + 1.33 + 1.31 * Math.sin(t * 1.47 + j * Math.PI * 0.5);
        if (id === 4 && this.width === 1) {
          l.y = l.homeY + Math.sin(t * 1.64 + j * 2) * 0.91;
          l.x = l.homeX + (j === 1 ? 2.19 : 0.64) * Math.sin(t * 0.83 + j);
        }
        if (this.width > 1) {
          if (id === 0) {
            l.x = l.homeX + Math.sin(t * 0.7 + j) * 0.69;
            l.y =
              l.homeY + Math.sin(j + t) * 0.34 + surge * (j % 2 ? 1.6 : -1.2);
          }
          if (id === 1) {
            l.y = l.homeY + Math.sin(t * 1.1 + j) * 0.65;
            l.x = l.homeX + surge * Math.sin(t * 2 + j) * 2.5;
          }
          if (id === 3) l.x = l.homeX + surge * 1.1 * Math.sin(t * 1.3);
          if (id === 4) {
            l.y = l.homeY + Math.sin(t + j) * 0.45;
            l.x = l.homeX + Math.sin(t * 0.6 + j) * 0.75;
          }
        }
        if (this.finale && j < 3)
          l.y = l.homeY + Math.sin(t * 1.6 + j) * this.finale * 1.4;
        if ((id === 3 && j > 0 && j < 3) || (id === 1 && j === 1)) {
          const weight = players.some(
            (f) =>
              f.ground && Math.abs(f.y - y) < 0.016 && Math.abs(f.x - x) <= l.w,
          );
          if (l.fall > 0) {
            l.fall = Math.max(0, l.fall - d);
            l.hidden = l.fall > 0;
          } else {
            l.stress = clamp(
              l.stress + d * (weight ? (id === 3 ? 0.88 : 0.64) : -0.28),
            );
            if (l.stress >= 1) {
              l.fall = 3.4;
              l.stress = 0;
              l.hidden = true;
            }
          }
        }
      }
      if (l.hidden) return;
      for (const f of players)
        if (f.ground && Math.abs(f.y - y) < 0.016 && Math.abs(f.x - x) <= l.w) {
          f.x += l.x - x;
          f.y = l.y;
        }
      this.surfaces.push([l.x - l.w, l.x + l.w, l.y]);
    });
    this.surfaces.sort((a, b) => b[2] - a[2]);
    for (const f of players) {
      f.terrain = this.surfaces;
      if (this.width > 1) {
        f.gravity = id === 4 ? 31 - 12 * surge : 31;
        if (id === 3 && !f.ground && !f.safe) f.vx += surge * d * 12;
      }
      f.environmentLock = Math.max(0, f.environmentLock - d);
      if (!this.live || f.grapple || f.rival.grapple || f.storm >= 0 || f.hang)
        continue;
      if (
        this.width > 1 &&
        f.free &&
        !f.hitPause &&
        !f.gateLock &&
        f.punch < 0
      ) {
        const offset = f.x - this.center;
        if (
          Math.abs(Math.abs(offset) - this.gate) < 1.25 &&
          f.ground &&
          f.y < 0.1 &&
          f.vertical < -0.68
        ) {
          f.x = this.center - Math.sign(offset) * this.gate;
          f.y = 1;
          f.ground = false;
          f.vy = 6;
          f.vx = Math.sign(offset) * 5;
          f.gateLock = 1.55;
          f.safe = 0.12;
          f.perform("dash", 0.2);
          f.sound("blink");
        } else if (
          Math.abs(Math.abs(offset) - this.pad) < 1.38 &&
          f.vertical > 0.52 &&
          f.y < 7
        ) {
          if (f.ground) {
            f.ground = false;
            f.vy = 23;
            f.perform("takeoff", 0.22);
            f.sound("jump");
          } else f.vy = Math.min(23, f.vy + 55 * d);
        }
      }
      if (id === 3 && f.ground) {
        f.slip = 0.12;
        if (f.brake && !f.beat && f.punch < 0) f.perform("skid", 0.28);
      }
      if (
        id === 0 &&
        Math.abs(f.x - this.zone) < 1.46 &&
        f.y < 5.2 &&
        !f.ground &&
        f.vertical > -0.48 &&
        !f.lock
      ) {
        if (!f.beat && f.punch < 0 && this.wind > 0.4) f.perform("gust", 0.42);
        f.vy = Math.min(17, f.vy + 46 * this.wind * d);
      }
      if (f.safe || f.environmentLock || f.roll) continue;
      const inZone = this.strike && Math.abs(f.x - this.zone) < 1.33;
      if (
        (id === 4 && inZone) ||
        (id === 2 && ((inZone && f.y < 2.84) || f.y < this.lava))
      ) {
        f.environmentLock = 1.52;
        if (f.guard) {
          f.blockSpark = 0.25;
          f.sound("block");
          continue;
        }
        f.cancel();
        f.ground = false;
        f.vy = id === 4 ? 10 : 15;
        f.lock = 0.24;
        f.hurt = 0.29;
        f.percent += id === 4 ? 9 : 7;
        f.perform(id === 4 ? "shock" : "scorch", 0.36);
        f.sound("heavy");
      }
    }
  }
}
