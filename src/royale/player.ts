import { dist, type Edge } from "./map.ts";
import { project } from "./layout.ts";
import { strike } from "./fighting.ts";
import { styles } from "../duel.ts";
import type { Actor, Royale } from "./game.ts";

export const idle = {
  x: 0,
  z: 0,
  attack: false,
  jump: false,
  guard: false,
  ultimate: false,
};
export type Input = typeof idle;
export class Player {
  jumpUntil = -1;
  strikeUntil = -1;
  powerUntil = -1;
  sample(input: Input, time: number) {
    if (input.jump) this.jumpUntil = time + 0.24;
    if (input.attack) this.strikeUntil = time + 0.2;
    if (input.ultimate) this.powerUntil = time + 0.32;
  }
  control(q: Royale, a: Actor, live: Actor[], input: Input) {
    const time = q.elapsed;
    if (a.edge) {
      q.move(a);
      return;
    }
    if (a.punch >= 0 || a.storm >= 0 || a.hitAt >= 0) return;
    a.vx = 0;
    const moving = !!(input.x || input.z);
    const score = (b: Actor) =>
      dist(a, b) +
      (q.map.visible(a.tile, b) ? 0 : 60) +
      (q.map.cover(a.tile, b) ? 5 : 0);
    const b = live
      .filter((v) => v !== a && v.hp)
      .sort((b, c) => score(b) - score(c))[0];
    a.target = b;
    if (!b) return;
    a.guard = input.guard && !a.leap;
    if (a.guard) {
      a.heading = Math.atan2(b.x - a.x, b.z - a.z);
      a.blockUntil = time + 0.04;
      return;
    }
    const ready = a.lockout <= 0;
    const power =
      this.powerUntil >= time &&
      a.energy >= 100 &&
      dist(a, b) <= styles[a.hero].reach &&
      q.map.visible(a.tile, b);
    if (
      ready &&
      (power || this.strikeUntil >= time) &&
      (!moving || dist(a, b) <= 4 || power)
    ) {
      if (power) this.powerUntil = -1;
      this.strikeUntil = -1;
      strike(q, a, b, false, power);
      return;
    }
    if (a.leap) return;
    const jump = this.jumpUntil >= time;
    let edge: Edge | undefined,
      best = 0.36;
    for (const e of a.tile.links) {
      if (!moving && (!jump || e.kind === "walk")) continue;
      if (
        q.map.crates.some((c) => c.tile === e.to && c.hp > 0) ||
        live.some((v) => v !== a && (v.tile === e.to || v.edge?.to === e.to))
      )
        continue;
      const dx = e.to.x - a.x,
        dy = project(e.to.z, e.to.y) - project(a.z, a.y);
      const dot = moving
        ? (dx * input.x + dy * input.z) / Math.max(0.01, Math.hypot(dx, dy))
        : 1;
      if (dot < 0.35) continue;
      const weight =
        dot +
        (e.kind === "walk" ? 0 : jump ? 1 : e.kind === "stairs" ? 0.08 : -0.12);
      if (weight > best) {
        edge = e;
        best = weight;
      }
    }
    if (jump) {
      this.jumpUntil = -1;
      if (!edge || edge.kind === "walk") {
        a.leap = 0.46;
        a.ground = false;
        return;
      }
    }
    if (edge) {
      a.plan = [edge];
      a.evading = true;
      q.move(a);
    }
  }
}
