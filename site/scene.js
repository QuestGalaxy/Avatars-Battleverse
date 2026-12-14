import { aura } from "./sparks";
import {
  app,
  cam,
  load,
  light,
  flashLight,
  shadow,
  skyLight,
  highlight,
  canvas,
} from "../src/render";
import { Sim } from "../src/sim";
import { rig } from "../src/pose";

const layer = document.querySelector("#aura"),
  energy = aura(layer);
const models = new Map();
const floor = load("podium");
const shade = shadow();
shade.setLocalScale(3.4, 1, 2.6);
shade.setPosition(0, 0.024, 0);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const sim = new Sim();
let current,
  serial = 0,
  yaw = 18,
  zoom = 1,
  running = false,
  shot = 0,
  time = 0,
  last = 0,
  frame = 0;
app.autoRender = false;
app.start();
const device = app.graphicsDevice;
device.scope.resolve("ultra").setValue(1);
function draw(now) {
  frame = 0;
  if (!current) return;
  const dt = running ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  time += dt;
  sim.t = time;
  const progress = Math.min(1, (time - shot) / 3.2);
  if (sim.preview) {
    sim.phase =
      sim.preview === "taunt" ? Math.min(1, progress * 2.8) : progress;
    if (sim.phase >= 1) sim.preview = "";
  }
  const attack = sim.preview === "ultimate";
  energy(sim.hero, attack ? progress : 0);
  const charge = attack ? Math.sin(progress * Math.PI) ** 2 : 0;
  const hit = attack ? Math.exp(-(((progress - 0.6) * 13) ** 2)) : 0;
  const h =
    Math.max(2.62, (2.34 * canvas.clientHeight) / canvas.clientWidth) / zoom;
  const pitch = 0.15 + 0.035 * charge;
  cam.camera.orthoHeight = h * (1 + 0.08 * charge + 0.12 * hit);
  cam.setEulerAngles((-pitch * 180) / Math.PI, 0, 0);
  cam.setPosition(
    0,
    1.86 + 30 * Math.sin(pitch) + 0.22 * charge,
    30 * Math.cos(pitch),
  );
  current.pose(sim, true, yaw + Math.sin(time * 1.3) * 4 + charge * 23);
  light(0.84 + 0.12 * Math.sin(time * 3) + charge);
  flashLight(sim.hero, hit * 0.65);
  highlight(current.model, 0.18 + 0.45 * charge);
  app.renderNextFrame = true;
  if (running) frame = requestAnimationFrame(draw);
}
function refresh() {
  if (!frame) frame = requestAnimationFrame(draw);
}
new ResizeObserver(() => {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(
    2,
    Math.max(1.4, devicePixelRatio),
    Math.sqrt(1750000 / (w * h)),
  );
  layer.width = w;
  layer.height = h;
  device.setResolution(Math.round(w * scale), Math.round(h * scale));
  refresh();
}).observe(canvas);
export async function select(name, id) {
  const request = ++serial;
  if (!models.has(name))
    models.set(
      name,
      load(name)
        .then((model) => {
          model.enabled = false;
          return { model, pose: rig(model) };
        })
        .catch((e) => {
          models.delete(name);
          throw e;
        }),
    );
  const [next] = await Promise.all([models.get(name), floor]);
  if (request !== serial) return;
  if (current) current.model.enabled = false;
  current = next;
  next.model.enabled = true;
  sim.hero = id;
  sim.preview = running && !reduced.matches ? "taunt" : "";
  shot = time;
  skyLight([0, 1, 0, 3, 2][id]);
  reset();
}
export function run(value) {
  running = value;
  last = performance.now();
  refresh();
}
export function special() {
  sim.preview = "ultimate";
  shot = time;
  refresh();
}
export function reset() {
  yaw = 18;
  zoom = 1;
  refresh();
}
export function rotate(delta) {
  yaw += delta;
  refresh();
}
export function magnify() {
  zoom = zoom === 1 ? 1.34 : 1;
  refresh();
}
let drag;
canvas.onpointerdown = (e) => {
  drag = e.clientX;
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  rotate((270 * (e.clientX - drag)) / canvas.clientWidth);
  drag = e.clientX;
};
canvas.onkeydown = (e) => {
  if (["ArrowLeft", "ArrowRight", "Home"].includes(e.key)) {
    e.preventDefault();
    if (e.key === "Home") reset();
    else rotate(e.key === "ArrowLeft" ? -15 : 15);
  }
};
