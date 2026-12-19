import { districtPlan, section } from "./neon.ts";
import { isDistrict } from "./worlds.ts";
import { terraces } from "./terraces.ts";
import { layouts } from "./platformData.ts";
import type { Fighter } from "./duel.ts";
import { smooth, clamp } from "./sim.ts";
export const models = ["sanctuary", "factory", "magma", "frozen", "citadel"];
export const hints = [
  "Ride the updraft. Leave flashing outer ledges before they vanish.",
  "Ride the freight lifts. Jump off cracking platforms.",
  "Ride the rising rocks to escape the lava. Avoid orange vents.",
  "Brake on ice. Watch the snow for wind direction.",
  "Dodge blue strikes. Use low gravity to reach the upper spires.",
];
export class Stage {
  crowded = false;
  time = 0;
  eventTime = 0;
  intensity = 0;
  get sunlight() {
    return this.id === 0 ? this.intensity : 0;
  }
  get drift() {
    return Math.floor(this.time / 18) % 2 ? -1 : 1;
  }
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
  readonly plan;
  surfaces: number[][] = [];
  id: number;
  live: boolean;
  readonly width: number;
  constructor(id: number, live: boolean, width = 1, count = 2) {
    this.crowded = count > 2;
    this.width = width;
    const roofs = isDistrict(id);
    this.id = id;
    this.plan = roofs ? districtPlan(this.center, 9.21 * width, id) : null;
    if (roofs) id = 1;

    this.live = live;
    // Each island uses the corresponding Blender mesh. Widths here are half extents.
    const custom = width > 1;
    const islands =
      this.plan?.slice(0, 6).map((l) => [l.x, l.y, l.w]) ??
      (custom ? terraces(id, width, count) : layouts[id].slice());

    this.lifts = islands.map(([x, y, w], i) => {
      const source = i % layouts[id].length;
      return {
        x,
        y,
        w,
        z: this.plan?.[i].z ?? 0,
        source,
        scale: w / layouts[id][source][2],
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
  // The map scout and the authoritative match use the same starting ledges.
  spawn(i: number, n: number) {
    if (this.plan) {
      const sign = i % 2 ? 1 : -1;
      if (i >= 4) {
        const l = this.plan[i < 6 ? i - 4 : 4];
        return { x: l.x + (i >= 6 ? sign * l.w * 0.6 : 0), y: l.y, z: l.z };
      }
      return {
        x: this.center + sign * (n <= 2 ? 3.55 : i < 2 ? 10.65 : 3.55),
        y: 0,
        z: n === 3 && i === 2 ? 4 : 0,
      };
    }
    const slot = i % 2 === 0 ? i / 2 : n - 1 - (i - 1) / 2;
    if (n >= 6 && i >= 4) {
      const side = i % 2 ? -1 : 1;
      const target = this.center + side * this.width * (i < 6 ? 5.8 : 2.4);
      const y = i < 6 ? 8 : Math.min(16, this.ceiling - 8.6);
      let best = Infinity,
        chosen;
      for (const l of this.lifts) {
        if (l.hidden || (l.homeX - this.center) * side <= 0) continue;
        const cost = Math.abs(l.homeX - target) + Math.abs(l.homeY - y) * 4;
        if (cost < best) {
          best = cost;
          chosen = l;
        }
      }
      if (chosen) return { x: chosen.x, y: chosen.y };
    }
    return {
      x:
        (slot / (n - 1) - 0.5) * Math.min(13 * this.width, 7.1 * (n - 1)) +
        this.center,
      y: 0,
    };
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
  updateDistrict(
    t: number,
    broken: boolean,
    players: Fighter[] = [],
    ice?: { iceLeft: number; iceRight: number },
  ) {
    if (!this.plan) return;
    if (this.id === 9 && ice) {
      const n = this.plan.length;
      this.plan[n - 2].hidden = ice.iceLeft > 0 && ice.iceLeft <= 4;
      this.plan[n - 1].hidden = ice.iceRight > 0 && ice.iceRight <= 4;
    }
    const lift = this.plan[7],
      old = lift.y,
      oldX = lift.x;
    // A powered shuttle follows a deterministic route, including on rollback.
    lift.x = this.center + 9.21 * this.width * 0.17 + Math.sin(t * 0.9) * 1.16;
    lift.y = 0.08 + 3.52 * (0.5 - 0.5 * Math.cos(t * 1.28));
    for (const f of players)
      if (
        f.ground &&
        Math.abs(f.y - old) < 0.002 &&
        Math.abs(f.x - oldX) <= lift.w &&
        Math.abs(f.z - lift.z) <= lift.depth
      ) {
        f.y = lift.y;
        f.x += lift.x - oldX;
      }
    this.lifts[4].hidden = this.plan[4].hidden = broken;
  }
  step(d: number, players: Fighter[]) {
    const t = (this.time += d),
      id = this.id;
    if (this.plan) {
      for (const f of players) {
        f.environmentLock = Math.max(0, f.environmentLock - d);
        f.gravity = id === 7 ? 24 : 31;
        if (id === 9 && f.ground) f.slip = 0.12;
        if (
          this.live &&
          f.ground &&
          f.free &&
          !f.hitPause &&
          f.y === 0 &&
          !f.gateLock &&
          Math.hypot(
            Math.abs(f.x - this.center) - this.width * 1.95,
            f.z - this.width * 2.62,
          ) < 1.1
        ) {
          f.vy = 21;
          f.ground = false;
          f.gateLock = 0.9;
          f.perform("takeoff", 0.22);
          f.sound("jump");
        }
      }
      this.surfaces = section(this.center, 9.21 * this.width, this.plan, 0);
      return;
    }
    const phase = t % 18;
    this.eventTime =
      this.live && this.width > 1 && phase >= 11 ? phase - 11 : 0;
    const surge =
      smooth((this.eventTime - 2) / 1.2) * smooth((7 - this.eventTime) / 1.2);
    this.intensity = surge;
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
            // Every 18s the lower wings withdraw and the inner terraces
            // form a staircase. Keep each tier together so ledges never cross.
            const lane = (l.homeX - this.center) / (9.21 * this.width);
            const lower = l.homeY < 5;
            const wing = lower && Math.abs(lane) > 0.58;
            const shift = wing ? 0.065 : Math.abs(lane) > 0.32 ? -0.074 : 0;
            l.x =
              l.homeX +
              Math.sin(t * 0.7 + j) * 0.43 +
              Math.sign(lane) * shift * 9.21 * this.width * surge;
            l.y =
              l.homeY +
              Math.sin(j + t) * 0.25 +
              surge *
                (wing ? -1.35 : lower ? 1.42 : l.homeY < 10 ? 1.05 : 0.52);
            l.stress =
              wing && this.eventTime < 3.2
                ? smooth(this.eventTime / 2) * (1 - this.finale)
                : 0;
            l.hidden =
              wing &&
              this.eventTime >= 3.2 &&
              this.eventTime < 5.8 &&
              !this.finale;
          }
          // Translate whole tiers together so their inner edges stay separated.
          const tier = Math.round(l.homeY / 4);
          const direction = tier % 2 ? 1 : -1;
          if (id === 1) {
            const travel =
              surge *
              direction *
              Math.sin((t - 13) * 1.4) *
              Math.min(this.width * 0.72, 3.2);
            l.y =
              l.homeY +
              0.58 * Math.sin(t * 1.1 + j) +
              surge * (tier === 1 ? 1.36 : 0.56);
            l.x = l.homeX + travel;
          }
          if (id === 2) {
            const heat = clamp((this.lava + 2) / 4.25);
            const rise = heat * (tier === 1 ? 1.77 : tier === 2 ? 1.08 : 0.52);
            l.y = l.homeY + rise + 0.24 * heat * Math.sin(t * 2 + j);
            l.x =
              l.homeX -
              Math.sign(l.homeX - this.center) *
                Math.min(1.42, 0.33 * this.width) *
                heat *
                (tier === 1 ? 1 : 0);
          }
          if (id === 3) {
            l.x =
              l.homeX +
              this.drift *
                surge *
                (1.13 + 0.65 * direction * Math.sin(t * 1.55));
            l.y = l.homeY + 0.54 * surge * Math.sin(t * 1.41 + j);
          }
          if (id === 4) {
            l.y = l.homeY + 0.45 * Math.sin(t + j) + surge * (tier * 0.48);
            l.x =
              l.homeX +
              0.65 * Math.sin(t * 0.6 + j) +
              direction * surge * Math.sin(t * 1.6) * 1.3;
          }
        }
        if (this.finale) {
          // Ease from the live position, preserving the rider on moving stages.
          const ease = smooth(this.finale);
          const pull = clamp((this.width - 1.65) * 0.135, 0, 0.26);
          if (id === 2) l.x = l.homeX;
          l.x +=
            ease * (this.center + (l.homeX - this.center) * (1 - pull) - l.x);
          const swing = l.homeY < 5 ? 0.91 : 0.38;
          const yFinal = l.homeY + Math.sin(t * 1.28 + j) * swing;
          if (id === 3) l.y = l.homeY;
          l.y += ease * (yFinal - l.y);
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
      if (this.width > 1) {
        f.gravity = id === 4 ? 31 - 12 * surge : 31;
        if (id === 3 && !f.ground && !f.safe)
          f.vx += this.drift * surge * d * 12;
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
          f.y < Math.min(14, this.ceiling - 10)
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
