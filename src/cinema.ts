import shots from "./shots.json";
import type { Entity } from "playcanvas";
import { cam, load, light, flashLight } from "./render";
import { effects, back, front } from "./fx";
import { Sim, clamp, smooth } from "./sim";
import { styles, type Fighter } from "./duel";
import { cue } from "./audio";
type Actor = {
  model: Entity;
  animate: (g: Sim, inspect: boolean, angle: number) => void;
};
const { PI, cos, sin } = Math;
const paths = ["nova", "rage", "heaven", "zero", "sun"];
const relics: Entity[] = [];
const loading = new Map<number, Promise<void>>();
export const ready = (id: number) => !!relics[id];
export function prepare(id: number) {
  if (!loading.has(id))
    loading.set(
      id,
      load(paths[id])
        .then((m) => {
          m.enabled = false;
          relics[id] = m;
        })
        .catch((e) => {
          loading.delete(id);
          throw e;
        }),
    );
  return loading.get(id)!;
}
const skip = document.querySelector<HTMLButtonElement>("#skipMovie")!;
const sky = document.getElementById("sky")!;
const title = document.querySelector("#skipMovie strong")!;
const hero = new Sim(),
  foe = new Sim();
const glow = ["#28cfff", "#ff245f", "#ffc04f", "#5beaff", "#ff5b13"];
const black = ["#031337", "#360724", "#251344", "#061d4d", "#390b26"];
let elapsed = 0,
  impact = false,
  burst = false;
