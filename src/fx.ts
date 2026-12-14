import { drawWeather } from "./realms";
import { courtAir } from "./sunCourt";
import { clip, sample, tip } from "./motion";
import { Duel, styles } from "./duel";
import { Sim, clamp, smooth } from "./sim";
const { sin, cos, PI } = Math;
const behind = document.createElement("canvas");
document.querySelector("#game")!.before(behind);
const back = behind.getContext("2d")!;
const fx = document.querySelector<HTMLCanvasElement>("#fx")!,
  front = fx.getContext("2d")!;
let c = front;
const sky = document.getElementById("sky")!;
const sprites = ["0,200,255", "255,30,67", "255,183,28", "255,95,18"].map(
  (rgb) => {
    const el = document.createElement("canvas");
    el.width = el.height = 128;
    const context = el.getContext("2d")!,
      grad = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [v, a] of [
      [0, 1],
      [0.12, 0.88],
      [0.36, 0.4],
      [1, 0],
    ])
      grad.addColorStop(v, "rgba(" + rgb + "," + a + ")");
    context.fillStyle = grad;
    context.fillRect(0, 0, 128, 128);
    return el;
  },
);
function flare(x: number, y: number, r: number, color = 0, a = 1) {
  c.globalAlpha = a;
  c.drawImage(sprites[color], x - r, y - r, 2 * r, 2 * r);
  c.globalAlpha = 1;
}
function arc(
  fn: (t: number) => number[],
  n: number,
  width: number,
  seed: number,
  noise = 0.055,
) {
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const [x, y] = fn(i / n);
    c.lineTo(x + noise * sin(i * 81 + seed), y + noise * cos(i * 13.92 + seed));
  }
  for (const [i, col] of [
    "#1477ff44",
    "#09dfff8f",
    "#88ffff",
    "#fff",
  ].entries()) {
    c.strokeStyle = col;
    c.lineWidth = width * [9, 4, 1.9, 1][i];
    c.stroke();
  }
}
export function effects(
  g: Sim,
  cx: number,
  cy: number,
  half: number,
  low: number,
  inspect: boolean,
  duel?: Duel,
  world = 0,
  zones = false,
) {
  const w = innerWidth,
    h = innerHeight,
    r =
      document.documentElement.dataset.graphics === "3"
        ? Math.min(
            2,
            Math.max(1.25, devicePixelRatio),
            Math.sqrt(8294400 / (w * h)),
          )
        : Math.min(devicePixelRatio, low ? 1 : 1.5);
  if (fx.width !== Math.floor(w * r) || fx.height !== Math.floor(h * r)) {
    fx.width = w * r;
    fx.height = h * r;
    behind.width = fx.width;
    behind.height = fx.height;
  }
  back.resetTransform();
  back.clearRect(0, 0, fx.width, fx.height);
  c.resetTransform();
  c.clearRect(0, 0, fx.width, fx.height);
  if (inspect) return;
  const u = (h * r) / (2 * half),
    { t, x, y, dir: s, storm: q, zoom: z, flash: a } = g,
    seed = Math.floor(t * 26);
  if (world && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    if (duel?.stage && duel.stage.width > 1 && low < 2)
      drawWeather(back, duel.stage, low);
    back.save();
    back.scale(r, r);
    back.fillStyle = ["", "#b6e4ff88", "#ffbf40", "#fff", "#7afcff"][world];
    if (world === 1) back.transform(1, 0, -0.22, 1, 0, 0);
    for (let i = 1; i < (low ? 54 : 124); i++) {
      const speed =
        [0, 1.3, -0.26, 0.142, 0.64][world] * (0.65 + 0.34 * cos(i));
      const py = ((((t * speed + ((i * 0.618) % 1)) % 1) + 1) % 1) * h;
      const wind =
        world === 3 && duel?.stage
          ? duel.stage.drift * duel.stage.intensity
          : 0;
      const px =
        ((i * 0.75488) % 1) * w * 1.24 +
        sin(i + t) * 14 +
        (py - h * 0.5) * wind * 0.58;
      back.globalAlpha = 0.54 + 0.34 * sin(i + 3 * t);
      back.fillRect(
        px,
        py,
        world === 1 ? 1 : 2.3,
        world === 1 ? 17 : world === 2 ? 4 : 2.3,
      );
    }
    back.restore();
  }
  if (low < 2)
    sky.style.transform =
      "translate(" +
      -cx * 0.65 +
      "px," +
      cy * 0.62 +
      "px) scale(" +
      (1 + 0.14 * z) +
      ")";
  sky.style.filter = z > 0.08 ? "brightness(.68) saturate(1.2)" : "";
  c.setTransform(u, 0, 0, -u, (w * r) / 2 - cx * u, (h * r) / 2 + cy * u);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.globalCompositeOperation = "source-over";
  const stage = duel?.stage;
  if (
    stage?.id === 0 &&
    stage.width > 1 &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    courtAir(back, c, stage.time, cx, cy, u, low, stage.sunlight);
  if (stage?.live) {
    const { zone, warning, strike, lava, time, wind } = stage;
    c.save();
    if (world === 0) {
      for (let i = 0; i < 14; i++) {
        const v = (time * 0.48 + i * 0.618) % 1;
        c.globalAlpha = wind * 0.65 * sin(v * PI);
        c.strokeStyle = i % 2 ? "#ffe699" : "#fffdea";
        c.lineWidth = 0.029;
        c.beginPath();
        for (let j = 0; j <= 10; j++)
          c.lineTo(
            zone + sin(v * 7 + i + j * 0.044) * (1.46 - v * 0.3),
            v * 5 + j * 0.056,
          );
        c.stroke();
      }
    }
    if (world === 2 || world === 4) {
      const fire = world === 2,
        hue = fire ? "255,92,12" : "53,218,255";
      if (fire && lava > -3.8) {
        const heat = c.createLinearGradient(0, lava, 0, lava - 2.25);
        heat.addColorStop(0, "#ffed72e6");
        heat.addColorStop(0.16, "#ff601fdc");
        heat.addColorStop(1, "#930e2aef");
        c.beginPath();
        const span = Math.ceil(Math.max(22, stage.width * 11));
        c.moveTo(-span, -12);
        for (let j = -5 * span; j <= 5 * span; j++)
          c.lineTo(
            j * 0.2,
            lava +
              0.055 * sin(j * 0.84 + time * 7) +
              0.043 * cos(j * 0.24 - time * 4),
          );
        c.lineTo(span, -12);
        c.fillStyle = heat;
        c.fill();
        for (let i = 0; i < 44; i++)
          flare(
            10 * stage.width * sin(i * 7),
            lava + 0.16 * cos(i + time * 3),
            0.35 + (i % 6) * 0.13,
            2,
            0.34,
          );
      }
      if (warning || strike) {
        const strength = warning || 1;
        const grad = c.createLinearGradient(0, 0, 0, fire ? 3 : stage.ceiling);
        grad.addColorStop(0, "rgba(" + hue + ",.44)");
        grad.addColorStop(1, "rgba(" + hue + ",0)");
        c.fillStyle = grad;
        c.globalAlpha = strength;
        c.fillRect(zone - 1.33, 0, 2.66, stage.ceiling);
        c.strokeStyle = fire ? "#ffde66" : "#b8faff";
        c.lineWidth = 0.057;
        c.beginPath();
        c.ellipse(zone, 0.055, 1.33, 0.18, 0, 0, 2 * PI);
        c.stroke();
        if (!strike) {
          c.fillStyle = "#211735";
          c.beginPath();
          c.arc(zone, 1.2, 0.4, 0, 2 * PI);
          c.fill();
          c.stroke();
          c.lineWidth = 0.105;
          c.beginPath();
          c.moveTo(zone, 1.4);
          c.lineTo(zone, 1.17);
          c.moveTo(zone, 1.02);
          c.lineTo(zone, 1.01);
          c.stroke();
        } else if (fire) {
          for (let j = 0; j < 32; j++) {
            const v = (time * 2 + j * 0.61) % 1;
            flare(
              zone + sin(j * 41 + time * 6) * (1.1 - v * 0.52),
              v * 3,
              1.27 - v * 0.77,
              j % 4 ? 2 : 1,
              1 - v * 0.69,
            );
          }
        } else {
          arc(
            (v) => [zone + 0.48 * sin(v * 22 + seed) * v, stage.ceiling * v],
            41,
            0.076,
            seed,
            0.21,
          );
          flare(zone, 0, 2.18);
        }
      }
    }
    for (const l of stage.lifts)
      if (l.stress) {
        if (!stage.id) {
          c.globalAlpha = l.stress * (0.77 + 0.18 * sin(time * 7));
          c.strokeStyle = "#ff773f";
          c.lineWidth = 0.19;
          c.beginPath();
          c.moveTo(l.x - l.w, l.y);
          c.lineTo(l.x + l.w, l.y);
          c.stroke();
        }
        c.globalAlpha = l.stress;
        c.lineWidth = 0.054;
        c.strokeStyle = "#ffdb94";
        for (let i = -2; i <= 2; i++) {
          const x = l.x + i * 0.81;
          c.beginPath();
          c.moveTo(x, l.y);
          c.lineTo(x + 0.17, l.y - 0.18);
          c.lineTo(x - 0.04, l.y - 0.27);
          c.lineTo(x + 0.11, l.y - 0.51 * l.stress);
          c.stroke();
        }
      }
    c.restore();
  }
  if (duel?.slow && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    back.save();
    back.setTransform(c.getTransform());
    const force = smooth(duel.slow / 0.46);
    back.globalAlpha = force * 0.8;
    back.fillStyle = "#130a2a";
    back.fillRect(cx - (half * w) / h, cy - half, (half * 2 * w) / h, half * 2);
    back.translate(g.ix, g.iy);
    for (let j = 0; j < 50; j++) {
      const a = j * 2.4,
        reach = 3 + (j % 6) * 0.48;
      back.fillStyle = j % 5 ? styles[g.hero].color : "#fff2bb";
      back.globalAlpha = force * (0.37 + (j % 4) * 0.16);
      back.beginPath();
      back.moveTo(cos(a) * reach, sin(a) * reach);
      back.lineTo(cos(a - 0.035) * 34, sin(a - 0.035) * 34);
      back.lineTo(cos(a + 0.016) * 34, sin(a + 0.016) * 34);
      back.fill();
    }
    back.restore();
  }
  if (duel?.player.lives !== 0 && z < 0.3 && (duel?.player.y ?? y) < 1.7) {
    c.save();
    if (duel) c.translate(duel.player.x - x, duel.player.y - y);
    c.fillStyle = "#38fcff";
    c.lineWidth = 0.058;
    c.strokeStyle = "#19214e";
    c.beginPath();
    c.moveTo(x - 0.23, y + 4.97);
    c.lineTo(x + 0.23, y + 4.97);
    c.lineTo(x, y + 4.59);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
  }
  c.globalCompositeOperation = "lighter";
  const pulse = sin(t * 4);
  flare(
    x + 0.37 * s,
    y + 0.98 + 0.59 * z,
    0.59 + 0.23 * z,
    1,
    0.16 + 0.09 * pulse,
  );
  if (duel) {
    dueling(duel);
    if (zones) {
      c.save();
      c.globalCompositeOperation = "source-over";
      c.lineWidth = 0.045;
      for (const f of [duel.player, duel.cpu]) {
        const circle = (x: number, y: number, r: number, tint: string) => {
          c.strokeStyle = tint;
          c.fillStyle = tint + "36";
          c.beginPath();
          c.arc(x, y, r, 0, 2 * PI);
          c.fill();
          c.stroke();
        };
        for (const [dx, dy, r] of duel.volumes(f))
          circle(f.x + dx, f.y + dy, r, f.safe ? "#dde2ff" : "#55ffd9");
        const hit = f.punch >= 0 ? tip(f) : null;
        if (hit) circle(hit[0], hit[1], duel.radius(f), "#ff3055");
      }
      c.restore();
    }
  } else flare(g.tx, g.ty - 1.07, 0.54, 1, 0.55);
  if (stage) {
    for (const l of stage.lifts)
      if (!l.hidden)
        flare(l.x, l.y - 0.49, 0.48, world === 2 || world === 1 ? 2 : 0, 0.5);
  } else
    for (const [X, Y] of [
      [-0.54, -1.35],
      [-0.54, -2.96],
      [-5.98, 2.39],
      [7.03, 2.39],
    ])
      if (!world || Y > -2) flare(X, Y, 0.52, world === 2 ? 2 : 0, 0.6);
  if (!g.hero && z < 0.3 && sin(t * 6) > 0.09) {
    arc(
      (v) => [
        x - 0.55 * s + v * s * 1.07,
        y + 3.77 + sin(v * PI) * 0.39 + 0.09 * sin(v * 11),
      ],
      15,
      0.022,
      seed,
      0.073,
    );
    flare(x, y + 3.89, 0.59, 0, 0.72);
  }
  if (!duel && g.punch > 0.035 && g.punch < 0.21) {
    const p = clamp((g.punch - 0.035) / 0.037);
    arc(
      (v) => [x + s * (-0.1 + 2.99 * v * p), y + 0.38 + 1.39 * v * v * p],
      26,
      0.058 * sin((PI * (g.punch - 0.035)) / 0.18),
      seed,
      0.022,
    );
  }
  if (g.hero && q > 0.07 && q < 1.23) superArt(g);
  else if (q > 0.07 && q < 1.2) {
    const amount = smooth((q - 0.07) / 0.45),
      fade = 1 - smooth((q - 0.83) / 0.37);
    c = back;
    c.setTransform(front.getTransform());
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    c.lineJoin = "round";
    c.globalAlpha = fade;
    for (let j = 0; j < 3 - low; j++) {
      arc(
        (v) => {
          const b = (1 - v * amount) * PI * 2;
          return [
            x + s * (0.92 + 2.69 * sin(b) ** 3),
            y +
              2.84 +
              0.155 *
                (13 * cos(b) - 5 * cos(b * 2) - 2 * cos(b * 3) - cos(b * 4)),
          ];
        },
        120,
        0.025 / (1 + j),
        seed + j * 21,
        0.05 + j * 0.055,
      );
    }
    c.globalAlpha = 1;
    c = front;
    if (q > 0.37 && q < 0.98) {
      c.globalAlpha = fade;
      for (let j = 0; j < 2; j++)
        arc(
          (v) => [
            x + s * (0.92 + 2.69 * sin(-v * 0.95) ** 3),
            y +
              2.84 +
              0.155 *
                (13 * cos(v * 0.95) -
                  5 * cos(v * 1.9) -
                  2 * cos(v * 2.85) -
                  cos(v * 3.8)),
          ],
          22,
          0.016 * fade,
          seed + j,
          0.032,
        );
    }
    c.globalAlpha = fade;
    arc(
      (v) => [
        x + s * (0.92 + 2.69 * sin(v * 0.95) ** 3),
        y +
          2.84 +
          0.155 *
            (13 * cos(v * 0.95) -
              5 * cos(v * 1.9) -
              2 * cos(v * 2.85) -
              cos(v * 3.8)),
      ],
      22,
      0.018 * fade,
      seed,
      0.06,
    );
    flare(x + 0.41 * s, y + 1.48, 1.38, 1, fade * 0.24);
    // Orbiting charge filaments and branching corona.
    for (let j = 0; j < 2 - low; j++) {
      c.globalAlpha = 0.77 * fade;
      c.beginPath();
      c.strokeStyle = j ? "#fff0ec" : "#ff4682";
      c.lineWidth = j ? 0.014 : 0.032;
      c.ellipse(
        x + 0.32 * s,
        y + 1.39,
        1.9 + j * 0.06,
        0.39,
        s * (0.18 + 0.14 * sin(t * 9)),
        t * 10 + j * 0.36,
        t * 10 + 4 + j * 0.36,
      );
      c.stroke();
    }
    c = back;
    for (let j = 0; j < 10 - low * 3; j++) {
      const b = j * 0.628 + seed * 0.033;
      const X = x + s * (0.92 + 2.69 * sin(b) ** 3),
        Y =
          y +
          2.84 +
          0.155 * (13 * cos(b) - 5 * cos(b * 2) - 2 * cos(b * 3) - cos(b * 4));
      flare(X, Y, 0.83, 0, 0.6 * fade);
      c.globalAlpha = fade;
      arc(
        (v) => [X + v * 0.54 * sin(b), Y + v * 0.6 * cos(b)],
        10,
        0.009,
        seed * j,
        0.053,
      );
    }
    c = front;
    c.globalAlpha = 1;
    if (q > 0.51) {
      const endX = g.connected ? g.ix : g.tx - s * 0.92,
        endY = g.connected ? g.iy : g.ty;
      for (let i = 0; i < 3 - low; i++)
        arc(
          (v) => {
            const f = v * smooth((q - 0.51) / 0.155);
            return [
              x + 2.55 * s + (endX - x - 2.55 * s) * f,
              y + 1.91 + (endY - y - 1.91) * f + 0.17 * sin(v * 9 + i * 2),
            ];
          },
          28,
          0.031 * fade,
          seed + i * 10,
          0.084,
        );
    }
  }
  if (z > 0.45) {
    // Subtle rays radiate from the contact point, away from the eyes.
    c.globalAlpha = 0.28 * z;
    for (let j = 0; j < 36 - low * 10; j++) {
      let b = j * 2.4,
        r = 4.2 + (((j * 0.71 - t * 5) % 1) + 1) * 1.35;
      c.strokeStyle = j % 3 ? "#80cafc" : "white";
      c.lineWidth = 0.008 + 0.014 * (j % 4);
      c.beginPath();
      c.moveTo(cx + cos(b) * r, cy + sin(b) * r * 0.68);
      c.lineTo(cx + cos(b) * r * 1.35, cy + sin(b) * r * 0.91);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  if (a >= 0) {
    const scale =
        (zones ? 0.52 : q > 0 ? 0.91 : 0.96) * Math.min(1.56, g.impact),
      life = 1 - a / 0.39;
    c.translate(g.ix, g.iy);
    if (g.hero === 1 && a < 0.21 && Math.hypot(g.waveX, g.waveY) > 0.15) {
      c.save();
      c.rotate(Math.atan2(g.waveY, g.waveX));
      const length = Math.hypot(g.waveX, g.waveY),
        u = a / 0.21;
      c.globalAlpha = (1 - u) * 0.86;
      for (const [width, tint] of [
        [0.44, "#ff205d"],
        [0.14, "#ffb5e3"],
        [0.06, "#fff"],
      ] as const) {
        c.lineWidth = width * (1 - u);
        c.strokeStyle = tint;
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(length * 0.54, -0.17, length, 0);
        c.stroke();
        c.beginPath();
        c.arc(length - 0.53, 0.0, 0.53 + u * 0.84, -1.12, 1.12);
        c.stroke();
      }
      c.restore();
    }
    c.scale(scale, scale);
    if (duel) {
      c.lineWidth = 0.055 * life;
      c.strokeStyle = styles[g.hero].color;
      c.beginPath();
      c.arc(0, 0, 0.35 + 2.38 * (1 - life), 0, PI * 2);
      c.stroke();
    }
    if (duel && g.impact > 1.28) {
      c.save();
      c.rotate(g.dir * 0.19);
      c.globalAlpha = life * 0.85;
      c.strokeStyle = styles[g.hero].color;
      c.lineWidth = 0.11 * life;
      c.beginPath();
      c.ellipse(0, 0, 0.37 + a * 3, 0.66 + a * 5, 0, 0, 2 * PI);
      c.stroke();
      c.restore();
    }
    flare(0, 0, 1.02 * life, 2, 0.79);
    for (let i = 0; i < 24 - low * 5; i++) {
      const ang = i * 2.4,
        l = 0.45 + 0.99 * (0.5 + 0.5 * sin(i * 97)),
        d = a * l * 4;
      c.save();
      c.rotate(ang);
      c.fillStyle = i % 3 ? "#ffcf52" : "white";
      c.beginPath();
      c.moveTo(d, -0.064 * life);
      c.lineTo(d + l * life * life, 0);
      c.lineTo(d, 0.054 * life);
      c.fill();
      c.restore();
    }
    flare(0, 0, 0.62 * life, 2, 0.8);
  }
  if (q > 0.36 && q < 1.19) {
    c.setTransform(r, 0, 0, r, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = smooth((q - 0.36) / 0.14) * (1 - smooth((q - 1) / 0.19));
    c.translate(w * 0.024, h * 0.94);
    c.rotate(-0.055);
    c.fillStyle = "#111c47ec";
    c.fillRect(0, -h * 0.091, h * 0.67, h * 0.11);
    c.fillStyle = "#ffda41";
    c.font = "italic 900 " + h * 0.078 + "px Montserrat";
    c.fillText("ϟ", h * 0.02, 0);
    c.fillStyle = "white";
    c.font = "italic 900 " + h * 0.062 + "px Montserrat";
    c.fillText(styles[g.hero].title.toUpperCase(), h * 0.09, 0, h * 0.557);
  }
  c.globalAlpha = 1;
}
export function lobbyFX(
  time: number,
  x: number,
  h: number,
  opening: boolean,
  home: boolean,
  color: string,
) {
  const u = fx.height / (2 * h);
  const y = fx.height * (opening ? 0.91 : home ? 0.86 : 0.797);
  c = back;
  c.setTransform(u, 0, 0, -u, fx.width / 2 + u * x, y);
  c.globalCompositeOperation = "lighter";
  const seed = Math.floor(time * 19);
  flare(0, 3.34, 2.44, 0, 0.59);
  if (home) flare(2.31, 2.74, 1.78, 1, 0.77);
  if (opening) {
    for (let i = 0; i < 4; i++)
      arc(
        (t) => {
          const b = t * 2 * PI;
          return [
            -0.21 + 2.43 * sin(b) ** 3,
            2.46 +
              0.152 *
                (13 * cos(b) - 5 * cos(2 * b) - 2 * cos(3 * b) - cos(4 * b)),
          ];
        },
        140,
        0.016,
        seed + i,
        0.069,
      );
    for (let j = 0; j < 41; j++) {
      const b = j * 2.4,
        R = 2.56 + ((j * 5.728 - ((time * 3) % 1)) % 2.7);
      c.beginPath();
      c.moveTo(R * cos(b), 2.2 + R * sin(b));
      c.lineTo(R * 2 * cos(b), 2.2 + R * 2 * sin(b));
      c.strokeStyle = "#a3ecff33";
      c.lineWidth = 0.006 + (j % 4) * 0.004;
      c.stroke();
    }
  }
  if (Math.sin(time * 4) > -0.64) {
    for (let j = 0; j < 2; j++)
      arc(
        (t) => [
          0.05 + 0.74 * t * j - 0.36 * t + 0.082 * sin(t * 9),
          3.71 + t * 0.69,
        ],
        15,
        0.016,
        seed + j,
        0.069,
      );
  }
  for (let i = 0; i < 54; i++) {
    const X = 5.5 * sin(i * 75 + time * 0.09),
      Y = (i * 3.27 + time * 0.47) % 5.4,
      R = 0.013 + 0.016 * Math.sin(i + time) ** 2;
    c.fillStyle = i % 2 ? color : "#fff7b9";
    c.globalAlpha = 0.42 + 0.34 * sin(time * 3 + i);
    c.fillRect(X, Y, R, R);
  }
  c.globalAlpha = 1;
  c = front;
}
function dueling(d: Duel) {
  const { player: a, cpu: b } = d;
  for (const f of d.visibleFighters) {
    c.save();
    c.translate(f.x, f.y + 1.86);
    const color = f.style.color;
    c.save();
    if (f.markTime && f.flash >= 0 && f.action.startsWith("link")) {
      c.save();
      c.translate(f.ix - f.x, f.iy - f.y - 1.86);
      const u = clamp(f.flash / 0.35);
      c.globalAlpha = (1 - u) * 0.86;
      c.scale(f.dir, 1);
      for (let j = 0; j < 9; j++) {
        c.rotate(2.4);
        c.strokeStyle = j % 3 ? color : "#fff";
        c.lineWidth = 0.025 + 0.07 * (1 - u);
        const r = 0.55 + u * (2.3 + sin(j * 3));
        c.beginPath();
        c.moveTo(r, 0);
        if (f.hero === 0) {
          c.lineTo(r + 0.23, 0.13);
          c.lineTo(r + 0.45, -0.11);
          c.lineTo(r + 0.92, 0);
        }
        if (f.hero === 1) c.arc(0, 0, r, 0, 0.57);
        if (f.hero === 2)
          c.bezierCurveTo(r + 0.72, 0.38, r + 0.78, 0.26, r + 1, 0.12);
        if (f.hero === 3) {
          c.lineTo(r + 0.48, 0.17);
          c.lineTo(r + 0.81, -0.03);
          c.closePath();
        }
        if (f.hero === 4) c.quadraticCurveTo(r + 0.64, 0.52, r + 0.92, 0);
        c.stroke();
      }
      c.restore();
    }
    if (f.scar) {
      const u = 1 - f.scar / 0.86;
      c.save();
      c.translate(-f.x, -f.y - 1.86);
      c.beginPath();
      c.rect(-9.75, -0.18, 18.42, 2);
      c.clip();
      c.translate(f.scarX, 0);
      c.globalAlpha = (1 - u) * 0.86;
      c.strokeStyle = c.fillStyle = color;
      c.lineWidth = 0.018 + 0.052 * (1 - u);
      for (const side of [1, -1]) {
        c.save();
        c.scale(side, 1);
        c.beginPath();
        c.moveTo(0, 0);
        for (let j = 1; j <= 12; j++) {
          const dx = j * (0.12 + 0.19 * u),
            height = Math.abs(sin(j * 7.4 + side)) * (1 - u);
          c.lineTo(dx, 0.06 * sin(j * 4));
          if (f.hero === 3 || f.hero === 4) {
            c.moveTo(dx, 0);
            c.lineTo(dx + 0.17, height * (f.hero === 3 ? 0.76 : 0.44));
            c.lineTo(dx + 0.13, 0);
          } else if (f.hero === 0) c.lineTo(dx + 0.11, 0.28 * height);
        }
        c.stroke();
        if (f.hero >= 3) c.fill();
        c.beginPath();
        c.ellipse(0, 0, 0.55 + u * 3, 0.13 + 0.12 * u, 0, 0, PI);
        c.stroke();
        c.restore();
      }
      c.restore();
    }
    if (f.riposte) {
      c.save();
      c.globalAlpha = clamp(f.riposte * 9);
      c.strokeStyle = "#fff6ac";
      c.lineWidth = 0.075;
      c.beginPath();
      c.arc(0, 0, 1.95, -PI / 2, -PI / 2 + (2 * PI * f.riposte) / 0.235);
      c.stroke();
      c.restore();
    }
    if (f.dust) {
      c.save();
      c.translate(f.dustX - f.x, f.dustY - f.y - 1.86);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = clamp(f.dust * 4);
      c.lineWidth = 0.047;
      c.strokeStyle = "#282044";
      for (let j = 0; j < 12; j++) {
        const a = j * 2.4,
          r = 0.5 + sin(j * 3.1) ** 2 * 1.4;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(cos(a) * r * 0.4, 0.11 * sin(a + 0.62));
        c.lineTo(cos(a) * r, 0.24 * sin(a));
        c.stroke();
        const t = 1 - f.dust / 0.44;
        c.fillStyle = j % 2 ? "#fff6cf" : "#c19873";
        c.fillRect(
          cos(a) * r * (1 + t),
          sin(t * PI) * (0.27 + r * 0.4),
          0.09,
          0.07,
        );
      }
      c.restore();
    }
    if (f.shelf) {
      c.save();
      c.translate(f.shelfX - f.x, f.shelfY - f.y - 1.86);
      c.globalAlpha = clamp(f.shelf * 4);
      for (let j = -5; j <= 5; j++) {
        const x = j * 0.32;
        c.fillStyle = j % 2 ? "#58bff5" : "#aefeff";
        c.beginPath();
        c.moveTo(x - 0.21, 0);
        c.lineTo(x + 0.21, 0);
        c.lineTo(x - 0.09, -0.24 - 0.53 * sin(j * 4 + 1) ** 2);
        c.fill();
      }
      c.lineWidth = 0.09;
      c.strokeStyle = "#ffffff";
      c.beginPath();
      c.moveTo(-1.83, 0);
      c.lineTo(1.83, 0);
      c.stroke();
      c.restore();
    }
    if (f.mine || f.burstTime) {
      c.save();
      c.translate(f.mineX - f.x, f.mineY - f.y - 1.76);
      const u = f.mine ? 0 : 1 - f.burstTime / 0.36,
        r = 0.76 + u * 1.21;
      c.globalAlpha = 1 - u;
      c.strokeStyle = f.mine > 2.62 ? "#ff6834" : "#ffeb98";
      c.lineWidth = 0.068;
      c.beginPath();
      c.ellipse(0, 0, r, 0.2 * r, 0, 0, 2 * PI);
      c.stroke();
      for (let j = 0; j < 9; j++) {
        const a = f.t * 3 + (j * 2 * PI) / 9;
        c.fillStyle = j % 2 ? "#ff633b" : "#fff3a8";
        c.fillRect(
          cos(a) * r * 0.8,
          0.17 * sin(a),
          0.074,
          0.16 + u * (1.5 + sin(j * 2)),
        );
      }
      flare(0, 0.18, r, 3, (1 - u) * (0.68 + 0.26 * sin(f.t * 22)));
      c.restore();
    }
    if (f.relay || f.orbit || f.armor || f.shard || f.breakIce) {
      c.save();
      const ice = f.shard || f.breakIce,
        k = ice || f.relay || f.armor || f.orbit;
      c.globalAlpha = clamp(k * 7);
      c.strokeStyle = ice ? "#a3fbff" : color;
      c.lineWidth = f.armor ? 0.118 : 0.057;
      if (f.shard) c.translate(f.wallX - f.x, f.wallY - f.y);
      for (let j = 0; j < (ice ? 13 : 4); j++) {
        c.save();
        if (!ice) c.scale(1, f.armor ? 1 : 0.48);
        c.rotate(f.t * 6 + j * (ice ? 0.483 : PI / 2));
        if (ice) {
          c.translate(1.15 + (0.39 - ice) * 3, 0);
          c.beginPath();
          c.moveTo(-0.24, 0);
          c.lineTo(0.21, 0.07);
          c.lineTo(0.33, -0.08);
          c.closePath();
          c.fillStyle = j % 2 ? "#75daff" : "white";
          c.fill();
        } else {
          c.beginPath();
          c.arc(0, 0, 1.77, 0, 1.15);
          c.stroke();
          c.fillStyle = "#fff";
          c.fillRect(1.7, 0, 0.113, 0.113);
        }
        c.restore();
      }
      c.restore();
    }
    if (f.plasma && f.punch >= 0 && f.action === "surge" && !f.field) {
      c.save();
      c.translate(f.dir * 1.36, -0.55);
      const r = 0.25 + 0.6 * f.plasma;
      flare(0, 0, r * 2.2, 3, 0.8);
      c.strokeStyle = "#ffdf78";
      c.lineWidth = 0.07;
      for (let j = 0; j < 3; j++) {
        c.rotate(f.t * 8 + j * 2.1);
        c.beginPath();
        c.ellipse(0, 0, r, 0.65 * r, 0, 0, PI * 1.6);
        c.stroke();
      }
      c.restore();
    }
    if (f.field) {
      const p = f.field,
        t = p.duration - p.life,
        s = f.dir;
      c.save();
      c.translate(p.x - f.x, p.y - f.y - 1.86);
      const size = 1 + (p.charge ?? 0) * 0.53 + (p.ricochet ? 0.32 : 0);
      c.scale(size, size);
      c.scale(s, 1);
      const alpha = clamp(p.life * 5) * (p.spent && p.slot !== 3 ? 0.35 : 1);
      c.globalAlpha = alpha;
      c.strokeStyle = color;
      c.lineWidth = 0.055;
      if (f.hero === 2) {
        for (let j = 0; j < 17; j++) {
          const u = (j * 0.716 + t * 1.24) % 1,
            a = u * 17 + j * 2.33;
          c.save();
          c.translate(cos(a) * (0.65 + 1.5 * u), 3.52 * u - 1.44);
          c.rotate(a * 0.3);
          c.fillStyle = "#fffed3";
          c.beginPath();
          c.ellipse(0, 0, 0.14, 0.043, 0, 0, PI * 2);
          c.fill();
          c.restore();
        }
        flare(0, 0.31, 1.93, 2, 0.37 * alpha);
        c.globalAlpha = alpha;
      }
      if (f.hero === 3) {
        if (p.slot === 3) {
          c.fillStyle = "#aaffff88";
          c.beginPath();
          c.ellipse(0, -0.38, 3.35, 0.17, 0, 0, PI * 2);
          c.fill();
        } else
          for (let j = -2; j <= 2; j++) {
            c.save();
            if (!p.slot) c.rotate(-PI / 2);
            c.translate(j * 0.23, -0.36);
            c.rotate(-j * 0.21);
            c.fillStyle = j % 2 ? "#ebffff" : "#53d7ff";
            c.beginPath();
            c.moveTo(-0.19, 0);
            c.lineTo(0.18, 0);
            c.lineTo(0, 1.58 - 0.29 * Math.abs(j));
            c.fill();
            c.stroke();
            c.restore();
          }
      } else if (f.hero === 2) {
        for (let j = 0; j < 13; j++) {
          const u = (j / 13 + t * 1.4) % 1;
          c.strokeStyle = j % 3 ? "#fff8cd" : "#ffd456";
          c.lineWidth = 0.036 + 0.074 * (1 - u);
          c.beginPath();
          c.ellipse(
            0.24 * sin(6 * u + t * 7),
            2.95 * u - 1.24,
            0.35 + 1.18 * u,
            0.32,
            0.13,
            j + t * 10,
            j + t * 10 + 4.1,
          );
          c.stroke();
        }
      } else if (f.hero === 4) {
        if (p.slot === 1) c.rotate(PI / 2);
        for (let j = 0; j < 19; j++) {
          const q = (t * 3 + j * 0.73) % 1;
          flare(
            -q * 2.7,
            sin(j * 5 + t * 7) * 0.26,
            1.16 - q * 0.7,
            j % 2 ? 1 : 2,
            alpha * (1 - q) * 0.9,
          );
        }
        c.fillStyle = "#ffed78";
        c.beginPath();
        c.arc(0, 0, 0.49, 0, PI * 2);
        c.fill();
        flare(0, 0, 1.41, 2, alpha);
      } else if (f.hero === 1) {
        for (let j = 0; j < 11; j++) {
          const a = j * 2.4;
          flare(cos(a) * 1.22, 0.49 * sin(a) + 0.24, 0.47, 1, alpha * 0.84);
        }
        c.globalAlpha = alpha;
        for (let j = 0; j < 4; j++) {
          c.beginPath();
          c.ellipse(
            0,
            0,
            (p.slot === 3 ? 4 : 1) * (0.4 + t * 2 + j * 0.13),
            0.22 + t * 2,
            0.12,
            0,
            PI * 2,
          );
          c.stroke();
        }
      } else
        for (let j = -1; j <= 1; j++)
          arc(
            (q) => [-2.8 * q, sin(PI * q) * j * 0.53],
            12,
            0.05 * alpha,
            t * 43 + j,
          );
      c.restore();
    }
    c.restore();

    if (f.hero === 0 && f.element)
      flare(
        f.dir * 0.28,
        -0.82,
        (0.48 + 0.15 * sin(f.t * (7 + f.element * 2))) * f.element,
        1,
        0.62,
      );
    if (f.hero === 1 && f.element > 0.28)
      for (let j = 0; j < 5; j++) {
        const a = f.t * 3.4 + j * 1.256;
        arc(
          (t) => [
            cos(a + t * 0.28) * (1.36 + t * 0.57),
            0.62 + sin(a + t * 0.28) * (1.4 + t * 0.43),
          ],
          9,
          0.021 * f.element,
          f.t * 22 + j,
        );
      }
    if (f.beat && ["wallHit", "floorHit"].includes(f.performance))
      flare(0, -1.72, 2.2, 2, f.beat * 2);
    if (
      f.punch >= 0 &&
      ["vault", "quake", "surge", "reversal"].includes(f.action)
    ) {
      const t = clamp(f.punch * 2.4);
      c.save();
      c.strokeStyle = color;
      c.lineWidth = 0.11 * (1 - t);
      c.globalAlpha = 0.82;
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        const a =
          f.action === "vault" ? -0.62 : f.action === "quake" ? 2 : 0.14;
        c.ellipse(
          0,
          -0.45,
          2.36 + j * 0.28,
          1.56 + j * 0.13,
          0,
          f.dir > 0 ? a - 1.86 + t * 3 : PI - a - t * 3,
          f.dir > 0 ? a + t * 3 : PI - a + 1.86 - t * 3,
        );
        c.stroke();
      }
      c.restore();
    }
    if (f.ward) {
      c.save();
      c.translate(f.wallX - f.x, f.wallY - f.y - 1.86);
      c.globalAlpha = clamp(f.ward * 5);
      for (let j = -1; j < 2; j++) {
        const x = j * 0.27,
          h = 3.48 - Math.abs(j) * 0.68;
        c.beginPath();
        c.moveTo(x - 0.29, 0);
        c.lineTo(x - 0.18, h - 0.68);
        c.lineTo(x, h);
        c.lineTo(x + 0.23, h - 0.48);
        c.lineTo(x + 0.28, 0);
        c.fillStyle = "#42bcff99";
        c.strokeStyle = "#c8ffff";
        c.lineWidth = 0.045;
        c.fill();
        c.stroke();
      }
      c.restore();
    }
    if (f.lava) {
      c.save();
      c.translate(f.lavaX - f.x, f.lavaY - f.y - 1.86);
      c.beginPath();
      c.ellipse(0, 0, 1.97, 0.19, 0, 0, PI * 2);
      c.fillStyle = "#ff521ac9";
      c.fill();
      for (let j = 0; j < 16; j++) {
        const t = (f.t * 1.86 + j * 0.618) % 1;
        flare(
          (j - 7.5) * 0.245,
          0.55 * t,
          0.63 * (1 - t),
          2,
          clamp(f.lava * 4),
        );
      }
      c.restore();
    }
    if (f.blink) {
      c.beginPath();
      c.strokeStyle = "#bfffff";
      c.lineWidth = f.blink * 0.44;
      for (let j = 0; j <= 35; j++)
        c.lineTo(
          ((f.fromX - f.x) * j) / 35,
          sin(j * 3.41 + f.t * 42) * 0.17 - 0.21,
        );
      c.stroke();
      flare(f.fromX - f.x, 0, 2, 0, f.blink * 4);
    }
    if (f.gliding || f.overheat)
      for (let j = 0; j < 14; j++) {
        const t = (f.t * 1.32 + j * 0.361) % 1;
        flare(
          sin(j * 4.82) * (1.6 + t),
          f.gliding ? -0.25 - 1.4 * t : t * 2 - 0.86,
          0.37 * (1 - t),
          f.gliding ? 2 : 1,
        );
      }
    const charged =
      f.hero === 0 ? f.element === 3 : f.hero === 1 && f.element === 1;
    if (f.recovery || charged || f.tech) {
      const glow = f.hero === 1 ? 1 : 0;
      const intensity = f.recovery ? 0.72 : 0.36;
      flare(-f.dir * 0.7, -0.83, 1.67, glow, intensity);
      for (let j = 0; j < 9; j++) {
        const m = (f.t * 1.9 + j * 0.23) % 1;
        c.fillStyle = j % 3 ? color : "#fff";
        const dx = sin(j * 19.2 + m) * 1.57;
        c.globalAlpha = 1 - m;
        c.fillRect(dx, -1.73 + m * 3.31, 0.047, 0.17);
      }
      c.globalAlpha = 1;
      if (f.recovery) {
        if (!glow)
          arc(
            (t) => [-f.dir * t * 2.22, -1.05 - t * 1.74],
            16,
            0.049,
            f.t * 45,
          );
        else
          for (let j = 0; j < 4; j++)
            flare(
              -f.dir * 0.25,
              -1.54 - j * 0.39,
              1.21 - j * 0.16,
              1,
              0.66 - j * 0.12,
            );
      }
    }
    if (f.land > 0 || f.brake > 0) {
      const life = Math.min(1, Math.max(f.land, f.brake) / 0.17);
      for (let j = 0; j < 14; j++) {
        const dir = j % 2 ? 1 : -1;
        c.fillStyle = j % 3 ? "#fff3db" : "#ffcd86";
        c.globalAlpha = 0.43 * life;
        c.beginPath();
        c.arc(
          dir * (0.43 + (1 - life) * (1.06 + j * 0.068)),
          -1.81 + sin((1 - life) * PI) * (0.15 + j * 0.028),
          (0.09 + 0.15 * sin(j) ** 2) * life,
          0,
          PI * 2,
        );
        c.fill();
      }
      c.globalAlpha = 1;
    }
    if (f.punch >= 0) {
      const [start, hold] = clip(f);
      const frame = f.punch * 60;
      if (frame > start - 2 && frame < start + hold + 4) {
        const point = sample(f, frame),
          idx = clip(f)[2][0].length - 2;
        const x = f.dir * point(idx),
          y = point(idx + 1) - 1.86;
        const life =
          clamp((start + hold + 4 - frame) / 4) *
          clamp((frame - start + 2) / 2);
        flare(
          x,
          y,
          0.69 + f.smash * 0.46,
          [0, 1, 2, 0, 2][f.hero],
          life * 0.72,
        );
        if (!f.hero)
          arc(
            (t) => [x - (1 - t) * f.dir * 1.17, y - 0.31 * sin(PI * t)],
            13,
            0.021 * life,
            frame * 6,
          );
        else
          for (let j = 0; j < 3; j++) {
            c.lineWidth = 0.059 * life;
            c.strokeStyle = j === 1 ? "#ffefcb" : color;
            c.beginPath();
            c.moveTo(x, y + 0.14 * (j - 1));
            c.quadraticCurveTo(
              x - 0.32 * f.dir,
              y - 0.3,
              x - 1.47 * f.dir,
              y + 0.33 * (j - 1),
            );
            c.stroke();
          }
      }
    }
    if (f.windup) {
      const a = f.windup;
      flare(-f.dir * 0.99, -0.7, 1.5 + a, f.hero === 1 ? 1 : 0, 0.86);
      c.strokeStyle = a === 1 ? "#fff688" : color;
      c.lineWidth = 0.095;
      c.beginPath();
      c.arc(0, 0, 2.08, 0, 6.283 * a);
      c.stroke();
      if (a > 0.4)
        arc(
          (t) => [-f.dir * (0.95 + t * 1.3), -0.6 + sin(t * 5 + f.t * 16) * t],
          11,
          0.026,
          f.t * 34,
        );
    }
    if (f.dash || f.perfect || f.hurt > 0.28) {
      c.fillStyle = f.perfect ? "#fff" : color;
      for (let i = 0; i < 13; i++) {
        c.globalAlpha = 0.5 + 0.28 * sin(i + f.t * 30);
        c.fillRect(
          -Math.sign(f.vx) * (1.2 + (i % 3) * 0.21),
          sin(71 * i) * 1.54,
          -f.vx * (0.085 + 0.052 * cos(i * 4)),
          0.037,
        );
      }
      c.globalAlpha = 1;
    }
    if (f.boss) {
      c.strokeStyle = "#ffd459";
      c.lineWidth = 0.067;
      c.beginPath();
      for (let i = 0; i < 5; i++)
        c.lineTo((i - 2) * 0.22, 2.45 + (i % 2 ? 0 : 0.27));
      c.stroke();
    }
    if (f.impact > 1.6 && f.flash >= 0 && f.flash < 0.28) {
      const fade = 1 - f.flash / 0.28;
      const X = f.rival.x - f.x,
        Y = f.rival.y - f.y;
      if (f.hero === 0) {
        for (let j = 0; j < 3; j++)
          arc(
            (t) => [X * t, Y * t + sin(t * PI) * (j - 1) * 1.21],
            19,
            0.028 * fade,
            j + f.t * 30,
            0.117,
          );
      } else {
        c.strokeStyle = "#ff477a";
        c.lineWidth = 0.11 * fade;
        c.beginPath();
        c.arc(X, Y, 0.34 + (1 - fade) * 3.76, 0, PI * 2);
        c.stroke();
      }
    }
    if (f.guard || f.safe || f.blockSpark) {
      c.strokeStyle = f.blockSpark ? "white" : f.guard ? "#6cffde" : "#fff199";
      c.fillStyle = f.guard ? "#1bffbf26" : "#fce56713";
      c.lineWidth = f.blockSpark ? 0.14 : 0.041;
      c.beginPath();
      c.ellipse(0, 0, 1.72, 2.11, 0, 0, 2 * PI);
      c.stroke();
      c.fill();
    }
    if (f.ice || f.rage || f.roll) {
      c.strokeStyle = f.ice ? "#9affff" : f.rage ? "#ff427b" : "#b4ffff";
      c.lineWidth = 0.039;
      for (let i = 0; i < 9; i++) {
        c.beginPath();
        if (f.ice) {
          const x = (i - 4) * 0.33;
          c.moveTo(x - 0.25, -1.83);
          c.lineTo(x, -0.41 + 0.71 * cos(i * 31));
          c.lineTo(x + 0.46, -1.83);
          c.fillStyle = "#76dbff55";
          c.fill();
        } else {
          const r = (f.t * 6 + i * 4) % 6.28;
          c.arc(0, 0, 1.28 + i * 0.078, r, r + 0.69);
        }
        c.stroke();
      }
    }
    c.restore();
  }
  if (d.slow > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    c.save();
    c.translate((a.x + b.x) / 2, (a.y + b.y) / 2 + 2);
    for (let j = 0; j < 58; j++) {
      c.rotate(2.4);
      c.fillStyle = j % 3 ? "#ffb940" : "white";
      c.globalAlpha = Math.min(0.65, d.slow * 2);
      c.fillRect(
        3.1 + Math.sin(23 * j + d.slow * 16),
        0,
        12,
        0.018 + (j % 4) * 0.019,
      );
    }
    c.restore();
  }
  for (const f of d.visibleFighters) {
    if (!f.launched || f.ground || Math.hypot(f.vx, f.vy) < 12) continue;
    c.save();
    c.translate(f.x, f.y + 1.68);
    c.rotate(Math.atan2(f.vy, f.vx));
    c.fillStyle = styles[f.hero].color;
    c.strokeStyle = styles[f.hero].color;
    for (let j = 0; j < 4; j++) {
      c.save();
      c.translate(-1.15 - j * 0.81, 0.53 * sin(7 * j + f.t * 9));
      c.globalAlpha = 0.57 - 0.12 * j;
      c.lineWidth = 0.068;
      c.beginPath();
      if (f.hero === 0) {
        c.moveTo(0, 0);
        c.lineTo(-0.65, 0.22);
        c.lineTo(-0.82, -0.13);
        c.lineTo(-1.46, 0.13);
      }
      if (f.hero === 1) c.ellipse(0, 0, 0.27, 0.97, 0, 0, PI * 2);
      if (f.hero === 2) c.ellipse(0, 0, 0.62, 0.09, 0.55, 0, PI * 2);
      if (f.hero === 3) {
        c.rotate(j);
        c.rect(0, 0, 0.31, 0.31);
      }
      if (f.hero === 4) {
        c.arc(0, 0, 0.36 - 0.06 * j, 0, PI * 2);
        c.fill();
      }
      c.stroke();
      c.restore();
    }
    for (let j = 0; j < 6; j++) {
      const len =
        clamp(Math.hypot(f.vx, f.vy) / 18, 0.75, 1.68) *
        (1.6 + 0.87 * sin(j * 48 + f.t * 23));
      const y = 0.37 * (j - 2.5);
      c.globalAlpha = 0.42;
      c.beginPath();
      c.moveTo(-0.67, y + 0.075);
      c.lineTo(-1.26 - len, y * 1.19);
      c.lineTo(-0.69, y - 0.06);
      c.fill();
    }
    c.restore();
  }
  if (d.ko > 0) {
    c.save();
    c.translate(d.koX, d.koY);
    const fade = d.ko / 0.65;
    for (let i = 0; i < 46; i++) {
      c.rotate(2.4);
      c.fillStyle = i % 2 ? "#ffdfa0" : "#69ecff";
      c.globalAlpha = fade;
      c.fillRect((1 - fade) * (4 + (i % 6)), 0, fade * 1.4, 0.057);
    }
    c.restore();
  }
}
function superArt(g: Sim) {
  const { x, y, storm: q, dir: s, hero: id } = g;
  const color = styles[id].color,
    k = smooth((q - 0.32) / 0.4),
    fade = 1 - smooth((q - 0.87) / 0.36);
  c.save();
  c.globalAlpha = fade;
  c.lineJoin = "round";
  c.lineCap = "round";
  const tx = g.connected ? g.ix : g.tx,
    ty = g.connected ? g.iy : g.ty;
  function line(path: number[][], w = 0.045) {
    c.beginPath();
    for (const [X, Y] of path) c.lineTo(X, Y);
    for (const [n, tint] of [color + "33", color, "#fff"].entries()) {
      c.lineWidth = w * [7, 2.2, 0.65][n];
      c.strokeStyle = tint;
      c.stroke();
    }
  }
  if (id === 1) {
    for (let i = 0; i < 3; i++) {
      const R = 0.53 + k * (2.5 + i * 0.89);
      c.beginPath();
      c.ellipse(x, y + 1.24, R, R * 0.35, 0.15 * sin(q * 9 + i), 0, 2 * PI);
      c.strokeStyle = color;
      c.lineWidth = 0.066;
      c.stroke();
      c.strokeStyle = "#ffebbf";
      c.lineWidth = 0.021;
      c.stroke();
    }
    for (let j = 0; j < 22; j++) {
      const a = j * 2.4 + q * 0.62,
        r = 1.78 + k * (1.55 + sin(j * 9)),
        ox = x + r * cos(a),
        oy = y + 1.83 + r * sin(a);
      line(
        [
          [ox, oy],
          [ox + 0.33 * cos(a + 0.61), oy + 0.33 * sin(a + 0.61)],
          [ox + 0.79 * cos(a), oy + 0.79 * sin(a)],
        ],
        0.021,
      );
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8 + q * 0.43,
        r = 1.9 + k * 1.35;
      const X = x + r * cos(a),
        Y = y + 1.47 + r * 0.74 * sin(a);
      flare(X, Y, 0.97, 1, 0.58 * fade);
    }
    flare(x, y + 1.21, 2.1, 1, 0.39 * fade);
  } else if (id === 2) {
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const v = side * (3.15 - i * 0.28) * k;
        line(
          [
            [x + side * 0.55, y + 2],
            [x + v * 0.57, y + 2.66 - i * 0.19],
            [x + v, y + 4 - i * 0.43],
          ],
          0.043,
        );
      }
    if (q > 0.53)
      for (let i = -1; i <= 1; i++)
        line(
          [
            [tx + i * 0.63, ty + 7],
            [tx + i * 0.21, ty],
          ],
          0.11,
        );
  } else if (id === 3) {
    const X = x + (tx - x) * k,
      Y = y + 1.54 + (ty - y - 1.54) * k;
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + q;
      line(
        [
          [X, Y],
          [X + cos(a + 0.12) * 0.88, Y + sin(a + 0.12) * 0.88],
          [X + cos(a) * 1.65, Y + sin(a) * 1.65],
          [X + cos(a - 0.12) * 0.88, Y + sin(a - 0.12) * 0.88],
          [X, Y],
        ],
        0.026,
      );
    }
    flare(X, Y, 1.87, 0, 0.82 * fade);
  } else {
    for (let i = 0; i < 15; i++) {
      const Y = y + 0.47 + (i % 6) * 0.42;
      line(
        [
          [x - s * (1.3 + 4 * k + cos(i)), Y + sin(i * 32) * 0.44],
          [x - s * 0.84, Y],
          [x + s * 0.3, Y + 0.15 * sin(i * 14)],
        ],
        0.027,
      );
    }
    flare(x + s * 1.8, y + 1.56, 1.65, 2, 0.75 * fade);
  }
  c.restore();
}
export { back, front };
// The ring sits at the model origin. Particles inherit the entry direction.
export function flourish(
  id: number,
  x: number,
  y: number,
  t: number,
  dir: number,
  victory: boolean,
) {
  const end = victory ? 2.4 : 0.79;
  if (t >= end) return;
  const c = front,
    u = Math.max(0, t / end),
    r = c.canvas.height / innerHeight;
  c.save();
  c.setTransform(r, 0, 0, r, x * r, y * r);
  c.scale((innerHeight / 460) * dir, innerHeight / 460);
  c.globalCompositeOperation = "lighter";
  const color = styles[id].color;
  c.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const a = clamp(u * 1.45 - i * 0.13);
    c.globalAlpha = (1 - a) * 0.74;
    c.strokeStyle = i === 1 ? "#fff" : color;
    c.lineWidth = 4 * (1 - a) + 0.3;
    c.beginPath();
    c.ellipse(0, 0, 46 + 139 * a, 9 + 22 * a, 0, 0, PI * 2);
    c.stroke();
  }
  for (let j = 0; j < (victory ? 64 : 26); j++) {
    const f = (j * 0.618) % 1,
      theta = j * 2.4 + t * (id === 2 ? 6 : 2),
      rise = sin(PI * u);
    const xx = cos(theta) * (58 + f * 97 + u * 72),
      yy = -rise * (54 + f * (victory ? 398 : 128)) - 8 * cos(j * 9);
    c.save();
    c.translate(xx, yy);
    c.rotate(theta + u * 6);
    c.globalAlpha = (1 - u) * (0.35 + 0.54 * f);
    c.fillStyle = c.strokeStyle = j % 4 ? color : "#fff7ce";
    c.lineWidth = 1 + f * 2;
    c.beginPath();
    if (victory) c.fillRect(-3, -5, 5, 10);
    else if (id === 0) {
      c.moveTo(-12, -3);
      c.lineTo(1, 2);
      c.lineTo(-1, -3);
      c.lineTo(14, 3);
      c.stroke();
    } else if (id === 1 || id === 3) {
      c.moveTo(-3, 0);
      c.lineTo(0, id === 3 ? -18 : -6);
      c.lineTo(4, 0);
      c.lineTo(0, 6);
      c.fill();
    } else {
      c.moveTo(-11, 2);
      c.quadraticCurveTo(0, id === 2 ? -10 : 0, 12, 0);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}
