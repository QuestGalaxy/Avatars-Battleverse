import { dt, Royale } from "./game.ts";
import type { Beat } from "./fighting.ts";
import { styles } from "../duel.ts";

export type Shot = {
  by: number;
  to: number;
  label: string;
  color: string;
  remaining: number;
};

// Reconstruct only the selected passage on a fresh, deterministic match.
// Seek in batches during the victory pose. Never rewind the scored game.
export class Highlight {
  game: Royale;
  beat: Beat;
  start: number;
  end: number;
  hold = 0;
  acc = 0;
  constructor(final: Royale) {
    if (!final.best) throw Error("No contact to replay");
    this.game = new Royale(final.initial);
    this.game.playback = final.tape;
    this.beat = final.best;
    this.start = Math.max(0, this.beat.at - 1.32);
    this.end = Math.min(final.elapsed, this.beat.at + 0.72);
  }
  get ready() {
    return this.game.elapsed >= this.start - dt / 2;
  }
  seek(budget = 180) {
    while (!this.ready && !this.game.done && budget-- > 0) this.game.tick();
  }
  advance(delta: number) {
    if (!this.ready) return false;
    const gap = this.beat.at - this.game.elapsed;
    this.acc += delta * (Math.abs(gap) < 0.16 ? 0.32 : 0.75);
    while (
      this.acc >= dt &&
      !this.game.done &&
      this.game.elapsed < this.end - dt / 2
    ) {
      this.game.tick();
      this.acc -= dt;
    }
    if (this.game.done || this.game.elapsed >= this.end - dt / 2)
      this.hold += delta;
    return this.hold > 0.34;
  }
}
export class Cinema {
  shot?: Shot;
  stop = 0;
  slow = 0;
  shake = 0;
  cooldown = 0;
  lastImpact = -1;
  // The playback clock never changes physics or attack windows.
  advance(delta: number, reduced: boolean) {
    this.cooldown = Math.max(0, this.cooldown - delta);
    this.slow = Math.max(0, this.slow - delta);
    this.shake = Math.max(0, this.shake - delta);
    this.stop = Math.max(0, this.stop - delta);
    if (this.shot && (this.shot.remaining -= delta) <= 0) this.shot = undefined;
    if (reduced) return 1;
    return this.stop ? 0 : this.slow ? 0.38 : this.shot ? 0.82 : 1;
  }
  observe(q: Royale, reduced: boolean, follow: boolean) {
    if (!this.cooldown && !q.done) {
      const actor = q.fighters.find(
        (a) =>
          a.hp &&
          a.storm === 0 &&
          a.victim?.hp &&
          (!follow || a.id === 0 || a.victim.id === 0),
      );
      if (actor) {
        const s = styles[actor.hero];
        this.shot = {
          by: actor.id,
          to: actor.victim!.id,
          label: s.title,
          color: s.color,
          remaining: 1.45,
        };
        this.cooldown = 5.5;
      }
    }
    if (reduced) return;
    // Ease into a potentially decisive contact while the windup is still visible.
    if (
      !q.done &&
      q.fighters.some(
        (a) =>
          a.hp &&
          a.hitAt > q.elapsed &&
          a.hitAt - q.elapsed <= 0.2 &&
          a.victim?.hp &&
          a.victim.hp <= (a.storm >= 0 ? 50 : 24),
      ) &&
      q.alive.length === 2
    ) {
      this.slow = Math.max(this.slow, 0.23);
    }
    const beat = q.beats.at(-1);
    if (!beat || beat.at !== q.elapsed) return;
    const final = q.alive.length <= 1;
    if (final || (beat.heavy && q.elapsed - this.lastImpact > 0.65)) {
      this.shake = final ? 0.16 : 0.105;
      this.stop = final ? 0.095 : 0.048;
      this.lastImpact = q.elapsed;
    }
    if (q.alive.length === 2 && q.alive.some((a) => a.hp <= 22))
      this.slow = 0.43;
  }
}
