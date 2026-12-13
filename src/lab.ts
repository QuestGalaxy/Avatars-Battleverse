import { Duel } from "./duel";
import { titles } from "./links";
const el = (id: string) => document.getElementById(id)!;
const names = ["Still", "Shield", "Dodge", "Counter", "Free"];
const instructions = ["Hit", "↑ Hit", "↓ Hit", "Forward hit"];
const rates = [1, 0.5, 0.25, 0];
export class Lab {
  active = false;
  demo = false;
  private demoTick = 0;
  private demoIndex = 0;
  private setDemo(value: boolean) {
    this.demo = value;
    this.demoTick = this.demoIndex = 0;
    el("showLink").textContent = value ? "■ Stop" : "▶ Watch";
    for (const id of [
      "pad",
      "guard",
      "strike",
      "special",
      "jump",
      "speed",
      "step",
      "dummy",
    ])
      el(id).inert = value;
  }
  before(d: Duel) {
    if (!this.demo) return;
    const a = d.player;
    this.demoTick++;
    if (this.demoTick < 32 || this.demoIndex !== a.hits || this.demoIndex >= 3)
      return;
    if (this.demoIndex === 1) {
      a.vertical = [0, 1, -1, 0][this.task];
      a.stick = this.task === 3 ? a.dir : 0;
    }
    a.strike();
    a.vertical = a.stick = 0;
    this.demoIndex++;
  }
  rate = 0;
  ticks = 0;
  frames = 0;
  task = 0;
  defense = 0;
  zones = false;
  private streak = 0;
  private total = 0;
  private last = -3;
  private count = 0;
  private record = 0;
  private best = 0;
  private won = false;
  private idle = 0;
  private key = "";
  private reset = () => {};
  constructor() {
    el("showLink").onclick = () => {
      const start = !this.demo;
      this.reset();
      this.setDemo(start);
    };
    el("drill").onclick = () => {
      this.task = (this.task + 1) % 4;
      this.reset();
    };
    el("dummy").onclick = () => {
      this.defense = (this.defense + 1) % names.length;
      this.reset();
    };
    el("speed").onclick = () => {
      this.rate = (this.rate + 1) % 4;
      this.ticks = 0;
      this.labels();
    };
    el("step").onclick = () => {
      this.rate = 3;
      this.ticks += 2;
      this.labels();
    };
    el("zones").onclick = () => {
      this.zones = !this.zones;
      this.labels();
    };
    el("resetLab").onclick = () => this.reset();
  }
  labels() {
    el("speed").textContent = ["1×", "½×", "¼×", "▶"][this.rate];
    el("speed").setAttribute(
      "aria-label",
      this.rate === 3 ? "Resume" : "Change speed",
    );
    el("dummy").textContent = names[this.defense];
    el("zones").setAttribute("aria-pressed", String(this.zones));
  }
  close() {
    this.active = false;
    this.setDemo(false);
    el("lab").hidden = true;
    this.rate = this.task = this.defense = this.ticks = 0;
    this.zones = false;
  }
  attach(d: Duel, reset: () => void) {
    this.reset = reset;
    this.setDemo(false);
    this.ticks =
      this.frames =
      this.streak =
      this.total =
      this.count =
      this.idle =
        0;
    this.won = false;
    this.last = -3;
    this.key = "links28." + d.player.hero;
    try {
      this.record = Number(localStorage.getItem(this.key)) & 15;
      this.best =
        Number(localStorage.getItem(this.key + "." + this.task + ".best")) || 0;
    } catch {
      this.record = 0;
    }
    el("lab").hidden = false;
    this.labels();
    const ai = d.think.bind(d);
    d.think = (dt: number) => {
      const b = d.cpu,
        a = d.player;
      if (this.demo) {
        d.axis = 0;
        return;
      }
      if (this.defense === 4) {
        ai(dt);
        return;
      }
      d.axis = 0;
      if (this.defense === 1) {
        if (!b.guard && b.free) b.defend(0);
      } else if (this.defense === 2 && a.punch >= 0 && !b.roll && !b.evade)
        b.defend(Math.sign(b.x - a.x));
      else if (
        this.defense === 3 &&
        b.free &&
        b.punch < 0 &&
        Math.abs(a.x - b.x) < 4.3 &&
        a.punch >= 0 &&
        a.punch > 0.105
      )
        b.strike();
    };
    this.draw(d);
  }
  get speed() {
    return this.demo ? 0.5 : this.active ? rates[this.rate] : 1;
  }
  after(d: Duel, before: number) {
    this.frames++;
    const a = d.player,
      b = d.cpu;
    d.time = 90;
    if (d.winner !== null || a.lives < 3 || b.lives < 3) {
      this.reset();
      return true;
    }
    if (a.hits !== this.count) {
      if (d.elapsed - this.last > 0.78 || before > b.percent) {
        this.streak = this.total = 0;
      }
      this.streak += a.hits - this.count;
      this.count = a.hits;
      this.total += Math.max(0, b.percent - before);
      this.last = d.elapsed;
      this.idle = 0;
    }
    if (this.demo && this.demoTick > 200) {
      this.reset();
      return true;
    }
    if (!this.demo && !this.won && a.completed === this.task && a.completions) {
      this.won = true;
      this.record |= 1 << this.task;
      this.best = Math.max(this.total, this.best);
      try {
        localStorage.setItem(this.key, String(this.record));
        localStorage.setItem(
          this.key + "." + this.task + ".best",
          String(this.best),
        );
      } catch {}
    }
    if (
      this.defense !== 4 &&
      a.punch < 0 &&
      !a.chain &&
      !a.hurt &&
      !b.hurt &&
      a.storm < 0 &&
      (this.count || Math.abs(b.x - a.x) > 5.2)
    ) {
      if (++this.idle > 175 && !this.won) {
        this.reset();
        return true;
      }
    } else this.idle = 0;
    return false;
  }
  draw(d: Duel) {
    const a = d.player;
    const label = (id: string, str: string) => {
      if (el(id).textContent !== str) el(id).textContent = str;
    };
    label(
      "lesson",
      (this.record & (1 << this.task) ? "✓ " : "") +
        (this.task + 1) +
        "/4  " +
        titles[a.hero][this.task],
    );
    label("cmd", instructions[this.task]);
    const good = a.route === this.task;
    const n =
      this.won || (this.demo && a.completed === this.task)
        ? 3
        : a.confirmed && (a.punch >= 0 || a.chain > 0)
          ? a.confirmed === 1
            ? 1
            : good
              ? 2
              : 0
          : 0;
    if (el("recipe").dataset.n !== String(n))
      el("recipe").dataset.n = String(n);
    label(
      "resultLab",
      this.won
        ? "✓ +" + this.total + "% · Best " + this.best + "% ›"
        : a.confirmed === 2 && !good
          ? "Try " + instructions[this.task]
          : !this.demo && a.confirmed === 1 && a.chain > 0
            ? "Now · " + instructions[this.task]
            : !this.demo && good && a.confirmed === 2
              ? "Finish · Hit"
              : this.streak +
                (this.streak === 1 ? " hit +" : " hits +") +
                this.total +
                "%",
    );
    label(
      "frameNo",
      this.demo
        ? "Demo · ½×"
        : this.rate === 3
          ? "Frame " + Math.floor(this.frames / 2)
          : "Training",
    );
  }
}
