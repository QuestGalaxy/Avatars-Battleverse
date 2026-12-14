import { cam, light, load } from "./render";
import { back, front, effects } from "./fx";
import { Sim, smooth } from "./sim";
import type { Entity } from "playcanvas";
import type { rig } from "./pose";

type Actor = { model: Entity; animate: ReturnType<typeof rig> };
const { sin, cos, PI } = Math;
const volt = new Sim(),
  fury = new Sim();
fury.hero = 1;
fury.dir = fury.face = -1;
let finger: Entity | undefined;
export function prepareTitle() {
  void load("point")
    .then((node) => {
      node.enabled = false;
      finger = node;
    })
    .catch(() => {});
}
export function leaveTitle() {
  if (finger) finger.enabled = false;
}
const portrait = matchMedia("(orientation: portrait)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const pause = document.querySelector<HTMLButtonElement>("#titleMotion")!;
let stopped = false,
  time = 0,
  entry = 0;
pause.onclick = () => {
  stopped = !stopped;
  document.body.classList.toggle("titleStill", stopped);
  pause.textContent = stopped ? "▶" : "Ⅱ";
  pause.setAttribute(
    "aria-label",
    stopped ? "Play animation" : "Pause animation",
  );
};
portrait.addEventListener("change", () => {
  entry = 0;
});
function trail(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  color: string,
  size: number,
) {
  for (const [stroke, width] of [
    [color + "29", 10],
    [color + "64", 4],
    [color, 1.8],
    ["#fff", 0.68],
  ] as const) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = size * width;
    ctx.stroke(path);
  }
}
function energy(
  t: number,
  x: number,
  y: number,
  scale: number,
  side: number,
  vertical: boolean,
) {
  const color = side > 0 ? "#12dfff" : "#ff397f";
  const phase = t * 2 + side;
  for (const ctx of [back, front]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * side, scale);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (ctx === back) {
      const glow = ctx.createRadialGradient(0, 0, 0.4, 0, 0, 2.55);
      glow.addColorStop(0, color + "b0");
      glow.addColorStop(1, color + "00");
      ctx.fillStyle = glow;
      ctx.fillRect(-3, -3, 6, 6);
      if (!vertical)
        for (let j = 0; j < 3; j++) {
          const p = new Path2D();
          for (let i = 0; i <= 160; i++) {
            const a = (i * PI) / 80,
              r =
                (j === 2 ? 0.105 : 0.036) * sin(i * 13 + t * 10 + j * 3) +
                0.036 * sin(9 * a + phase + j) +
                0.025 * j;
            if (side > 0)
              p.lineTo(
                (2.03 + r) * sin(a) ** 3,
                -0.29 -
                  (0.126 + r * 0.05) *
                    (13 * cos(a) -
                      5 * cos(2 * a) -
                      2 * cos(3 * a) -
                      cos(4 * a)),
              );
            else
              p.lineTo(
                (1.88 + r + 0.06 * sin(19 * a + t * 7)) * sin(a),
                -0.04 + (1.77 + r + 0.074 * sin(17 * a + t * 5)) * cos(a),
              );
          }
          trail(ctx, p, color, 0.019);
        }
      for (let i = 0; i < 58; i++) {
        const a = i * 2.4,
          r = 1.3 + ((i * 0.43 + t * 0.54) % 2.6);
        ctx.fillStyle = i % 3 ? color : "#fff9aa";
        ctx.globalAlpha = 0.4 + 0.35 * sin(i * 6 + phase);
        ctx.beginPath();
        ctx.arc(cos(a) * r, sin(a) * r, 0.008 + (i % 4) * 0.006, 0, 2 * PI);
        ctx.fill();
      }
    } else if (!vertical) {
      for (let j = 0; j < 3; j++) {
        const path = new Path2D();
        for (let i = 0; i <= 55; i++) {
          const f = i / 55;
          path.lineTo(
            1.45 - 6 * f,
            1.36 +
              f * 1.6 -
              0.34 * sin(f * 6 + phase * 0.5 + j * 0.25) +
              0.03 * sin(15 * f + phase),
          );
        }
        ctx.globalAlpha = 0.68 - j * 0.17;
        trail(ctx, path, color, 0.016);
      }
    }
    ctx.restore();
  }
}
export function title(
  dt: number,
  a: Actor,
  b: Actor,
  podium: Entity,
  shadows: Entity[],
  quality: number,
) {
  const tall = portrait.matches,
    aspect = innerWidth / innerHeight;
  if (!stopped && !reduced.matches) {
    time += Math.min(dt, 0.05);
    entry += Math.min(dt, 0.05);
  }
  if (finger) finger.enabled = tall;
  const t = reduced.matches ? 0 : time,
    fly = stopped || reduced.matches ? 0 : 1 - smooth(entry / 0.69);
  const h = tall ? Math.max(7.7, 3.58 / aspect) : Math.max(2.59, 5.08 / aspect);
  const pitch = tall ? 0.125 : 0.105;
  const base = tall ? 0.855 : 0.961;
  cam.camera!.orthoHeight = h;
  cam.setEulerAngles((-pitch * 180) / PI, 0, 0);
  cam.setPosition(0, 2 * h * (base - 0.5) + 30 * sin(pitch), 30 * cos(pitch));
  podium.enabled = true;
  podium.setPosition(0, tall ? 0 : -0.095, 0);
  const span = tall ? 1.2 : 1.68;
  podium.setLocalScale(span, span, span);
  effects(volt, 0, 0, h, quality, true);
  const u = front.canvas.height / (2 * h);
  for (const i of [0, 1]) {
    const actor = i ? b : a;
    if (i && a === b) continue;
    const s = i ? -1 : 1,
      sim = i ? fury : volt;
    const beat = t * (i ? 2.9 : 2.2) + i * 2;
    const size = i ? (tall ? 0.82 : 0.86) : 1;
    const x =
      -s *
      (tall ? (i ? 1.68 : 1.81) : 2 * h * aspect * (0.347 + fly * 0.126) + 0.4);
    const y = tall
      ? 0
      : 2 * h * (base - 0.51) - size * 1.96 + 0.105 * sin(beat) + fly * 0.55;
    sim.t = t + i * 0.75;
    sim.preview = "readyBreath";
    sim.phase = (sim.t / (i ? 0.79 : 1.26)) % 1;
    sim.capeAngle = tall ? 0 : 23 + 7 * sin(beat);
    sim.hemAngle = tall ? 0 : 18 + 9 * sin(beat - 0.6);
    actor.model.setLocalScale(1, 1, 1);
    actor.animate(sim, true, s * (tall ? 13 : 32) + 3 * sin(beat));
    const root = actor.model;
    const head = root.findByName("Head")!;
    if (tall) {
      head.rotate(-19 + 2 * sin(beat), s * 9, -s * 4);
      for (const k of ["L", "R"])
        root.findByName("Look" + k)!.translate(0, 0.048, 0.0);
      if (!i) {
        const point = 0.5 + 0.5 * sin(beat);
        root.findByName("ArmR")!.setPosition(0.78, 1.28, 0.38);
        root.findByName("ElbowR")!.setPosition(1.17, 1.47, 0.74);
        const hand = root.findByName("HandR")!;
        hand.setPosition(1.53, 2.01 + 0.14 * point, 0.93);
        hand.setEulerAngles(0, 0, 0);
        if (finger) {
          const palm = hand.getPosition();
          finger.setPosition(x + palm.x, palm.y + 0.045, palm.z + 0.16);
          finger.setEulerAngles(0, 0, -23 + 8 * point);
          root.findByName("Digit3R")!.setLocalScale(0.15, 0.15, 0.15);
        }
      } else {
        const tap = Math.max(0, sin(beat * 2)) ** 4;
        root.findByName("BootL")!.translateLocal(0, 0, 0.11 * tap);
        root.findByName("Chest")!.rotateLocal(0, 0, 4 * sin(beat));
        for (const k of ["R", "L"]) {
          const sign = k === "R" ? 1 : -1;
          root.findByName("Elbow" + k)!.setPosition(sign * 0.75, 0.96, 0.4);
          root
            .findByName("Hand" + k)!
            .setPosition(sign * 0.15, 1.11 + sign * 0.12, 0.48);
        }
      }
    } else {
      root.rotate(0, 0, -s * (13 + 2 * sin(beat)));
      head.rotate(-4, 0, s * 4);
      for (const k of ["L", "R"])
        root.findByName("Look" + k)!.translate(s * 0.062, 0, 0.0);
      root.findByName(i ? "ArmL" : "ArmR")!.setPosition(s * 0.82, 1.26, 0.32);
      root
        .findByName(i ? "ElbowL" : "ElbowR")!
        .setPosition(s * 1.36, 1.19, 0.54);
      root
        .findByName(i ? "HandL" : "HandR")!
        .setPosition(s * (1.91 + 0.065 * cos(beat)), 1.18, 0.87);
      root.findByName(i ? "ThighR" : "ThighL")!.rotateLocal(26, 0, 0);
    }
    root.setLocalScale(size, size, size);
    root.setPosition(x, y, 0);
    const shadow = shadows[i];
    shadow.enabled = tall;
    shadow.setPosition(x, 0.022, 0.08);
    shadow.setLocalScale(3.3 * size, 1, 2.1 * size);
    energy(
      t,
      front.canvas.width * 0.5 + u * (x + (tall ? 0 : s * 0.56)),
      front.canvas.height * base - u * (y + 2.28 * size),
      u * size,
      s,
      tall,
    );
  }
  light(1.2 + 0.21 * sin(t * 4));
}
