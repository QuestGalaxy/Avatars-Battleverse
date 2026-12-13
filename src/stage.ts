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
  time = 0;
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
  constructor(id: number, live: boolean, width = 1) {
    this.width = width;
    this.id = id;
    this.live = live;
    this.lifts = layouts[id].map(([x, y, w]) => ({
      x: x * width,
      y,
      w: w * width,
      homeX: x * width,
      homeY: y,
      stress: 0,
      hidden: false,
      fall: 0,
    }));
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
    this.surfaces = [[-9.75 * this.width, 8.67 * this.width, 0]];
    if (this.live) {
      const cycle = id === 4 ? 6.3 : 8.4,
        p = t % cycle;
      this.zone = [-4.7, 3.8, 0, 6.2, -1.9][Math.floor(t / cycle) % 5];
      this.warning = clamp((p - cycle + 2) / 1.42) * (p < cycle - 0.58 ? 1 : 0);
      this.strike = p > cycle - 0.58 ? 1 : 0;
      if (id === 2) {
        const u = t % 14;
        this.lava =
          -3.9 + 4.55 * smooth((u - 8) / 3) * (1 - smooth((u - 12) / 2));
      }
      if (!id) {
        this.zone = 5.7 * Math.sin(t * 0.48);
        this.wind = smooth(t / 2) * (0.76 + 0.24 * Math.sin(t * 2.5));
      }
    }
    this.lifts.forEach((l, j) => {
      const x = l.x,
        y = l.y;
      if (this.live) {
        if (!id) {
          l.x = l.homeX + Math.sin(t * 0.76 + j * 2.2) * (j === 2 ? 2.9 : 1.18);
          l.y = l.homeY + 0.41 * Math.sin(t * 1.33 + j);
        }
        if (id === 1 && j !== 1)
          l.y = l.homeY + 1.33 + 1.31 * Math.sin(t * 1.47 + j * Math.PI * 0.5);
        if (id === 4) {
          l.y = l.homeY + Math.sin(t * 1.64 + j * 2) * 0.91;
          l.x = l.homeX + (j === 1 ? 2.19 : 0.64) * Math.sin(t * 0.83 + j);
        }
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
      f.environmentLock = Math.max(0, f.environmentLock - d);
      if (!this.live || f.grapple || f.rival.grapple || f.storm >= 0 || f.hang)
        continue;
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
