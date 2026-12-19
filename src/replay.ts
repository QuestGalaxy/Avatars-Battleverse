import type { Brawl } from "./brawl";
import * as pc from "playcanvas";
import { cam } from "./render";
import { clamp, smooth } from "./sim";
import { styles, type Duel } from "./duel";
import { voice } from "./audio";
const skip = document.querySelector<HTMLButtonElement>("#replay")!;
const cap = 128;
const tint = document.querySelector<HTMLElement>("#sky")!;
const fx = document.querySelector<HTMLCanvasElement>("#fx")!;
const c = fx.getContext("2d")!;
const v = new pc.Vec3(),
  q = new pc.Quat(),
  end = new pc.Quat();
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
// Record final-stock poses after IK and cloth. No pixel readback, second simulation or network data.
export class Replay {
  nodes: pc.GraphNode[];
  data: Float32Array;
  times: Float64Array = new Float64Array(cap);
  events: Float32Array = new Float32Array(cap * 4);
  count = 0;
  now = 0;
  first = 0;
  peak = -1;
  started = false;
  elapsed = 0;
  done = false;
  struck = false;
  split = 0;
  private roots: number[] = [];
  private best?: {
    score: number;
    final: boolean;
    first: number;
    second: number;
    hero: number;
    count: number;
    now: number;
    data: Float32Array;
    events: Float32Array;
    times: Float64Array;
  };
  private focus = 0;
  private serial = 0;
  private group?: Brawl;
  private banked = false;
  constructor(
    public duel: Duel,
    models: pc.Entity[],
    lifts: pc.GraphNode[],
  ) {
    this.nodes = [
      ...models.flatMap((m) => m.find(() => true) as pc.GraphNode[]),
      ...lifts,
    ];
    this.split = this.nodes.indexOf(models[1]);
    if ("fighters" in duel) {
      this.group = duel as Brawl;
      this.roots = models.map((m) => this.nodes.indexOf(m));
    }
    this.data = new Float32Array(cap * this.nodes.length * 11);
    skip.onclick = () => this.close();
  }
  get canWatch() {
    return !!this.best && this.banked && !reduce.matches && !!this.duel.winner;
  }
  watch() {
    if (!this.canWatch) return;
    this.done = this.started = this.struck = false;
    this.elapsed = 0;
    this.peak = -1;
    skip.onclick = () => this.close();
  }
  close() {
    this.done = true;
    skip.hidden = true;
    skip.onclick = null;
    tint.style.filter = "";
    this.duel.finish = 0;
  }
  capture(dt: number) {
    if (
      reduce.matches ||
      (!this.group && Math.min(this.duel.player.lives, this.duel.cpu.lives) > 1)
    )
      return;
    const match = this.group;
    if (match && this.serial !== match.serial) {
      this.serial = match.serial;
      if (
        match.killer >= 0 &&
        this.count >= 9 &&
        match.highlight > (this.best?.score ?? 0)
      ) {
        this.best = {
          score: match.highlight,
          final: match.winner !== null,
          first: this.roots[match.killer],
          second: this.roots[match.knockout],
          hero: match.fighters[match.killer].hero,
          count: this.count,
          now: this.now,
          data: this.data.slice(),
          events: this.events.slice(),
          times: this.times.slice(),
        };
      }
    }
    this.now += dt;
    if (
      this.count &&
      this.now - this.times[(this.count - 1) % cap] <
        (this.group ? 0.028 : 0.014)
    )
      return;
    const i = this.count++ % cap;
    this.times[i] = this.now;
    let j = i * this.nodes.length * 11;
    const d = this.data;
    for (const node of this.nodes) {
      const p = node.getLocalPosition(),
        r = node.getLocalRotation(),
        s = node.getLocalScale();
      d[j++] = p.x;
      d[j++] = p.y;
      d[j++] = p.z;
      d[j++] = r.x;
      d[j++] = r.y;
      d[j++] = r.z;
      d[j++] = r.w;
      d[j++] = s.x;
      d[j++] = s.y;
      d[j++] = s.z;
      d[j++] = Number(node.enabled);
    }
    if (match) {
      const actors = match.fighters;
      const striker = actors.findIndex(
        (f) => f.lives && f.flash >= 0 && f.flash < 0.04,
      );
      if (striker >= 0) {
        const f = actors[striker];
        this.events.set([f.flash, f.ix, f.iy, this.roots[striker]], i * 4);
      } else this.events[i * 4] = -1;
      return;
    }
    const a = this.duel.player,
      b = this.duel.cpu,
      f = a.flash >= 0 && (b.flash < 0 || a.flash <= b.flash) ? a : b;
    this.events[i * 4] = f.flash;
    this.events[i * 4 + 1] = f.ix;
    this.events[i * 4 + 2] = f.iy;
    this.events[i * 4 + 3] = f === a ? 1 : -1;
  }
  show(dt: number) {
    const d = this.duel;
    if (this.group && !this.banked) {
      if (!this.best) return false;
      this.banked = true;
      const b = this.best;
      this.focus = b.first;
      this.split = b.second;
      this.data = b.data;
      this.events = b.events;
      this.times = b.times;
      this.count = b.count;
      this.now = b.now;
    }
    if (
      this.done ||
      !d.winner ||
      (!this.group && d.time <= 0) ||
      this.count < 9 ||
      reduce.matches
    ) {
      if (this.started && !this.done) this.close();
      return false;
    }
    const last = this.count - 1,
      at = (n: number) => this.times[n % cap];
    if (!this.started) {
      this.started = true;
      skip.hidden = false;
      this.first = Math.max(0, this.count - cap);
      while (this.first < last && at(last) - at(this.first) > 1.55)
        this.first++;
      for (let j = last; j >= this.first; j--) {
        const o = (j % cap) * 4;
        if (
          this.events[o] >= 0 &&
          this.events[o] < (this.group ? 0.04 : 0.025) &&
          this.events[o + 3] === (this.group ? this.focus : d.winner)
        ) {
          // A contact may span several samples during hit stop. Hold the
          // first contact pose, before the victim has travelled away.
          this.peak = j;
          while (this.peak > this.first) {
            const previous = ((this.peak - 1) % cap) * 4;
            if (
              this.events[previous] < 0 ||
              this.events[previous + 3] !== this.events[o + 3] ||
              this.events[previous + 1] !== this.events[o + 1] ||
              this.events[previous + 2] !== this.events[o + 2]
            )
              break;
            this.peak--;
          }
          break;
        }
      }
      if (this.peak >= 0)
        while (this.first < this.peak && at(this.peak) - at(this.first) > 0.36)
          this.first++;
      skip.querySelector("strong")!.textContent = this.group
        ? d.stage?.plan && this.best?.final
          ? "FINAL K.O."
          : "TOP K.O."
        : this.peak >= 0
          ? "FINAL HIT"
          : "K.O.";
    }
    this.elapsed += dt;
    const t = this.elapsed;
    if (t > 2.08) {
      this.close();
      return false;
    }
    const impact = this.peak >= 0 ? at(this.peak) : at(last) - 0.22;
    const target =
      t < 0.63
        ? at(this.first) + (impact - at(this.first)) * smooth(t / 0.63)
        : impact + (at(last) - impact) * smooth((t - 0.79) / 1.05);
    let i = this.first;
    while (i < last && at(i + 1) < target) i++;
    const n = Math.min(last, i + 1),
      mix = clamp((target - at(i)) / Math.max(0.0001, at(n) - at(i)));
    const stride = this.nodes.length * 11,
      a = (i % cap) * stride,
      b = (n % cap) * stride,
      m = this.data;
    const lerp = (j: number) => m[a + j] + (m[b + j] - m[a + j]) * mix;
    let j = 0;
    let index = 0;
    for (const node of this.nodes) {
      if (this.group && this.roots.includes(index))
        node.enabled = index === this.focus || index === this.split;
      index++;
      node.setLocalPosition(lerp(j), lerp(j + 1), lerp(j + 2));
      q.set(m[a + j + 3], m[a + j + 4], m[a + j + 5], m[a + j + 6]);
      end.set(m[b + j + 3], m[b + j + 4], m[b + j + 5], m[b + j + 6]);
      node.setLocalRotation(q.slerp(q, end, mix));
      node.setLocalScale(lerp(j + 7), lerp(j + 8), lerp(j + 9));
      if (
        node.name === "Cargo" ||
        node.name === "Ledge" ||
        node.name === "City" ||
        node.name === "Island" ||
        node.name.startsWith("Lift") ||
        node.name === "ContactShadow"
      )
        node.enabled = !!m[a + j + 10];
      j += 11;
    }
    const p = this.nodes[this.focus].getPosition(),
      r = this.nodes[this.split].getPosition();
    const ratio = innerWidth / innerHeight,
      progress = smooth(t / 2),
      pulse = Math.exp(-Math.abs(t - 0.69) * 7);
    const x = (p.x + r.x) / 2,
      y = (p.y + r.y) / 2 + 1.98;
    const closeShot = t >= 0.46 && t < 1.08;
    const angle =
      (t < 0.46
        ? 0.34 - 0.22 * t
        : closeShot
          ? -0.41 + 0.16 * (t - 0.46)
          : 0.21 - 0.3 * (t - 1.08)) * d.winner;
    const height = Math.max(
      (closeShot ? 3.55 : 4.15) - 0.45 * pulse,
      Math.abs(p.y - r.y) * 0.57 + 3.13,
      (Math.abs(p.x - r.x) * 0.5 + 2.84) / ratio,
    );
    cam.camera!.orthoHeight = height;
    cam.setPosition(
      x + 30 * Math.sin(angle),
      y + (closeShot ? -1.46 : 2.8 + progress * 4),
      30 * Math.cos(angle),
    );
    if (d.stage?.plan) {
      const z = (p.z + r.z) / 2;
      cam.camera!.orthoHeight = Math.max(
        height,
        Math.abs(p.z - r.z) * 0.36 + 4,
      );
      const orbit = (progress - 0.45) * 0.77 * d.winner;
      const depth = Math.abs(
        (p.z - r.z) * Math.cos(orbit) + (p.x - r.x) * Math.sin(orbit),
      );
      const across = Math.abs(
        (p.x - r.x) * Math.cos(orbit) - (p.z - r.z) * Math.sin(orbit),
      );
      cam.camera!.orthoHeight =
        Math.max(
          cam.camera!.orthoHeight,
          3.58 + depth * 0.31,
          (across * 0.5 + 2.5) / ratio,
        ) +
        1.32 * progress -
        0.56 * pulse;
      cam.setPosition(
        x + Math.sin(orbit) * 28,
        y + 16 - 5 * pulse + 5 * progress,
        z + Math.cos(orbit) * 28,
      );
      cam.lookAt(x, y, z);
    } else cam.lookAt(x, y, 0);
    tint.style.filter = "brightness(.53) saturate(1.16)";
    const W = fx.width,
      H = fx.height;
    c.resetTransform();
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, W, H);
    const hero =
        this.best?.hero ?? (d.winner === 1 ? d.player.hero : d.cpu.hero),
      color = styles[hero].color;
    if (t > 0.63 && !this.struck) {
      voice(hero, "heavy");
      this.struck = true;
    }
    // Frame the impact with hero-coloured streaks, keeping both faces clear.
    if (this.peak >= 0 && t > 0.45 && t < 1.23) {
      c.save();
      const phase = Math.sin((Math.PI * (t - 0.45)) / 0.78);
      const rim = c.createRadialGradient(
        W * 0.5,
        H * 0.5,
        H * 0.26,
        W * 0.5,
        H * 0.5,
        W * 0.62,
      );
      rim.addColorStop(0, "#08081b00");
      rim.addColorStop(0.64, "#0e0a3299");
      rim.addColorStop(1, color);
      c.globalAlpha = phase * 0.85;
      c.fillStyle = rim;
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#080c23";
      const bar = H * 0.068 * phase;
      c.fillRect(0, 0, W, bar);
      c.fillRect(0, H - bar, W, bar);
      c.restore();
    }
    const o = (this.peak % cap) * 4;
    if (this.peak >= 0) {
      cam.camera!.worldToScreen(
        v.set(this.events[o + 1], this.events[o + 2], 0),
        v,
      );
      const X = (v.x * W) / innerWidth,
        Y = (v.y * H) / innerHeight;
      c.save();
      c.translate(X, Y);
      c.globalCompositeOperation = "lighter";
      const life = clamp((t - 0.61) / 0.61);
      if (life > 0 && life < 1) {
        c.globalAlpha = (1 - life) * 0.88;
        for (let j = 0; j < 48; j++) {
          c.rotate(2.4);
          c.fillStyle = j % 3 ? color : "#fff";
          const length = H * (0.08 + 0.022 * (j % 8)),
            offset = H * life * (0.41 + 0.09 * (j % 4));
          c.beginPath();
          c.moveTo(offset, -H * 0.006);
          c.lineTo(offset + length, 0);
          c.lineTo(offset, H * 0.006);
          c.fill();
        }
        // Angular lightning for Volt, concentric pressure waves for Fury.
        c.strokeStyle = color;
        c.lineWidth = H * 0.008;
        if (hero === 0) {
          for (let side = 0; side < 5; side++) {
            c.rotate((2 * Math.PI) / 5);
            c.beginPath();
            c.moveTo(0, 0);
            for (let k = 1; k <= 8; k++)
              c.lineTo(
                H * (k * 0.032 + life * 0.24),
                H * Math.sin(k * 5 + side * 3) * 0.046,
              );
            c.stroke();
          }
        } else if (hero === 1) {
          for (let k = 1; k <= 3; k++) {
            const radius = H * (0.048 + life * 0.47) * k;
            c.beginPath();
            c.ellipse(0, 0, radius, radius * 0.48, -0.48, 0, Math.PI * 2);
            c.stroke();
          }
        }
        c.strokeStyle = "#fff";
        c.lineWidth = H * 0.007;
        c.beginPath();
        c.arc(0, 0, H * (0.08 + life * 0.45), 0, 2 * Math.PI);
        c.stroke();
      }
      c.restore();
    }
    c.save();
    for (let k = 0; k < 36; k++) {
      const theta = 2.4 * k,
        dx = Math.cos(theta),
        dy = Math.sin(theta);
      c.globalAlpha = 0.16 + pulse * 0.52;
      c.strokeStyle = k % 3 ? color : "#fff";
      c.lineWidth = H * (0.002 + (k % 3) * 0.001);
      c.beginPath();
      c.moveTo(W * (0.5 + 0.63 * dx), H * (0.5 + 0.68 * dy));
      c.lineTo(
        W * (0.5 + (0.48 - 0.07 * pulse) * dx),
        H * (0.5 + (0.5 - 0.03 * (k % 4)) * dy),
      );
      c.stroke();
    }
    if (t > 1.46) {
      c.globalAlpha = 1;
      const scale = 1 + 0.46 * (1 - smooth((t - 1.46) / 0.18));
      const vertical = Math.abs(p.y - r.y) > Math.abs(p.x - r.x) * 0.85;
      c.translate(W * (vertical ? 0.76 : 0.5), H * 0.51);
      c.scale(scale * (vertical ? 0.75 : 1), scale * (vertical ? 0.75 : 1));
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "italic 900 " + H * 0.26 + "px Montserrat, sans-serif";
      c.strokeStyle = "#121333";
      c.lineWidth = H * 0.033;
      c.lineJoin = "round";
      c.shadowColor = "#f56821";
      c.shadowBlur = H * 0.047;
      c.strokeText("K.O.", 0, 0);
      c.shadowBlur = 0;
      const fill = c.createLinearGradient(0, -H * 0.11, 0, H * 0.1);
      fill.addColorStop(0, "white");
      fill.addColorStop(0.48, "#fffac0");
      fill.addColorStop(1, "#ff9611");
      c.fillStyle = fill;
      c.fillText("K.O.", 0, 0);
    }
    c.restore();
    return true;
  }
}
