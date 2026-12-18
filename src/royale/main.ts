import "./screen.css";
import { controls } from "./controls";
function releaseOrientation() {
  try {
    screen.orientation?.unlock?.();
  } catch {}
}
releaseOrientation();
addEventListener("pageshow", releaseOrientation);
import {
  app,
  canvas,
  cam,
  load,
  costume,
  light,
  resize,
  highlight as rimLight,
} from "../render";
import { equip } from "./armor";
import { rig } from "../pose";
import * as audio from "../audio";
import { Royale, dt, names, inks, rules } from "./game";
import { Cinema, Highlight } from "./cinema";
import { styles } from "../duel";
import { Director } from "./camera";
import {
  impact,
  signature,
  slash,
  vortex,
  crate,
  pad,
  district,
  surface,
  project,
  pitch,
  up,
  line,
  aura,
} from "./art";
import type { Size } from "./map";

import { Quat } from "playcanvas";
const $ = (id: string) => document.getElementById(id)!;
const ground = surface(1, 1),
  overlay = surface(1, 1);
document.body.replaceChildren(ground.canvas, canvas, overlay.canvas);
const face = (id: number) =>
  '<img alt="" src="/' + names[id].toLowerCase() + '-face.webp">';
const icon = (path: string) =>
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="' +
  path +
  '"/></svg>';
const pause = icon("M9 5v14M15 5v14"),
  play = icon("M7 4v16l12-8Z");
document.body.insertAdjacentHTML(
  "beforeend",
  `
<main id="setup" class="sheet">
<a href="/?home" class="back">‹ Battleverse</a>
<small>NEON DISTRICT &nbsp; / &nbsp; FREE FOR ALL</small>
<h1>ROOFTOP<br><em>ROYALE</em></h1>
<h2>Choose your fighter</h2>
<div id="roster">${names.map((name, i) => `<button aria-pressed="${!i}">${face(i)}${name}</button>`).join("")}</div>
<div id="sizes"><button aria-pressed="true">4 fighters <span>60s</span></button><button aria-pressed="false">8 fighters <span>90s</span></button></div>
<div id="mode"><button aria-pressed="true">Play</button><button aria-pressed="false">Watch AI</button></div>
<p id="help">Move with the stick. Hold attack to combo.<br>Jump towards a roof to climb.</p>
<button id="start" class="cta">Start battle &nbsp; ›</button>
</main>
<div id="hud" hidden><div id="left"></div><div id="clock"><strong id="time"></strong>FFA<b id="alive"></b></div><div id="right"></div></div>
<div id="call" hidden><small></small><strong></strong></div>
<div id="notice" role="status"></div>
<a hidden id="exit" class="cta" href="/?royale">Exit battle</a>
<div id="manual" hidden>
<button id="stick" aria-label="Move with joystick, WASD or arrow keys"><i></i></button>
<div id="actions">
<button data-action="guard" aria-label="Guard (L)">${icon("M12 2 3 6v6q1 6 9 10 8-4 9-10V6Z")}Guard</button>
<button data-action="jump" aria-label="Jump (K)">${icon("M4 13 12 5 20 13M12 5v16")}Jump</button>
<button data-action="attack" aria-label="Attack (J or Space)">${icon("M4 20 10 14M5 10 14 19M9 13 18 3 22 2 21 7 12 16")}Attack</button>
<button data-action="ultimate" id="ult" aria-label="Ultimate (U)">${icon("M14 2 4 14h7l-1 8 10-13h-7Z")}<span>0%</span></button>
</div></div>
<footer hidden id="controls">
<button id="pauseGame" aria-label="Pause">${pause}</button>
<button id="sound" aria-label="Mute">${icon("M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14")}</button>
<div><small id="live">● LIVE</small>NEON DISTRICT</div>
<button id="skip" hidden>Skip ›</button><button id="speed">1×</button><button id="camera" aria-label="Follow your fighter" aria-pressed="false">${icon("M3 7h5l2-3h4l2 3h5v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0")}</button>
</footer>
<section id="result" class="sheet" hidden></section>`,
);
const padInput = controls();
let manual = true;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let hero = 0,
  size: Size = 4,
  game: Royale | undefined,
  paused = false,
  speed = 1,
  follow = false,
  acc = 0,
  opening = 0,
  ending = 0;
let quality = 2,
  slow = 0;
