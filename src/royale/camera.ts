import type { Royale } from "./game";
import { project } from "./layout.ts";
import { clamp } from "../sim.ts";

// Critically damped camera with a hard safety envelope around the subjects.
class Axis {
  value = 0;
  velocity = 0;
  step(target: number, dt: number, rate: number, snap: boolean) {
    if (snap) {
      this.velocity = 0;
      return (this.value = target);
    }
    const d = this.value - target,
      a = this.velocity + rate * d,
      k = Math.exp(-rate * dt);
    this.velocity = (this.velocity - rate * a * dt) * k;
    return (this.value = target + (d + a * dt) * k);
  }
}
export class Director {
  lastLead = -1;
  transition = 0;
  zoom = new Axis();
  pan = new Axis();
  tilt = new Axis();
  frame(
    q: Royale,
    aspect: number,
    follow: boolean,
    delta: number,
    reduce: boolean,
    opening: number,
    focus?: { by: number; to: number },
  ) {
    const { width, height, scale, origin } = q.map.layout;
    const big = q.map.size === 8;
    const live = q.done && !q.draw ? [q.ranking[0]] : q.alive,
      lead = live.find((a) => a.id === 0) ?? live[0];
    const tracking = follow && live.length > 2;
    const id = focus ? 10 + focus.by : tracking ? lead.id : -1;
    if (id !== this.lastLead) {
      this.lastLead = id;
      this.transition = 0.75;
    }
    this.transition = Math.max(0, this.transition - delta);
    const cast = focus
      ? [q.fighters[focus.by], q.fighters[focus.to]]
      : tracking
        ? [
            lead,
            ...(lead.target?.hp &&
            Math.hypot(lead.x - lead.target.x, lead.z - lead.target.z) < 8
              ? [lead.target]
              : []),
          ]
        : live;
    const left = Math.min(...cast.map((a) => a.x)) - 2.25,
      right = Math.max(...cast.map((a) => a.x)) + 2.25;
    const top = Math.min(
        ...cast.map((a) => project(a.z, a.y) - (a.id ? 4.85 : 5.95)),
      ),
      bottom = Math.max(...cast.map((a) => project(a.z, a.y))) + 0.8;
    const fit = Math.max(right - left, (bottom - top) * aspect);
    const full = Math.max(
      width / scale,
      ((height * (big ? 0.83 : 0.82)) / scale) * aspect,
    );
    let x = 0,
      y = (height * 0.52 - origin) / scale,
      w = full;
    if (cast.length && (focus || tracking || live.length <= 2)) {
      w = Math.max(
        focus ? 11.5 : tracking ? 16 : live.length === 1 ? 10 : 12,
        fit + 3,
        aspect * 12,
      );
      x = (left + right) / 2;
      y = (top + bottom) / 2;
    } else if (live.length > 2 && q.elapsed > 2) {
      w = Math.min(full, Math.max(fit + 3, full * (big ? 0.8 : 0.86)));
      x = (left + right) / 2;
      y = (top + bottom) / 2;
    }
    if (!focus && !tracking && !reduce && live.length > 2 && q.elapsed > 2) {
      // Bias the frame toward recent exchanges, keeping every live fighter inside.
      let total = 0,
        sx = 0,
        sy = 0;
      for (let i = q.beats.length - 1; i >= 0; i--) {
        const e = q.beats[i],
          age = q.elapsed - e.at;
        if (age > 1.65) break;
        const a = q.fighters[e.by],
          b = q.fighters[e.to];
        if (!a.hp || !b.hp) continue;
        const weight = (e.heavy ? 2 : 1) * (1.65 - age);
        sx += (weight * (a.x + b.x)) / 2;
        sy += weight * ((project(a.z, a.y) + project(b.z, b.y)) / 2 - 2);
        total += weight;
      }
      if (total) {
        const k = Math.min(0.52, total * 0.13);
        x += (sx / total - x) * k;
        y += (sy / total - y) * k;
        w = Math.max(fit + 1.4, w * (1 - k * 0.23));
      }
    }
    if (!reduce) w += opening * 1.3;
    const dt = Math.min(delta, 0.08),
      snap = reduce || !this.zoom.value;
    const view = this.zoom.step(
      Math.max(fit, w),
      dt,
      focus ? 8 : tracking ? 6 : 4.7,
      snap,
    );
    if (!this.transition || snap) this.zoom.value = Math.max(view, fit);
    const half = this.zoom.value / 2,
      hh = half / aspect;
    const px = this.pan.step(x, dt, focus ? 9 : tracking ? 8 : 5, snap),
      py = this.tilt.step(y, dt, focus ? 9 : tracking ? 8 : 5, snap);
    if (cast.length && (!this.transition || snap)) {
      this.pan.value = clamp(px, right - half, left + half);
      this.tilt.value = clamp(py, bottom - hh, top + hh);
    }
    return { view: this.zoom.value, x: this.pan.value, y: this.tilt.value };
  }
}
