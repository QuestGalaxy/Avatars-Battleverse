import * as pc from "playcanvas";
import {
  shadow,
  app,
  cam,
  load,
  costume,
  light,
  skyLight,
  flashLight,
} from "./render";
import { rig } from "./pose";
import { back, front } from "./fx";
import { clamp, smooth } from "./sim";
import { Journey, crew, chapters } from "./saga";
import tracks from "./warden.json";
const poses = new WeakMap<pc.Entity, ReturnType<typeof rig>>();
function animator(m: pc.Entity) {
  if (!poses.has(m)) poses.set(m, rig(m));
  return poses.get(m)!;
}
const assets = new Map<string, Promise<pc.Entity>>();
function get(name: string) {
  if (!assets.has(name))
    assets.set(
      name,
      load(name)
        .then((m) => {
          m.enabled = false;
          return m;
        })
        .catch((e) => {
          assets.delete(name);
          throw e;
        }),
    );
  return assets.get(name)!;
}
const { cos, sin, PI } = Math;
const sky = document.getElementById("sky")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let contact: pc.Entity;
export class StoryScene {
  hero!: pc.Entity;
  boss!: pc.Entity;
  garden!: pc.Entity;
  kit!: pc.Entity;
  drone!: pc.Entity;
  pose!: ReturnType<typeof rig>;
  cast: { model: pc.Entity; pose: ReturnType<typeof rig> }[] = [];
  root = new pc.Entity();
  pool: pc.Entity[] = [];
  used = 0;
  hidden: pc.Entity[] = [];
  style = "";
  oldZone = -1;
  cy = 0;
  cx = 0;
  h = 6;
  id = 0;
  async init(hero: number, id: number, prologue: boolean) {
    this.id = id;
    [this.hero, this.boss, this.kit, this.drone, this.garden] =
      await Promise.all([
        get(crew[hero]),
        get("story-" + chapters[id][1].toLowerCase()),
        get("story-kit"),
        get("drone"),
        get("story-skyfall"),
      ]);
    this.pose = animator(this.hero);
    if (prologue)
      this.cast = await Promise.all(
        crew
          .filter((_, i) => i !== hero)
          .map(async (n) => {
            const model = await get(n);
            return { model, pose: animator(model) };
          }),
      );
  }
  enter() {
    for (const e of app.root.children as pc.Entity[])
      if (e !== cam && e.enabled) {
        e.enabled = false;
        this.hidden.push(e);
      }
    app.root.addChild(this.root);
    contact ??= shadow();
    contact.reparent(this.root);
    contact.setLocalScale(3.6, 1, 2.6);
    contact.setEulerAngles(7, 0, 0);
    this.hero.enabled = true;
    this.style = sky.style.cssText;
    sky.style.cssText =
      "background-image:url(/" +
      chapters[this.id][3] +
      ".webp)!important;filter:hue-rotate(" +
      [0, 64, 0, 0, 0, -29, 0, -65, 28, -34][this.id] +
      "deg)";
    document.body.classList.add("inSaga");
    skyLight([0, 0, 2, 3, 1, 3, 4, 1, 0, 4][this.id]);
  }
  leave() {
    contact.enabled = false;
    contact.reparent(app.root);
    this.root.destroy();
    for (const a of this.cast) a.model.enabled = false;
    this.hero.enabled = this.boss.enabled = false;
    for (const e of this.hidden) e.enabled = true;
    document.body.classList.remove("inSaga");
    sky.style.cssText = this.style;
    skyLight(0);
    flashLight(0, 0);
  }
  place(name: string, x: number, y: number, z: number, scale = 1, sy = scale) {
    let m = this.pool[this.used];
    if (!m || m.name !== name) {
      m?.destroy();
      m = (
        name === "bot"
          ? this.drone
          : ((this.garden.findByName(name) ??
              this.kit.findByName(name)) as pc.Entity)
      ).clone();
      m.name = name;
      this.root.addChild(m);
      this.pool[this.used] = m;
    }
    this.used++;
    m.enabled = true;
    m.setPosition(x, y, z);
    m.setLocalScale(scale, sy, scale);
    m.setEulerAngles(0, 0, 0);
    return m;
  }
  draw(j: Journey) {
    const g = j.g,
      t = j.time,
      id = j.id,
      ch = chapters[id],
      tone = "#" + ch[4],
      r = innerWidth / innerHeight;
    const opening = j.mode === "opening",
      intro = j.mode === "challenge",
      fall = j.mode === "fall",
      form = j.mode === "transform",
      battle = j.zone === 3;
    const result = ["reward", "ending", "lost"].includes(j.mode);
    const wide = battle || opening,
      still = reduced.matches;
    const aim = wide
      ? (g.x + j.bx) / 2
      : g.x + 1.62 + clamp(g.vx * 0.21, -3, 2.1);
    let h = wide
        ? Math.max(id === 0 ? 8.65 : 7.4, Math.abs(j.bx - g.x) * 0.34 + 3.1)
        : Math.max(5.72 + (j.cave ? 0.8 : 0), 9.7 / r),
      cy = wide ? (id === 0 ? 5.2 : 4.25) : 2.34 + g.y * 0.82,
      cx = aim;
    if (opening) {
      h =
        t < 3 ? 9 : t < 6 ? 7.2 : t < 9 ? 3.35 : 3.35 + smooth((t - 9) / 3) * 3;
      cx = t < 6 ? 0 : smooth((t - 9) / 3) * 3;
      cy = t < 6 ? 5 : 2;
    }
    if (intro && !still) {
      const k = smooth((t - 2.5) / 2);
      cx = j.bx + (aim - j.bx) * k;
      cy = (id === 0 ? 7.6 : 5.1) - k;
      h = 5.55 + k * 2;
    }
    if (form || result) {
      h = 3.58;
      cx = g.x + (result ? h * r * 0.46 : 0);
      cy = g.y + 1.88;
    }
    if (!still && j.playing && this.oldZone === j.zone) {
      cx = this.cx + (cx - this.cx) * 0.135;
      cy = this.cy + (cy - this.cy) * 0.14;
      h = this.h + (h - this.h) * 0.155;
    }
    this.oldZone = j.zone;
    this.cx = cx;
    this.cy = cy;
    this.h = h;
    const shake = still
      ? 0
      : sin(t * 79) *
        (j.impact * 0.42 + (j.wave && battle ? 0.08 : 0) + j.armourTime * 0.16);
    if (!still && j.playing) h -= j.impact * 0.87;
    cam.camera!.orthoHeight = h;
    cam.setEulerAngles(-6, 0, 0);
    cam.setPosition(cx, cy + shake, 0);
    cam.translateLocal(0, 0, 40);
    this.used = 0;
    const land = id === 0 ? "Garden0" : "Land" + id;
    const skyfall = id === 0 && !j.cave;
    if (skyfall && !result && (!opening || t >= 6)) {
      const vista = battle ? 2 : j.zone;
      for (let i = -1; i <= 1; i++) {
        const x = cx * 0.71 + Math.floor((cx * 0.29 + 9) / 18) * 18 + i * 18;
        this.place("Garden0", x + 6, -2.4, -14, 0.67);
        this.place(
          ["Spire", "Grove", "Cloister"][vista],
          x + 6,
          -2.4,
          -14,
          0.65,
        );
      }
      if (battle) {
        this.place("Cloister", 4, -0.34, -7, 1.68);
        for (const sign of [-1, 1])
          this.place("Grove", 4 + sign * 12, 0, -4.2, 1.33);
      } else
        for (const l of j.floors) {
          if (l.w < 4 || l.bridge || Math.abs(l.x - cx) > h * r + 7) continue;
          const i = Math.round(l.x / 12);
          if (i % 3 !== 1)
            this.place(
              ["Grove", "Cloister", "Spire", "Grove", "Cloister"][
                (i + vista) % 5
              ],
              l.x - 1.5,
              l.y,
              -3.85,
              0.72 + 0.14 * (i % 3),
            );
          if (i % 3 === 1) this.place("Falls", l.x + 3, l.y - 0.23, 2.13, 0.55);
        }
    }

    const openingX = opening && t < 6;
    if (!openingX && !result && !skyfall) {
      if (battle) {
        for (const k of [-1, 1])
          this.place("Relic" + id, 4 + k * 11, 0, -4, 1.26);
      } else if (!j.cave)
        for (const l of j.floors)
          if (
            l.w > 4 &&
            Math.round(l.x / 12) % 3 === 0 &&
            Math.abs(l.x - cx) < h * r + 6
          )
            this.place("Relic" + id, l.x - 2, l.y, -3.8, 0.78);
    }

    for (const l of j.floors) {
      if (
        Math.abs(l.x - cx) > h * r + l.w ||
        openingX ||
        result ||
        (l.hidden && j.s.done <= id)
      )
        continue;
      if (battle && skyfall && j.phase)
        this.place(land, l.x, l.y, 0, 1.07, 1.36);
      else if (battle) {
        for (let n = -1; n <= 1; n++)
          this.place(
            land,
            l.x + n * 10.62,
            j.phase ? -0.11 * Math.abs(n) * Math.abs(sin(t * 4)) : 0,
            0,
            1.07,
            1.36,
          );
      } else if (l.bridge) {
        const crack = l.crack ?? 0;
        if (crack < 2.3) {
          const fall = Math.max(0, crack - 1.48);
          this.place(
            "Span",
            l.x,
            l.y - fall * fall * 29 + (still ? 0 : sin(55 * t) * crack * 0.04),
            0,
            l.w / 5,
            1,
          ).rotateLocal(0, 0, fall * 75);
        }
      } else
        this.place(
          skyfall ? "Garden" + Math.abs(Math.round(l.x / 12) % 3) : land,
          l.x,
          l.y,
          0,
          l.w / 5,
          Math.min(l.w / 5, 1),
        );
    }
    let ground = -Infinity;
    for (const l of j.floors)
      if (
        Math.abs(l.x - g.x) <= l.w + 0.18 &&
        l.y <= g.y + 0.03 &&
        (!l.hidden || j.s.done > id) &&
        (l.crack ?? 0) < 1.48
      )
        ground = Math.max(ground, l.y);
    contact.enabled = !opening && !result && Number.isFinite(ground);
    if (contact.enabled) contact.setPosition(g.x, ground + 0.065, 0.05);
    if (result) this.place(land, g.x, g.y, 0, 1.2);
    if (j.ice) this.place("Land3", j.iceX, j.iceY, 0, 0.8, 0.29);
    const showBoss = battle && !result && !form;
    this.boss.enabled = showBoss;
    if (showBoss) {
      const scale =
        [2.03, 1.43, 1.6, 1.32, 1.46, 1.41, 1.35, 1.44, 1.45, 1.64][id] *
        (fall ? 1 - smooth((t - 1.45) / 0.95) : 1);
      this.boss.setLocalScale(scale, scale, scale);
      this.boss.setPosition(
        j.bx,
        (skyfall && j.phase
          ? (j.floors.find((l) => Math.abs(l.x - j.bx) <= l.w)?.y ?? 0)
          : 0) +
          (intro && !still ? 9 * (1 - smooth(t / 1.4)) : 0) +
          (j.phase === 2 ? 0.32 + 0.32 * sin(t * 4) : 0),
        -0.56,
      );
      this.boss.setEulerAngles(0, g.x < j.bx ? -23 : 23, 0);
      if (id === 0) {
        const y = this.boss.getPosition().y;
        const relic = this.place("Diadem", j.bx, 10.55 + y, -0.45, scale);
        relic.setEulerAngles(0, g.x < j.bx ? -23 : 23, 0);
        for (const sign of [-1, 1]) {
          const stage = sign === -1 ? 1 : 2;
          if (j.phase < stage || (j.phase === stage && j.armourTime)) {
            const drop = j.phase === stage ? 0.85 - j.armourTime : 0;
            this.place(
              "Plate" + sign,
              j.bx + sign * (0.86 + drop * 6),
              y + 5.51 - drop * drop * 17,
              -0.56,
              scale * 0.87,
            ).setEulerAngles(0, g.x < j.bx ? -23 : 23, sign * drop * 105);
          }
        }
      }
      const frame = fall
        ? 98 + Math.floor(clamp(t / 1.7) * 21)
        : intro
          ? 73 + Math.floor((t / 4.6) * 24)
          : j.attack < 0.8
            ? 36 + Math.floor(clamp((0.8 - j.attack) / 1.42) * 36)
            : Math.floor((g.t % 1.5) * 24);
      const row = tracks[id][frame];
      ["Torso", "Mask", "ArmL", "ArmR"].forEach((n, i) =>
        this.boss
          .findByName(n)!
          .setLocalEulerAngles(
            row[2 * i] + (i === 0 ? j.flash * 90 : 0),
            0,
            -row[2 * i + 1],
          ),
      );
    }
    const bg = back,
      fg = front,
      u = fg.canvas.height / (h * 2);
    for (const c of [bg, fg]) {
      c.resetTransform();
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      c.save();
      c.setTransform(
        u,
        0,
        0,
        -u,
        c.canvas.width / 2 - u * cx,
        c.canvas.height / 2 + u * cy,
      );
      c.lineCap = "round";
    }
    function orb(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      size: number,
      color: string,
    ) {
      const d = c.createRadialGradient(x, y, 0, x, y, size);
      d.addColorStop(0, "#ffffff");
      d.addColorStop(0.21, color);
      d.addColorStop(1, color + "00");
      c.fillStyle = d;
      c.fillRect(x - size, y - size, 2 * size, 2 * size);
    }
    function ring(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      size: number,
      color: string,
      width = 0.06,
    ) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(x, y, size, 0, PI * 2);
      c.stroke();
    }
    bg.fillStyle = [
      "#16458218",
      "#0d633776",
      "#73130644",
      "#0c438a33",
      "#5435113d",
      "#00356ab5",
      "#24277d43",
      "#230d51a1",
      "#5120545e",
      "#280a42a1",
    ][id];
    bg.fillRect(cx - h * r, cy - h, 2 * h * r, 2 * h);
    for (let n = 0; n < 54; n++) {
      const x = cx + ((n * 7.13 + cx * -0.35 + 1000) % (2 * h * r)) - h * r,
        y = cy + ((n * 13.82 + (still ? 0 : g.t * 0.54)) % (2 * h)) - h;
      if (id === 5) ring(bg, x, y, 0.1 + sin(n) * 0.05, "#bafaff80", 0.025);
      else orb(bg, x, y, 0.09 + 0.07 * cos(n), tone);
    }
    if (j.cave) {
      bg.fillStyle = "#080528df";
      bg.fillRect(cx - h * r, cy - h, 2 * h * r, 2 * h);
      for (let i = 0; i < 20; i++) {
        const x = cx - h * r + i * 2 - ((cx * 0.4) % 2);
        bg.fillStyle = i % 2 ? "#352451" : "#211744";
        bg.beginPath();
        bg.moveTo(x, cy + h);
        bg.lineTo(x + 2.2, cy + h);
        bg.lineTo(x + 0.7, cy + h - 1.8 - Math.abs(sin(i)) * 2.8);
        bg.fill();
        orb(bg, x, cy + h - 1.8 - Math.abs(sin(i)) * 2.8, 0.32, tone);
      }
    }
    if (id === 1 || id === 7)
      for (let i = -5; i <= 5; i++) {
        const x = cx + i * 4 - ((cx * 0.3) % 4);
        bg.fillStyle = id === 1 ? "#093b3d88" : "#18062f80";
        bg.fillRect(x, -8, 0.48, 23);
        for (let n = 0; n < 7; n++) {
          bg.beginPath();
          bg.arc(
            x + cos(n) * 1.4,
            cy + h - 1 + sin(i * 4 + n) * 1.4,
            1.52,
            0,
            PI * 2,
          );
          bg.fill();
        }
      }
    for (const shot of j.projectiles) {
      orb(fg, shot.x, shot.y, 0.75, "#ff3453");
      orb(fg, shot.x - shot.vx * 0.045, shot.y, 0.43, "#ffbd33");
    }
    if (skyfall && !openingX && !battle && !result) {
      for (const l of j.floors)
        if (
          l.w >= 4 &&
          Math.round(l.x / 12) % 3 === 1 &&
          !l.bridge &&
          Math.abs(l.x - cx) < 16
        ) {
          for (let n = 0; n < 23; n++) {
            const x = l.x + 2 + sin(n * 49) * 1.07,
              y = l.y - 1.25 - ((n * 2.31 + (still ? 0 : g.t * 5)) % 8);
            bg.fillStyle = "#d9ffffa8";
            bg.fillRect(x, y, 0.035, 0.28);
          }
        }
      for (let n = 0; n < 28; n++) {
        const tau = still ? 0 : g.t;
        const x =
            cx +
            ((n * 3.97 + tau * 1.9 + 500 - cx * 1.24) % (2 * r * h)) -
            r * h,
          y = cy + h - ((n * 7.82 + tau * 0.9) % (h * 2));
        fg.fillStyle = n % 3 ? "#ffb8d7b8" : "#ffe9aca8";
        fg.beginPath();
        fg.ellipse(x, y, 0.109, 0.038, n + tau * 2, 0, PI * 2);
        fg.fill();
      }
    }
    if (j.mode === "ending") {
      for (let n = 0; n < 10; n++) {
        const a = (n * PI) / 5 + (still ? 0 : t * 0.51),
          d = j.s.ending === "one" ? 3 * (1 - smooth(t / 2)) + 0.42 : 2.96;
        orb(
          bg,
          g.x + d * cos(a),
          g.y + 1.9 + d * sin(a),
          0.56,
          "#" + chapters[n][4],
        );
      }
    }
    if (!result && !openingX) {
      for (const a of j.items) {
        if (a.hp <= 0 || Math.abs(a.x - cx) > h * r + 3) continue;
        const x = a.x,
          y = a.y + 0.15 * sin(g.t * 3 + a.x);
        if (a.kind === "bot" || a.kind === "friend") {
          const ally = a.kind === "friend";
          const type = a.species ?? 0,
            scale = [0.86, 0.89, 1.03, 0.91, 1.12, 1.42][type];
          const yy = ally
            ? y + 0.35
            : [0, 1, 3].includes(type)
              ? y
              : a.y - 1.65 + 1.37 * scale;
          this.place(
            ally ? "bot" : "Enemy" + type,
            x,
            yy,
            0,
            ally ? 0.61 : scale,
          ).setEulerAngles(
            0,
            x < g.x ? 25 : -25,
            (a.stun ?? 0) * 55 * (g.x < x ? -1 : 1) + sin(g.t * 6) * 3,
          );
          if (a.warning) {
            ring(fg, x, yy, scale * 1.55, "#ffbd51", 0.077);
            if (type === 2 || type === 5) {
              fg.fillStyle = "#ff554e73";
              const w = type === 5 ? 4.5 : 2.86;
              fg.fillRect((a.focus ?? g.x) - w, a.y - 1.65, w * 2, 0.29);
            }
          }
          orb(bg, x, y, 1.84, ally ? "#31ffea" : "#ff3065");
          if (!ally) {
            fg.fillStyle = "#4b1836";
            fg.fillRect(x - 1, yy + scale * 1.88, 2, 0.12);
            fg.fillStyle = "#ff6575";
            fg.fillRect(
              x - 1,
              yy + scale * 1.88,
              (2 * a.hp) / (a.max ?? a.hp),
              0.12,
            );
          }
        } else if (a.kind === "portal" || a.kind === "exit") {
          this.place("Gate", x, a.y - 1.8, -0.5, 0.67);
          orb(bg, x, a.y, 2.2, "#ae42ff");
        } else if (a.kind === "gate") {
          this.place("Gate", x, a.y - 1, -0.4);
          orb(bg, x, a.y + 1.62, 3, tone);
        } else if (
          a.kind === "chest" ||
          a.kind === "secret" ||
          a.kind === "vault"
        ) {
          this.place("Chest", x, a.y - 1.3, 0);
          orb(bg, x, y - 0.6, 1.56, "#ffe576");
        } else if (a.kind === "trap") {
          const hot = sin(a.time * 2) > 0.36;
          for (let n = -2; n <= 2; n++)
            orb(fg, x + n * 0.63, a.y + 0.3, hot ? 0.79 : 0.22, "#ff3738");
        } else {
          const seal = a.kind === "seal",
            buff = a.kind === "buff",
            color = seal ? "#ffda35" : buff ? "#fa55be" : tone;
          orb(bg, x, y, 1.45, color);
          ring(fg, x, y, 0.62, color, 0.09);
          fg.save();
          fg.translate(x, y);
          fg.rotate(buff ? 0 : g.t);
          fg.fillStyle = "#fff";
          fg.fillRect(-0.105, -0.39, 0.21, 0.78);
          fg.fillRect(-0.39, -0.105, 0.78, 0.21);
          fg.restore();
        }
      }
    }
    if (openingX) {
      if (t < 3) {
        const k = smooth((t - 1.4) / 1.6);
        for (let i = 0; i < 4; i++) {
          fg.beginPath();
          fg.strokeStyle = i % 2 ? "#70f9ff" : "#fff";
          fg.lineWidth = 0.084;
          for (let n = 0; n <= 22; n++) {
            const a = (i * PI) / 2 + 0.7 + n * 0.081,
              r = 2 + (n / 22) * (2 + k * 7);
            fg.lineTo(cos(a) * r + sin(n * 19 + t * 13) * 0.15, 5 + sin(a) * r);
          }
          fg.stroke();
        }
      }
      for (let i = 0; i < 10; i++) {
        const a = (i * PI) / 5 + t * 0.6,
          r = 1.8 + smooth((t - 1.6) / 1.5) * 12;
        orb(fg, cos(a) * r, 5 + sin(a) * r, 0.76, "#ffc964");
      }
      if (t < 3) {
        orb(fg, 0, 5, 5, "#ff3a77");
        this.place("Gate", 0, 2.36, 0).rotateLocal(0, 0, t * 24);
      }
    }
    for (const [i, a] of this.cast.entries()) {
      a.model.enabled = opening && t < 4.3;
      if (a.model.enabled) {
        const angle = i * PI * 0.5 + 0.6 + t * 0.16,
          dist = 6 + smooth((t - 1.8) / 2) * 19;
        g.preview = "glide";
        g.phase = (g.t + i * 0.2) % 1;
        a.pose(g, true, still ? 0 : sin(angle) * 42 + t * 16);
        a.model.setPosition(
          cos(angle) * dist,
          3.4 + sin(angle) * dist * 0.73,
          -1,
        );
      }
    }
    const view = opening || intro || form || result;
    if (view) {
      g.preview = form
        ? "ascend"
        : opening
          ? "awaken"
          : intro
            ? "arrival"
            : j.mode === "lost"
              ? "stumble"
              : "podium";
      g.phase = clamp(opening ? (t - 6) / 3 : t / (form ? 1 : 1.8));
    }
    this.pose(g, view, form && !still ? 360 * smooth(t) : 18);
    const m = this.hero;
    m.enabled = !opening || t >= 3;
    if (view)
      m.setPosition(
        g.x,
        opening && t < 6 ? 12 * (1 - smooth((t - 3) / 3)) : g.y,
        0,
      );
    costume(m, j.buff[7] ? 2 : j.s.skin);
    const p = m.getPosition();
    if (m.enabled) {
      if (form || j.buff[7]) {
        const energy = ["#43eaff", "#ff497f", "#ffdd62", "#83ecff", "#ff7435"][
          g.hero
        ];
        orb(bg, p.x, p.y + 1.85, 4.2, energy);
        for (let n = 0; n < 5 + g.hero; n++) {
          const a = (n * PI * 2) / (5 + g.hero) + g.t * 2;
          orb(
            fg,
            p.x + 2.45 * cos(a),
            p.y + 1.92 + 2.28 * sin(a),
            0.44,
            energy,
          );
        }
      }
      if (j.s.wear) {
        const off = [
          [1.05, 1.32],
          [0, 1.54],
          [0, 1.64],
          [0, 3.83],
          [0, 1.18],
        ][g.hero];
        const gift = this.place(
          "Gift" + g.hero,
          p.x + g.dir * off[0],
          p.y + off[1],
          g.hero === 2 ? -1 : 1.21,
          (g.hero === 2 ? 1.65 : 0.58) + j.s.gear[g.hero] * 0.074,
        );
        gift.setEulerAngles(0, 0, 5 * sin(g.t * 3));
      }
      if (g.blockSpark)
        ring(fg, g.x, g.y + 1.8, 3.6 - 7 * g.blockSpark, "#fff1a9", 0.18);
      if (g.dust) {
        for (let i = 0; i < 11; i++)
          orb(
            fg,
            g.dustX + sin(i * 11) * (3 - g.dust * 5),
            g.dustY + 0.24 + sin(i) * 0.17,
            g.dust * 1.8,
            "#ffeeca",
          );
      }
      if (g.punch >= 0 && g.connected && g.flash >= 0 && g.flash < 0.19) {
        const a = g.flash / 0.19;
        fg.save();
        fg.translate(g.x, g.y + 1.6);
        fg.scale(g.dir, 1);
        fg.globalAlpha = 0.8 * (1 - a);
        for (let i = 0; i < 3; i++) {
          fg.strokeStyle = i === 1 ? "#ffffff" : tone;
          fg.lineWidth = 0.07 + i * 0.037;
          fg.beginPath();
          fg.arc(0, 0, 2.51 + i * 0.16, -1.3 + a, 0.25 + a * 0.85);
          fg.stroke();
        }
        fg.restore();
      }
      if (g.guard || j.inv || j.buff[2])
        ring(fg, g.x, g.y + 1.84, 2.41, "#9efbffad");
      if (g.cd > 2.95 || form || j.buff[7]) {
        orb(bg, p.x, p.y + 1.92, 4.2, tone);
        for (let i = 0; i < 16; i++)
          orb(
            fg,
            p.x + 2.53 * cos(i * 7 + g.t * 4),
            p.y + ((i * 0.27 + g.t * 2) % 4.4),
            0.21,
            tone,
          );
      }
      if (!openingX) {
        bg.fillStyle = "#1517308a";
        bg.beginPath();
        bg.ellipse(g.x, g.y, 1.54, 0.2, 0, 0, PI * 2);
        bg.fill();
      }
    }
    if (j.impact && !result) {
      const f = j.impact / 0.27;
      orb(fg, j.ix, j.iy, 2.2 * f, "#ffd336");
      for (let i = 0; i < 14; i++) {
        fg.lineWidth = 0.09 * f;
        fg.strokeStyle = i % 2 ? "#fff9c6" : tone;
        fg.beginPath();
        const a = i * 2.4;
        for (const r of [0.3, 1, 2.8 - f])
          fg.lineTo(j.ix + cos(a) * r, j.iy + sin(a) * r);
        fg.stroke();
      }
    }
    if (j.mode === "battle" && j.attack < 0.79) {
      const warn = j.attack > 0,
        c = warn ? tone : "#ff4861";
      const danger = (x: number, w: number, y = 0, height = 8) => {
        fg.fillStyle = c + (warn ? "33" : "74");
        fg.fillRect(x - w, y, w * 2, height);
        fg.fillStyle = c;
        fg.fillRect(x - w, y, w * 2, 0.16);
        if (!warn)
          for (let n = 0; n < 10; n++)
            orb(fg, x + sin(n * 9) * w, y + (n % 5) * 0.2, 0.78, c);
      };
      for (const [x, w, y, height] of j.zones) danger(x, w, y, height);
    }
    if (j.mode === "battle") {
      if (j.barrier) {
        ring(fg, j.bx, 4.45, 4.83, tone, 0.09);
        orb(fg, j.bx, 3.62, 1.32, tone);
      } else orb(fg, j.bx, 3.62, 0.92 + 0.1 * sin(t * 7), "#ffa02e");
    }
    for (; this.pool.length > this.used;) this.pool.pop()?.destroy();
    bg.restore();
    fg.restore();
    light(1.14 + (j.buff[7] ? 0.7 : 0));
    flashLight(g.hero, still ? 0 : j.impact * 2);
  }
}