export let running = false;
export function openMovie(f: Fighter) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  running = true;
  elapsed = 0;
  impact = false;
  burst = false;
  hero.hero = f.hero;
  hero.dir = hero.face = f.dir;
  hero.preview = "ultimate";
  foe.hero = f.rival.hero;
  foe.dir = foe.face = -f.dir;
  skip.hidden = false;
  skip.style.setProperty("--accent", styles[f.hero].color);
  title.textContent = styles[f.hero].title.toLocaleUpperCase("en");
  cue(f.hero, 0);
}
export function closeMovie() {
  if (!running) return;
  running = false;
  skip.hidden = true;
  relics[hero.hero].enabled = false;
  sky.style.filter = "";
  sky.style.transform = "";
  flashLight(0, 0);
}
skip.onclick = closeMovie;
export function advanceMovie(dt: number) {
  elapsed += Math.min(0.1, dt);
  if (elapsed >= 3.2) {
    closeMovie();
    return;
  }
  if (elapsed >= 1.25 && !burst) {
    burst = true;
    cue(hero.hero, 1);
  }
  if (elapsed >= 1.91 && !impact) {
    impact = true;
    cue(hero.hero, 2);
  }
}
function glowAt(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  tint: string,
  opacity: number,
) {
  const grad = c.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, "white");
  grad.addColorStop(0.13, tint);
  grad.addColorStop(1, tint + "00");
  c.globalAlpha = opacity;
  c.fillStyle = grad;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.globalAlpha = 1;
}
function ribbon(
  c: CanvasRenderingContext2D,
  pts: number[][],
  width: number,
  tint: string,
) {
  c.beginPath();
  for (const [x, y] of pts) c.lineTo(x, y);
  c.lineJoin = "round";
  c.lineCap = "round";
  for (const [i, col] of [tint + "38", tint, "#fffce8"].entries()) {
    c.strokeStyle = col;
    c.lineWidth = width * [5, 1, 0.34][i];
    c.stroke();
  }
}
export function movie(a: Actor, b: Actor, quality: number) {
  const t = elapsed / 3.2,
    id = hero.hero,
    s = hero.dir,
    tint = glow[id],
    m = relics[id];
  const frame = t * 192,
    first = Math.floor(frame),
    last = Math.min(first + 1, 192);
  const path = shots[id];
  const sample = (axis: number) =>
    path[first][axis] +
    (path[last][axis] - path[first][axis]) * (frame - first);
  const open = smooth(t / 0.12),
    wide = smooth((t - 0.21) / 0.2),
    gather = smooth((t - 0.13) / 0.32),
    fire = smooth((t - 0.46) / 0.15),
    hit = smooth((t - 0.596) / 0.056),
    fade = 1 - smooth((t - 0.84) / 0.16);
  const shock = hit * (1 - smooth((t - 0.65) / 0.29));
  const aspect = innerWidth / innerHeight;
  const sweep = smooth((t - 0.29) / 0.259),
    orbit = sweep * 4 * PI,
    orbitMix = sin(sweep * PI);
  const land = smooth((t - 0.515) / 0.105),
    out = smooth((t - 0.706) / 0.225);
  const rush = id === 0 ? orbitMix : 0;
  const x =
    s *
      (-3.06 +
        0.34 * (1 - gather) +
        [1.32, 3.57, 0.16, 0.34, 0.51][id] * fire +
        out * [1, -1.3, 0.48, 0.62, 0.42][id]) *
      (1 - rush) +
    s * (2.63 - 3.32 * cos(orbit)) * rush;
  const y =
    [1.14, 2.11, 2.31, 0.41, 0.44][id] * gather -
    [0.61, 2.07, 0.95, 0.37, 0.4][id] * (id === 1 ? land : fire) +
    0.17 * sin(PI * 3 * t) +
    rush * 0.87 * sin(orbit);
  const lift = id === 1 ? smooth((t - 0.29) / 0.19) * (1 - land) : 0;
  const tx =
      s * (2.63 + (1 - wide) * 8 + hit * 0.38 + 2.72 * out - 1.18 * lift),
    ty =
      lift * 2.68 +
      hit * [1.2, 0.06, 1.62, 0.04, 0.21][id] +
      sin(t * 42) * shock * 0.08 +
      out * (id === 3 ? 1.2 : 0.54);
  const cx =
      x * (1 - wide) +
      s * hit * 0.67 +
      s * [0.2, 0.66, 0, 0.81, 0.16][id] * shock,
    cy =
      2.29 +
      wide * 0.8 +
      sin(t * 91) * shock * 0.083 +
      (id === 4 ? 0.35 * wide * (1 - fire) : 0);
  const h = Math.max(
    2.57 +
      wide * 2.04 -
      [0.47, 0.94, 0.41, 0.72, 0.46][id] * shock +
      0.5 * rush +
      0.29 * lift,
    (3.6 + wide * 4.8) / aspect,
  );
  const tilt =
    s *
    ([8, -7, 4, -5, 7][id] * sin(PI * wide) + [3, -4, 1, 2, -3][id] * shock);
  const curtain = smooth((t - 0.816) / 0.184);
  const cut = [0.88, 0.74, 1, 0.85, 0.7][id] * curtain;
  cam.camera!.orthoHeight = h - 0.83 * cut + (sample(2) - 8) * 0.105;
  const yaw =
      s * ([17, -14, 21, -17, 16][id] * (1 - wide) - cut * 25) * (1 - shock),
    pitch = [-5, 6, -8, 4, -6][id] * (1 - wide),
    ox = cx + (x - cx) * cut * 0.56 + s * sample(0) * 0.52,
    oy = cy - 0.57 * cut + sample(1) * 0.53;
  cam.setEulerAngles(pitch, yaw, tilt);
  cam.setPosition(ox, oy, 0);
  cam.translateLocal(0, 0, 30);
  const charge = gather * (1 - 0.73 * hit);
  light(1.4 + charge * 2);
  flashLight(id, charge * 0.77 + shock * 1.17);
  hero.phase = t;
  hero.t = elapsed;
  hero.ground = y < 0.31;
  hero.windup = gather * (1 - fire) * 0.65;
  hero.capeAngle = 10 + 26 * fire + 8 * sin(t * 32);
  hero.hemAngle = 12 * sin(t * 26) + 27 * fire;
  hero.hair = 4 * sin(t * 40) * charge;
  foe.t = elapsed;
  foe.hurt = Math.max(lift * 0.21, hit * 0.35);
  foe.preview = hit ? "impact" : lift ? "caught" : "";
  foe.phase = hit ? smooth((t - 0.59) / 0.36) : lift;
  hero.preview = t > 0.809 ? "salute" : "ultimate";
  hero.phase = t > 0.809 ? (t - 0.809) / 0.21 : t;
  foe.ground = ty < 0.05;
  foe.ice = id === 3 ? hit : 0;
  a.animate(hero, true, s * (8 + 29 * wide + 9 * sin(9 * t)));
  b.animate(foe, true, -s * 31);
  a.model.setPosition(x, y, -3.8 * sin(orbit) * rush);
  b.model.setPosition(tx, ty, 0);
  if (hit) b.model.setEulerAngles(0, -s * 31, -s * hit * (id === 3 ? 11 : 32));
  effects(hero, 0, 0, h, quality, true);
  sky.style.filter = "brightness(.82) saturate(1.15)";
  sky.style.transform = "scale(" + (1.18 - wide * 0.14) + ")";
  const u = front.canvas.height / (2 * cam.camera!.orthoHeight),
    w = h * aspect,
    originX = front.canvas.width / 2 - ox * u,
    originY = front.canvas.height / 2 + oy * u;
  for (const c of [front, back]) {
    c.save();
    c.setTransform(u, 0, 0, -u, originX, originY);
    c.translate(ox, oy);
    const a = (pitch * PI) / 180,
      b = (yaw * PI) / 180;
    c.transform(cos(b), sin(a) * sin(b), 0, cos(a), 0, 0);
    c.rotate((-tilt * PI) / 180);
    c.translate(-ox, -oy);
    c.globalCompositeOperation = "source-over";
  }
  back.fillStyle = black[id] + "51";
  back.fillRect(cx - 2 * w, cy - 2 * h, 4 * w, 4 * h);
  back.globalCompositeOperation = "lighter";
  front.globalCompositeOperation = "lighter";
  glowAt(back, x, y + 2, 5.2, tint, 0.47 + 0.41 * gather);
  if (wide > 0.01) {
    for (let j = 0; j < 4; j++) {
      const r = 2 + j * 1.36 + fire * 1.4;
      back.globalAlpha = 0.38 * wide * fade;
      ribbon(
        back,
        Array.from({ length: 97 }, (_, k) => [
          r * cos((k * PI) / 48),
          0.26 * r * sin((k * PI) / 48),
        ]),
        0.027,
        tint,
      );
    }
    back.globalAlpha = 1;
  }
  const ex = s * 2.63,
    ey = 1.68;
  if (id === 0 && rush > 0.003) {
    for (let j = 0; j < 3; j++)
      ribbon(
        back,
        Array.from({ length: 45 }, (_, k) => {
          const a = orbit - (k / 44) * 4.5;
          return [
            s * (2.63 - 3.32 * cos(a)),
            2.34 + sin(a) * 1.24 + j * 0.19 - 0.014 * k,
          ];
        }),
        0.071 * rush,
        tint,
      );
  }
  if (id === 1 && lift > 0.02) {
    for (let j = 0; j < 5; j++)
      ribbon(
        back,
        Array.from({ length: 39 }, (_, k) => {
          const a = (k * PI) / 19;
          return [tx + 1.54 * cos(a), ty - 0.2 + 0.44 * sin(a) + j * 0.42];
        }),
        0.049 * lift,
        tint,
      );
  }
  if (id === 2 && wide > 0) {
    for (let j = 0; j < 24; j++) {
      const p = (t * 1.31 + j * 0.73) % 1;
      back.save();
      back.globalAlpha = (1 - p) * wide;
      back.translate(x + sin(j * 3.4) * 5 * p, y + 2 + cos(j * 3.4) * 4 * p);
      back.rotate(j * 2 + t * 9);
      back.fillStyle = "#fff6bc";
      back.beginPath();
      back.ellipse(0, 0, 0.26, 0.046, 0, 0, PI * 2);
      back.fill();
      back.restore();
    }
  }
  if (id === 3 && gather > 0.01) {
    const crack = smooth((t - 0.64) / 0.22);
    for (let j = 0; j < 16; j++) {
      const a = (j * PI) / 8 + crack * sin(j * 3.7) * 0.42;
      front.save();
      front.translate(
        ex + cos(a) * (1.72 + crack * (4 + (j % 5))),
        ey + sin(a) * (1.94 + crack * (3 + (j % 4))),
      );
      front.rotate(a + crack * j);
      front.globalAlpha = gather * (1 - crack) * 0.47;
      front.fillStyle = j % 2 ? "#55baff88" : "#d0ffffbb";
      front.strokeStyle = "#dfffff";
      front.lineWidth = 0.025;
      front.beginPath();
      front.moveTo(-0.74, 0);
      front.lineTo(0.19, -0.43);
      front.lineTo(0.44, 0.41);
      front.closePath();
      front.fill();
      front.stroke();
      front.restore();
    }
  }
  let mx = x,
    my = y + 2.29,
    mz = -2,
    scale = 0;
  const pulse = 1 + 0.034 * sin(t * 54);
  m.enabled = true;
  m.setEulerAngles(0, 0, 0);
  if (id === 0) {
    // Electric filaments form the heart behind Volt, then collapse into the strike.
    const corona = (0.68 + 0.32 * gather) * (1 - 0.84 * fire);
    back.globalAlpha = fade * (1 - fire);
    for (let layer = 0; layer < (quality >= 2 ? 1 : 3); layer++) {
      const points: number[][] = [];
      const steps = quality >= 2 ? 56 : 108;
      for (let j = 0; j <= steps; j++) {
        const a = (j * PI * 2) / steps;
        const offset =
          0.082 * sin(a * 27 + t * 39 + layer * 12) +
          0.039 * cos(a * 51 - t * 31);
        const radius = corona * (1 + offset + layer * 0.046);
        points.push([
          x + radius * 2.71 * sin(a) ** 3,
          y +
            2.57 +
            radius *
              (1.96 * cos(a) -
                0.78 * cos(a * 2) -
                0.31 * cos(3 * a) -
                0.15 * cos(4 * a)),
        ]);
      }
      ribbon(back, points, 0.055 + layer * 0.012, tint);
    }
    back.globalAlpha = 1;
    scale =
      (1.55 + gather * 1.14) * pulse * (1 + 0.36 * fire) * (1 - rush * 0.76);
    mx = x + (ex - x) * fire;
    my += 0.58 * fire;
    mz = -4.5;
    my += 0.18;
    m.setEulerAngles(0, s * 14 * sin(t * 12), s * 7 * cos(t * 9));
    for (let j = 0; j < 7; j++) {
      const xx = x + (j - 3) * 2.61;
      const path = Array.from({ length: 21 }, (_, k) => [
        xx +
          ((ex - xx) * k) / 20 +
          0.22 * sin(j * 24 + k * 11 + Math.floor(t * 41)),
        10 - k * 0.415,
      ]);
      if (fire > 0.05) ribbon(back, path, 0.087 * fire * fade, tint);
    }
    if (fire > 0)
      for (let j = -1; j <= 1; j++)
        ribbon(
          front,
          Array.from({ length: 28 }, (_, k) => {
            const p = k / 27;
            return [
              x + s * 1.29 + (ex - x - s * 1.29) * p * fire,
              y +
                1.45 +
                (ey - y - 1.45) * p +
                sin(p * PI) * j * 0.53 +
                0.13 * sin(k * 3.71 + t * 163),
            ];
          }),
          0.07 * fade,
          tint,
        );
  } else if (id === 1) {
    my = y + 0.35;
    scale = 1.33 + gather * 1.17 + hit * 3.71;
    mz = -4;
    m.setEulerAngles(10, 360 * t, 0);
    for (let j = 0; j < 5; j++) {
      const r = 1.69 + ((t * 3 + j / 5) % 1) * (1.15 + fire * 6);
      ribbon(
        back,
        Array.from({ length: 73 }, (_, k) => [
          x + r * cos((k * PI) / 36),
          my + 0.36 * r * sin((k * PI) / 36) + (j - 2) * 0.49,
        ]),
        0.073 * fade,
        tint,
      );
    }
    if (hit)
      for (let j = 0; j < 25; j++) {
        const xx = x + sin(j * 2.4) * 7 * hit;
        ribbon(
          front,
          [
            [xx, 0.03],
            [xx + 0.31, 0.52],
            [xx + 0.57, 0.78 + 1.46 * sin(j * 9) ** 2 * shock],
          ],
          0.042 * shock,
          tint,
        );
      }
  } else if (id === 2) {
    mx = x + (ex - x) * wide;
    my = 4.02 + 1.94 * gather;
    scale = 1.55 + 2.14 * gather;
    m.setEulerAngles(21, t * 220, 0);
    for (let j = -2; j <= 2; j++) {
      const xx = ex + j * 1.48,
        down = clamp(fire * 1.55 - 0.22 * Math.abs(j));
      if (down > 0) {
        ribbon(
          back,
          [
            [xx, my],
            [xx, my - (my + 0.33) * down],
          ],
          (0.41 - 0.075 * Math.abs(j)) * fade,
          tint,
        );
        if (down === 1) glowAt(front, xx, 0.2, 1.68, tint, shock);
      }
    }
  } else if (id === 3) {
    mx = x * (1 - wide) + ex * wide;
    my = 0.04;
    mz = -3.22;
    scale = (1.53 + 1.19 * fire) * (1 - smooth((t - 0.67) / 0.105));
    m.setEulerAngles(0, 13 * sin(PI * t), 0);
    for (let j = 0; j < 27; j++) {
      const xx = -9 + j * 0.71,
        hg = (1.07 + 2.08 * cos(j * 31) ** 2) * fire * fade;
      if (hg > 0.01)
        ribbon(
          back,
          [
            [xx - 0.33, 0],
            [xx + 0.22, hg],
            [xx + 0.31, 0.1],
          ],
          0.09,
          tint,
        );
    }
    for (let j = 0; j < 6; j++) {
      const angle = (j * PI) / 3 + t;
      if (hit)
        ribbon(
          front,
          [
            [ex, ey],
            [ex + 1.4 * cos(angle), ey + 1.4 * sin(angle)],
            [ex + 2.73 * cos(angle + 0.1), ey + 2.73 * sin(angle + 0.1)],
          ],
          0.031 * shock,
          tint,
        );
    }
  } else {
    scale = (1.38 + gather * 0.94 + hit * 1.09) * pulse;
    mx = x + (ex - x) * fire;
    mz = -2.79;
    my = y + 1.93 + gather * 3.31 - fire * 3.46;
    glowAt(back, mx, my, scale * 1.7, tint, 0.94 * fade);
    m.setEulerAngles(180 * t, 640 * t, 130 * t);
    for (let j = 0; j < 16; j++) {
      const a = j * 2.4 + 17 * t,
        r = scale * 1.07;
      ribbon(
        back,
        [
          [mx + r * cos(a), my + r * sin(a)],
          [mx + r * 1.57 * cos(a - 0.37), my + r * 1.57 * sin(a - 0.37)],
          [mx + r * 1.72 * cos(a - 0.66), my + r * 1.72 * sin(a - 0.66)],
        ],
        0.12 * fade,
        tint,
      );
    }
    if (fire)
      ribbon(
        back,
        [
          [ex, 9],
          [mx, my],
        ],
        1.1 * fire * fade,
        tint,
      );
  }
  scale *= open * fade;
  m.setPosition(mx, my, mz);
  m.setLocalScale(
    Math.max(0.001, scale),
    Math.max(0.001, scale * (id === 3 ? 1.48 : 1)),
    Math.max(0.001, scale),
  );
  for (let j = 0; j < (quality ? 45 : 91); j++) {
    const p = (j * 0.73205 + t * (id === 3 ? 0.43 : 1.19)) % 1;
    const a = j * 2.4 + t,
      r = 0.8 + p * 11;
    const xx = (hit ? ex : x) + cos(a) * r,
      yy = (hit ? ey : y + 2) + sin(a) * r;
    back.fillStyle = j % 3 ? tint : "#ffffff";
    back.globalAlpha = (1 - p) * 0.92;
    back.save();
    back.translate(xx, yy);
    back.rotate(a);
    back.fillRect(0, 0, 0.063 + p * 0.14, 0.023 + (j % 4) * 0.012);
    back.restore();
  }
  back.globalAlpha = 1;
  if (shock) {
    glowAt(front, ex, ey, 2.39, tint, shock * (id === 3 ? 0.43 : 0.77));
    for (let j = 0; j < 32; j++) {
      const a = j * 2.4,
        r = 1.53 + (1 - shock) * 5.6;
      ribbon(
        front,
        [
          [ex + cos(a) * r, ey + sin(a) * r],
          [ex + cos(a) * r * 1.96, ey + sin(a) * r * 1.96],
        ],
        0.032 * shock,
        tint,
      );
    }
  }
  if (id === 4 && hit) {
    for (let j = 0; j < 31; j++) {
      const a = j * 2.41,
        r = (1.2 + out * (5 + (j % 6))) * hit;
      glowAt(
        back,
        ex + cos(a) * r,
        ey + sin(a) * r,
        0.28 + (j % 4) * 0.14,
        j % 2 ? "#ffb427" : "#ff4311",
        0.85 * fade,
      );
    }
  }
  back.restore();
  front.restore();
}