let plate: Awaited<ReturnType<typeof district>>;
let director = new Director();
let cinema = new Cinema(),
  highlight: Highlight | undefined,
  replaying = false;
function replayControls(on: boolean) {
  replaying = on;
  $("skip").hidden = !on;
  $("camera").hidden = $("speed").hidden = on;
  $("controls").inert = false;
  $("controls").classList.toggle("replaying", on);
  if (on) $("skip").focus({ preventScroll: true });
}
$("skip").onclick = () => {
  if (game && replaying) finish(game);
};
async function actor(i: number) {
  const model = await load(names[i % 5].toLowerCase(), false, true);
  model.enabled = false;
  if (i >= 5) costume(model, 1 + (i % 3));
  return {
    model,
    pose: rig(model),
    accent: equip(model, i % 5, app.graphicsDevice),
    angle: 0,
  };
}
const models = new Map<number, Awaited<ReturnType<typeof actor>>>();
function choices(id: string, choose: (index: number) => void) {
  const buttons = Array.from($(id).querySelectorAll("button"));
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        buttons.forEach((t) => t.setAttribute("aria-pressed", String(t === b)));
        choose(i);
      }),
  );
}
choices("mode", (i) => {
  manual = i === 0;
  $("help").innerHTML = manual
    ? "Move with the stick. Hold attack to combo.<br>Jump towards a roof to climb."
    : "Watch your fighter battle on their own.<br>Last one standing wins.";
});
choices("roster", (i) => (hero = i));
choices("sizes", (i) => (size = i ? 8 : 4));
function setPause(value: boolean) {
  paused = value;
  padInput.reset();
  $("manual").hidden =
    paused || !manual || !game?.fighters[0].hp || game.done || replaying;
  if (paused) $("call").hidden = true;
  $("notice").dataset.paused = String(paused);
  $("exit").hidden = !paused;
  $("pauseGame").innerHTML = paused ? play : pause;
  $("pauseGame").setAttribute("aria-label", paused ? "Resume" : "Pause");
  $("live").textContent = paused ? "PAUSED" : "● LIVE";
  $("notice").textContent = paused ? "PAUSED" : "";
}
$("pauseGame").onclick = () => setPause(!paused);
$("speed").onclick = () => {
  speed = 3 - speed;
  $("speed").textContent = speed + "×";
};
$("camera").onclick = () => {
  follow = !follow;
  $("camera").setAttribute("aria-pressed", String(follow));
};
$("sound").onclick = () => {
  audio.toggle();
  $("sound").setAttribute("aria-label", audio.enabled ? "Mute" : "Unmute");
  $("sound").style.opacity = audio.enabled ? "1" : ".5";
};
addEventListener("keydown", (e) => {
  if (e.code === "Escape" && game && (!game.done || replaying))
    setPause(!paused);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game && (!game.done || replaying)) setPause(true);
});
function fit() {
  resize(quality);
  const ratio = Math.min(quality, devicePixelRatio);
  for (const c of [ground, overlay]) {
    c.canvas.width = innerWidth * ratio;
    c.canvas.height = innerHeight * ratio;
  }
}
addEventListener("resize", () => {
  fit();
  if (game && paused) render(replaying ? highlight!.game : game, 0);
});
fit();
async function start() {
  audio.unlock();
  const btn = $("start") as HTMLButtonElement;
  btn.disabled = true;
  btn.textContent = "Loading district…";
  const settings = { size, hero };
  $("setup").inert = true;
  const q = new Royale({
    ...settings,
    seed: crypto.getRandomValues(new Uint32Array(1))[0],
  });
  try {
    if (!game || game.map.size !== size) plate = await district(q.map);
    await Promise.all(
      q.fighters.map(async (a) => {
        const key = a.hero + (a.id >= 5 ? 5 : 0);
        if (!models.has(key)) models.set(key, await actor(key));
      }),
    );
  } catch {
    $("setup").inert = false;
    btn.disabled = false;
    btn.textContent = "Retry loading";
    return;
  }
  director = new Director();
  cinema = new Cinema();
  highlight = undefined;
  replayControls(false);
  $("setup").inert = false;
  game = q;
  follow = manual;
  speed = 1;
  $("speed").textContent = "1×";
  $("camera").setAttribute("aria-pressed", String(follow));
  opening = reduced.matches ? 0 : 1.4;
  acc = ending = 0;
  $("controls").inert = false;
  setPause(false);
  $("result").hidden = $("setup").hidden = true;
  $("controls").hidden = $("hud").hidden = false;
  $("hud").dataset.size = String(size);
  $("left").replaceChildren();
  $("right").replaceChildren();
  for (const a of q.fighters) {
    $(a.id < size / 2 ? "left" : "right").insertAdjacentHTML(
      "beforeend",
      `<div class="row" id="r${a.id}" style="--ink:${inks[a.id]}">${face(a.hero)}<div>${!a.id ? "★ " : ""}${a.name}${size === 4 ? "<span></span>" : ""}<i><b></b></i>${size === 4 ? "<u></u>" : ""}</div></div>`,
    );
  }
  if (!manual) $("pauseGame").focus({ preventScroll: true });
  audio.announce("fight");
}
$("start").onclick = start;
function finish(q: Royale) {
  replayControls(false);
  highlight = undefined;
  setPause(false);
  $("call").hidden = true;
  $("controls").hidden = $("hud").hidden = true;
  $("notice").textContent = "";
  const win = q.ranking[0];
  $("result").innerHTML =
    `<small>NEON DISTRICT &nbsp; / &nbsp; FINAL</small><h2>${q.draw ? "Draw" : win.name + " wins"}</h2>
 <table><thead><tr><th>#</th><th>Fighter</th><th>KO</th><th>Damage</th></tr></thead><tbody>${q.ranking.map((a, i) => `<tr style="color:${inks[a.id]}"><td>${q.draw && a.out === win.out && a.hp === win.hp && (a.out !== Infinity || a.dealt === win.dealt) ? 1 : i + 1}</td><td>${face(a.hero)} ${a.name}${!a.id ? " ★" : ""}</td><td>${a.kills}</td><td>${Math.round(a.dealt)}</td></tr>`).join("")}</tbody></table>
 <button class="cta" id="again">Rematch</button><button id="change">Change fighters</button><a href="/?home">Mode select</a>`;
  $("result").hidden = false;
  $("again").onclick = start;
  $("again").focus();
  $("change").onclick = () => {
    game = undefined;
    $("result").hidden = true;
    $("setup").hidden = false;
    for (const { model } of models.values()) model.enabled = false;
    for (const c of [ground, overlay])
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    $("start").removeAttribute("disabled");
    $("start").textContent = "Start battle ›";
    $("start").focus();
  };
  if (!q.draw) audio.announce("win");
}
const yaw = new Quat();
function render(q: Royale, delta: number) {
  const w = innerWidth,
    h = innerHeight,
    m = q.map,
    live = q.alive;
  const playing = manual && !replaying && !q.done && !!q.fighters[0].hp;
  $("manual").hidden = !playing || paused;
  if (playing) {
    const energy = Math.floor(q.fighters[0].energy);
    const label = energy >= 100 ? "ULT" : energy + "%";
    if ($("ult").lastElementChild!.textContent !== label) {
      $("ult").lastElementChild!.textContent = label;
      $("ult").classList.toggle("ready", energy >= 100);
    }
  }
  const top = $("hud").offsetHeight + 12,
    bottom =
      $("controls").offsetHeight +
      10 +
      (playing && w <= h ? $("manual").offsetHeight : 0);
  const available = Math.max(100, h - top - bottom);
  const anchor = q.fighters[0].hp ? q.fighters[0] : live[0];
  const shot = replaying ? highlight!.beat : cinema.shot;
  const focus = replaying
    ? shot
    : !playing && !follow && !reduced.matches && !q.done
      ? shot
      : undefined;
  const frame = director.frame(
    q,
    w / available,
    follow,
    delta,
    reduced.matches,
    opening,
    focus,
  );
  const shake = !replaying && !reduced.matches ? cinema.shake : 0;
  const view = frame.view,
    cx = frame.x + shake * Math.sin(shake * 195),
    cy = frame.y + shake * 0.55 * Math.cos(shake * 216);
  const banner = $("call");
  banner.hidden = !shot || paused || !!opening || (q.done && !replaying);
  if (shot && !banner.hidden) {
    const fighter = q.fighters[shot.by];
    const title = (replaying ? "REPLAY" : "ULTIMATE") + "  /  " + fighter.name;
    if (
      banner.firstElementChild!.textContent !== title ||
      banner.lastElementChild!.textContent !== shot.label
    ) {
      banner.firstElementChild!.textContent = title;
      banner.lastElementChild!.textContent = shot.label;
      banner.style.setProperty("--accent", styles[fighter.hero].color);
    }
  }
  const label = replaying
    ? "◆ REPLAY"
    : manual && !q.fighters[0].hp
      ? "OUT · WATCHING"
      : follow && anchor && live.length > 2
        ? "◉ " + anchor.name
        : "● LIVE";
  if (!paused && $("live").textContent !== label) $("live").textContent = label;
  const unit = w / view,
    center = cy + (bottom - top) / 2 / unit;
  cam.camera!.orthoHeight = h / unit / 2;
  cam.setPosition(cx, 80 * pitch - center * up, 80 * up + center * pitch);
  cam.lookAt(cx, -center * up, center * pitch);
  for (const c of [ground, overlay]) {
    c.resetTransform();
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    const scale = c.canvas.width / view;
    c.setTransform(
      scale,
      0,
      0,
      scale,
      c.canvas.width / 2 - cx * scale,
      c.canvas.height / 2 - center * scale,
    );
  }
  const c = ground,
    o = overlay;
  c.drawImage(plate.canvas, plate.x, plate.y, plate.w, plate.h);
  // The renderer composites fighters in front. Fade foreground details locally
  // where a lower path projects onto an elevated surface.
  for (const a of live) {
    if (!a.ground) continue;
    const foot = project(a.z, a.y);
    if (
      m.decks.some(
        (d) =>
          d.y > a.y &&
          d.tiles.some(
            (t) =>
              Math.abs(t.x - a.x) < 1.3 &&
              Math.abs(project(t.z, t.y) - foot + 1.7) < 1.7,
          ),
      )
    ) {
      aura(c, a.x, foot - 1.6, 3.1, "#11082ae6");
    }
  }
  for (const t of m.pads)
    pad(c, t.x, project(t.z, t.y), reduced.matches ? 0 : q.elapsed);
  for (const { tile: t, hp } of m.crates)
    if (hp) crate(c, t.x, project(t.z, t.y));
  for (const item of q.items)
    if (!item.next) {
      const { x, z, y } = item.tile,
        v = project(z, y),
        col = ["#60ff53", "#ffca22", "#36caff", "#ff58d4"][item.kind];
      aura(c, x, v, 2.5, col + "98");
      c.textAlign = "center";
      c.fillStyle = col;
      c.font = "bold 1.65px sans-serif";
      c.shadowBlur = 12;
      c.shadowColor = col;
      const hover = reduced.matches
        ? 0
        : 0.1 * Math.sin(q.elapsed * 4 + item.kind);
      c.fillText(["✚", "ϟ", "⬡", "»"][item.kind], x, v - 0.44 + hover);
      c.shadowBlur = 0;
      c.beginPath();
      c.ellipse(x, v, 0.95, 0.33, 0, 0, 7);
      c.strokeStyle = col;
      c.lineWidth = 0.12;
      c.stroke();
      c.save();
      c.translate(x, v + 0.65);
      c.scale(0.45, 1.5);
      aura(c, 0, 0, 1.4, col + "77");
      c.restore();
    }
  if (isFinite(q.zone)) {
    c.fillStyle = "#ff225037";
    c.beginPath();
    c.rect(-80, -80, 160, 160);
    c.ellipse(0, 0, q.radius, q.radius * pitch, 0, 0, 7);
    c.fill("evenodd");
    c.beginPath();
    c.ellipse(0, 0, q.radius, q.radius * pitch, 0, 0, 7);
    c.strokeStyle = "#ff805b";
    c.lineWidth = 0.15;
    c.stroke();
  }
  for (const a of q.fighters) {
    const actor = models.get(a.hero + (a.id >= 5 ? 5 : 0))!;
    const { model, pose } = actor;
    model.enabled = a.hp > 0;
    const row = $("r" + a.id);
    row.style.opacity = a.hp ? "1" : ".37";
    row.querySelector("b")!.style.width = (a.hp / rules.hp) * 100 + "%";
    if (size === 4) {
      row.querySelector("u")!.style.width = a.energy + "%";
      const pct = Math.ceil((a.hp / rules.hp) * 100) + "%";
      const hp = row.querySelector("span")!;
      if (hp.textContent !== pct) hp.textContent = pct;
    }
    if (!a.hp) continue;
    const v = project(a.z, a.y),
      ink = inks[a.id];
    const shadowY =
      a.edge && !a.ground
        ? project(a.z, a.tile.y + (a.edge.to.y - a.tile.y) * a.progress)
        : a.leap > 0
          ? project(a.z, a.tile.y)
          : v;
    c.beginPath();
    c.ellipse(a.x, shadowY, 1.4, 0.47, 0, 0, 7);
    c.fillStyle = "#020017ae";
    c.fill();
    c.save();
    c.translate(a.x, shadowY);
    c.scale(1, 0.32);
    aura(c, 0, 0, 2.25, ink + "59");
    c.restore();
    if (a.vx > 0 && (a.boost > 0 || a.vx > 4)) {
      const dx = Math.sin(a.heading),
        dy = Math.cos(a.heading) * pitch;
      for (const s of [-0.3, 0, 0.3])
        line(
          c,
          a.x + s,
          v - 0.35,
          a.x - 2.4 * dx + s,
          v - 0.35 - 2.4 * dy,
          ink + "a0",
          0.065,
          6,
        );
    }
    if (a.warn || a.shield > 0) {
      const t = a.warn ?? a;
      o.beginPath();
      o.ellipse(t.x, project(t.z, t.y), 2.45, 1.8, 0, 0, 7);
      o.strokeStyle = a.warn ? "#ff542f" : "#36edff";
      o.lineWidth = 0.12;
      o.stroke();
    }
    pose(a);
    const reach = actor.accent(a, reduced.matches);
    model.setPosition(
      a.x + Math.sin(a.heading) * reach,
      model.getPosition().y,
      a.z + Math.cos(a.heading) * reach,
    );
    const target = a.hitAt >= 0 ? a.victim : a.target;
    const facing =
      !a.edge &&
      target?.hp &&
      (!playing || a.id !== 0 || a.guard || a.punch >= 0 || a.storm >= 0)
        ? Math.atan2(target.x - a.x, target.z - a.z)
        : a.heading;
    const champion = !replaying && a.result > 0 && ending > 0.15;
    const diff =
      (champion ? 0.2 : opening > 0 ? -Math.sign(a.x) * 0.78 : facing) -
      actor.angle;
    actor.angle +=
      Math.atan2(Math.sin(diff), Math.cos(diff)) *
      (opening > 0.6 || (champion && reduced.matches)
        ? 1
        : 1 - Math.exp(-delta * (champion ? 6 : 16)));
    const angle = (actor.angle * 180) / Math.PI;
    model.setRotation(
      yaw.setFromEulerAngles(0, angle - 48, 0).mul(model.getRotation()),
    );
    rimLight(model, a.hurt > 0 ? 0.95 : 0.24 + Math.max(0, reach) * 0.46);
    const powerColor = styles[a.hero].color;
    if (reach > 0.12)
      slash(
        o,
        a.x,
        v - 1.38,
        a.heading,
        reach,
        powerColor,
        a.cadence === 2 || a.storm >= 0,
      );
    if (a.windup > 0 && a.storm >= 0) {
      const charge = 1 - Math.min(1, a.windup / 0.65);
      if (!reduced.matches) vortex(c, a.x, v, charge, a.hero, powerColor);
      aura(o, a.x, v - 1.6, 2.2, powerColor + "66");
      o.strokeStyle = ink;
      o.lineWidth = 0.08;
      o.beginPath();
      o.arc(
        a.x,
        v - 1.6,
        2.3 - 0.55 * charge,
        -Math.PI * 0.5,
        Math.PI * (charge * 2 - 0.5),
      );
      o.stroke();
    }
    const sy = v - 3.93;
    o.fillStyle = ink;
    o.strokeStyle = "#130928";
    o.lineWidth = 0.09;
    o.beginPath();
    o.moveTo(a.x, sy);
    o.lineTo(a.x - 0.48, sy - 0.75);
    o.lineTo(a.x + 0.48, sy - 0.75);
    o.closePath();
    o.fill();
    o.stroke();
    if (a.id >= 5) {
      o.fillStyle = "#160930";
      o.textAlign = "center";
      o.font = "bold .54px sans-serif";
      o.fillText("II", a.x, sy - 0.33);
    }
    if (!a.id) {
      o.textAlign = "center";
      o.font = "bold 1.1px sans-serif";
      o.fillStyle = "white";
      o.fillText("★", a.x, sy - 0.86);
    }
  }
  for (const e of q.effects) {
    if (e.type === "power") {
      signature(
        o,
        e,
        styles.findIndex((s) => s.color === e.color),
        reduced.matches,
      );
    }
    if (["block", "miss", "dodge", "dash", "charge"].includes(e.type)) {
      if (e.type !== "charge" && e.type !== "dash") {
        o.save();
        o.textAlign = "center";
        o.fillStyle = e.color;
        o.shadowColor = "#090322";
        o.shadowBlur = 5;
        o.font = "bold .72px sans-serif";
        o.globalAlpha = Math.min(1, (0.55 - e.age) * 4);
        o.fillText(
          e.type === "block" ? "BLOCK" : "DODGE",
          e.x,
          project(e.z, e.y) - 2.8 - (reduced.matches ? 0 : e.age * 1.5),
        );
        o.restore();
      }
    } else impact(o, e, reduced.matches);
  }
  if (!reduced.matches)
    for (let i = 0; i < 90; i++) {
      const x = ((i * 13.21) % 42) - 21,
        y = ((i * 33.42 + q.elapsed * 26) % 66) - 33;
      line(o, x, y, x - 0.08, y + 0.7, "#c8ccff47", 0.025);
    }
  const t = Math.ceil(q.time);
  $("time").textContent =
    "0" + Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
  $("alive").textContent = live.length + " ALIVE";
  const notice = paused
    ? "PAUSED"
    : opening > 0.65
      ? "ROOFTOP ROYALE"
      : !replaying && q.elapsed - q.zone < rules.warning && isFinite(q.zone)
        ? "ZONE CLOSING"
        : "";
  if ($("notice").textContent !== notice) $("notice").textContent = notice;
  light(0.83);
}
app.on("update", (delta: number) => {
  const q = game;
  if (!q || !$("result").hidden) return;
  if (paused) return;
  if (delta > 1 / 30) slow++;
  else slow = Math.max(0, slow - 1);
  if (slow > 45 && quality > 1) {
    quality -= 0.5;
    slow = 0;
    fit();
  }
  if (replaying && highlight) {
    if (reduced.matches || highlight.advance(Math.min(delta, 0.08))) {
      finish(q);
      return;
    }
    render(highlight.game, delta);
    return;
  }
  const rate = cinema.advance(delta, reduced.matches);
  if (q.done) {
    $("controls").inert = true;
    if (!highlight && q.best && !reduced.matches) highlight = new Highlight(q);
    highlight?.seek(240);
    if (!rate) {
      render(q, delta);
      return;
    }
    ending += delta;
    // Keep the presentation running after the last fixed simulation tick.
    q.effects = q.effects.filter((e) => (e.age += delta) < 0.55);
    for (const a of q.alive) {
      a.vx = 0;
      a.windup = 0;
      a.hurt = Math.max(0, a.hurt - delta);
      if (a.punch >= 0 && (a.punch += delta) >= a.strikeLength) a.punch = -1;
      if (a.storm >= 0 && (a.storm += delta) >= 1.41) a.storm = -1;
      if (!reduced.matches) a.t += delta;
    }
    if (ending > 1.9) {
      if (highlight?.ready && !reduced.matches) {
        replayControls(true);
        director = new Director();
        render(highlight.game, 0);
      } else finish(q);
      return;
    }
  } else if (opening > 0) opening = Math.max(0, opening - delta);
  else {
    acc += Math.min(0.2, delta) * speed * rate;
    while (acc >= dt && !q.done) {
      q.tick(manual ? padInput.read() : undefined);
      const previousShot = cinema.shot;
      cinema.observe(q, reduced.matches, follow && !!q.fighters[0].hp);
      if (cinema.shot && cinema.shot !== previousShot)
        audio.cue(q.fighters[cinema.shot.by].hero, 0);
      acc -= dt;
      for (const e of q.effects)
        if (!e.age) {
          if (e.type === "ko") audio.announce("ko");
          else if (e.type === "pickup") audio.pickup(0);
          else if (e.type === "block") audio.play("block");
          else if (e.type === "dash" || e.type === "dodge") audio.play("swing");
          else if (e.type === "power") audio.play("heavy");
          else if (e.type === "hit") audio.play("hit");
        }
      if (cinema.stop) {
        acc = 0;
        break;
      }
    }
  }
  render(q, delta);
});
app.start();
