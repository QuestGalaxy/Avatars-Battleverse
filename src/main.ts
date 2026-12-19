import { elements } from "./elements";
import { fragmentMesh } from "./fragmentMesh";
import { battleGear } from "./battleGear";
import { combatFX } from "./combatFX";
import { worldFX } from "./worldFX";
import { districtFX } from "./districtFX";
import "./district.css";
import { prepareStreetKit } from "./streetkit";
import { Entity } from "playcanvas";
import { buildRooftop, classicKit } from "./rooftop";
import { sockets } from "./scenery";
import {
  district as getDistrict,
  districts,
  isDistrict,
  firstDistrict,
} from "./worlds";
import { nearby } from "./cargo";
import { division } from "./league";
import { stickVector } from "./stick";
import { prepareDistrict, buildDistrict } from "./district";
import { frameParty, frameBattle, labelY } from "./framing";
import {
  routes,
  preview as mapPreview,
  controls,
  recap,
  sizes,
} from "./tactics";
import "./seven.css";
import { radar } from "./radar";
import { relicMotion } from "./relicMotion";
import { Network, battleOrigin } from "./network";
const network = new Network();
import { career, collection, reward } from "./mastery";
import { relics, traits } from "./mayhem";
import { Brawl, rules, lineup, type Settings } from "./brawl";
import { Lab } from "./lab";

import { Replay } from "./replay";
let replay: Replay | undefined;
import { Stage, hints, models as stageModels } from "./stage";
import { techniques } from "./schools";
import * as sequence from "./cinema";
let lead = false;
import { bank } from "./baked";
import "./style.css";

import { Duel, styles } from "./duel";
import "./lobby.css";
import "./title.css";
import { title, prepareTitle, leaveTitle } from "./title";
import "./combat.css";
import "./tour.css";
import "./lab.css";
import * as story from "./story";
import "./brawl.css";
import "./station.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./championship.css";
import "./celestial.css";
import {
  setupGuide,
  guideFrame,
  startGuide,
  clearKeys,
  observe,
  learning,
} from "./guide";
import { station, prefs, vibrate } from "./station";
import { releaseSeat, standings, type Party } from "./party";

import { drawTraits } from "./traits";
import { finisher } from "./finisher";
import { highlight, costume, skyLight, flashLight } from "./render";
import { progress, bracket, worlds, stages, route } from "./arcade";
import { prepareOffline, full, notify } from "./display";
import { app, cam, load, resize, light, canvas, shadow } from "./render";
import { rig } from "./pose";
import { Sim, clamp, step, platforms, smooth } from "./sim";
import { effects, flourish, lobbyFX, front } from "./fx";
import * as audio from "./audio";
const $ = <T extends HTMLElement = HTMLElement>(sel: string) =>
  document.querySelector<T>(sel)!;
const inspect = new URLSearchParams(location.search).get("inspect") === "1";
const [hero, drone, arena, podium] = await Promise.all([
  load("volt"),
  load("drone"),
  load("arena"),
  load("podium"),
]);
let pose = rig(hero);
const shadows = [shadow(), shadow()];
shadows.forEach((e) => (e.name = "ContactShadow"));
const hud = $("main"),
  dialog = $<HTMLDialogElement>("#pauseMenu"),
  pad = $("#pad"),
  stats = $("#stats");
const school = new Lab();
const leftGauge = $(".left .gauge"),
  rightGauge = $(".right .gauge");
let g = new Sim(),
  axis = 0,
  finger = -1,
  lag = 0,
  quality = 0;
g.sound = audio.play;
let keys = new Set<string>();
let vertical = 0;
function aim() {
  if (duel)
    duel.player.stick =
      axis ||
      Number(keys.has("KeyD") || keys.has("ArrowRight")) -
        Number(keys.has("KeyA") || keys.has("ArrowLeft"));

  if (duel)
    duel.player.vertical =
      vertical ||
      Number(keys.has("KeyW") || keys.has("ArrowUp")) -
        Number(keys.has("KeyS") || keys.has("ArrowDown"));
}
const move = (n: number, y = 0) => {
  story.analog(n, y);
  vertical = clamp(y, -1, 1);
  axis = clamp(n, -1, 1);
  $("#pad b").style.transform =
    "translate(" + axis * 52 + "%," + -vertical * 52 + "%)";
};
function clear() {
  clearKeys();
  if (duel instanceof Brawl && duel.settings.party) {
    for (const [i] of duel.settings.party.seats.entries()) {
      releaseSeat(duel.fighters[i]);
      duel.brains[i].axis = 0;
    }
  }

  if (duel) duel.player.chargeHeld = duel.player.jumpHeld = false;
  finger = -1;
  move(0);
  keys.clear();
  g.buffer = 0;
  duel?.player.release();
  duel?.player.unpress(false);
}
let sensitivity = 1;
try {
  const saved = localStorage.getItem("stickGain");
  if (saved && ["0", "1", "2"].includes(saved)) sensitivity = Number(saved);
} catch {}
const sensitivityBtn = $("#sensitivity");
function refreshGain() {
  sensitivityBtn.textContent =
    "Sensitivity · " + ["Low", "Normal", "High"][sensitivity];
}
refreshGain();
sensitivityBtn.onclick = () => {
  sensitivity = (sensitivity + 1) % 3;
  refreshGain();
  try {
    localStorage.setItem("stickGain", String(sensitivity));
  } catch {}
};
const avatar = $(".left");
avatar.setAttribute("role", "button");
avatar.setAttribute("aria-label", "Challenge");
avatar.tabIndex = 0;
function taunt() {
  if (
    !duel ||
    intro ||
    sequence.running ||
    duel.winner !== null ||
    !duel.player.free ||
    !g.ground ||
    g.punch >= 0 ||
    g.guard
  )
    return;
  audio.speak("taunt" + duel.player.hero);
  duel.player.perform("tauntLoop", 1);
  duel.player.lock = 0.36;
  g.sound("swing");
}
avatar.onclick = taunt;
avatar.onkeydown = (e) => {
  if (e.code === "Enter") {
    e.preventDefault();
    taunt();
  }
};
function pause() {
  if (dialog.open && $<HTMLButtonElement>("#resume").disabled) return;
  if (inspect || !$("#outcome").hidden || (duel && duel.winner !== null))
    return;
  if (network.battle) {
    for (const button of ["guard", "strike", "jump", "special"])
      network.input(0, 0, "-" + button);
  }
  clear();
  dialog.classList.toggle("withMoves", !!duel);
  $("#moves").hidden = !duel;
  const kit = techniques[choice];
  $("#trait").textContent =
    "⚡ Forward " +
    kit[0] +
    " · ↑ " +
    kit[1] +
    " · ↓ " +
    kit[2] +
    " · Back " +
    kit[3] +
    " · " +
    [
      "Forward + shield after a hit to chase. Forward special with 2 sparks chains faster.",
      "Forward + shield after a hit for armor. Down special at 75% rage powers up.",
      "Air hit → forward + shield to bank. Down special dives and rebounds on hit.",
      "Light hit → forward + shield builds a ledge. Back special turns it into a wall.",
      "Ground hit → forward + shield leaves fire. Back special vents overheat.",
    ][choice];
  if (dialog.open) dialog.close();
  else {
    dialog.showModal();
    $("#resume").focus();
  }
}
type Page = "splash" | "home" | "selectHero" | "fight" | "inspect";
const params = new URLSearchParams(location.search);
let page: Page = inspect
  ? "inspect"
  : params.get("play") === "1"
    ? "fight"
    : params.has("home") || params.has("classic") || params.has("royale")
      ? "home"
      : "splash";
const names = ["volt", "fury", "aero", "ion", "blaze"];
const types = ["Lightning", "Rage", "Wind", "Plasma", "Fire"];
const colors = ["#49faff", "#ff679f", "#ffe379", "#a6f7ff", "#ff9b32"];
let selected = 0;
try {
  selected = Math.max(0, names.indexOf(localStorage.getItem("hero") || ""));
} catch {}
const saves = names.map((_, i) => progress(i));
let choice = selected,
  clock = 0,
  since = 0,
  ticket = 0;
const lobby = $("#lobby"),
  info = $<HTMLDialogElement>("#arenaInfo");
const models = new Map<number, Promise<ReturnType<typeof fighter>>>();
function fighter(model: typeof hero, id: number) {
  model.enabled = false;
  const pose = rig(model),
    gear = battleGear(model, id, app.graphicsDevice);
  return {
    model,
    animate(g: Parameters<typeof pose>[0], inspect = false, angle = 0) {
      pose(g, inspect, angle);
      gear(g, inspect);
    },
  };
}
function getHero(i: number) {
  if (!models.has(i))
    models.set(
      i,
      load(names[i])
        .then((m) => fighter(m, i))
        .catch((e) => {
          models.delete(i);
          throw e;
        }),
    );
  return models.get(i)!;
}
models.set(0, Promise.resolve(fighter(hero, 0)));
let current = await getHero(0),
  partner = current;
const idle = new Sim(),
  sidekick = new Sim();
sidekick.dir = sidekick.face = -1;
let world = 0,
  active = 0,
  arcade = false,
  run = saves[choice],
  intro = 0;
let floor = arena;
let props: ReturnType<typeof classicKit> | undefined;
let fragments: ReturnType<typeof fragmentMesh> | undefined;
let roofs: ReturnType<typeof buildRooftop> | undefined;
let district: ReturnType<typeof buildDistrict> | undefined;
let battleIslands: (typeof hero)[] = [];
let liftNodes: ReturnType<typeof floor.findByName>[] = [];
const floors: Promise<typeof arena>[] = [];
const tour = $<HTMLDialogElement>("#tour");
const meter = document.createElement("em");
$("#special").append(meter);
function dress() {
  costume(current.model, Number(run.skin));
  $("#skin").textContent = run.unlocked
    ? run.skin
      ? "Glacial • Change"
      : "Classic • Change"
    : "★ Arcade skin";
  $("#arcade small").textContent = "Fight " + (run.round + 1) + " / 5";
  $("#pickMode").textContent = selectCup
    ? "Arcade   /   Fight 0" + (run.round + 1) + " of 05"
    : "Duel   /   Fighter select";
  $("#ready span").textContent = selectCup ? "View ladder" : "Fight";
  $(".profile small").textContent = run.unlocked
    ? "Arcade champion"
    : "Arcade  ·  " + (run.round + 1) + " / 5";
}
$("#skin").onclick = () => {
  if (!run.unlocked) {
    notify("Finish Arcade with this hero to unlock the Glacial skin.");
    return;
  }
  run.skin = !run.skin;
  run.save();
  dress();
};
let selectCup = false;
function fighterSelect(cup: boolean, hero = selected) {
  selectCup = cup;
  void choose(hero, "selectHero");
}
$("#arcade").onclick = () => fighterSelect(true);
function showLadder() {
  if (page !== "selectHero" || lobby.getAttribute("aria-busy") === "true")
    return;
  const rivals = bracket(choice);
  $("#cupPlayer").textContent = names[choice] + "   /   " + types[choice];
  $("#roundMark").textContent =
    run.round === 4 ? "Final boss" : "Fight 0" + (run.round + 1) + "  /  05";
  tour.style.setProperty(
    "--venue",
    "url(/" + worlds[route[run.round]] + ".webp)",
  );
  $("#path").innerHTML = rivals
    .map((id, i) => {
      const boss = i === 4;
      const status =
        i === run.round
          ? "Up next"
          : i < run.round
            ? "Cleared"
            : boss
              ? "Final boss"
              : "Rival";
      return `<div aria-current="${i === run.round}" class="${i < run.round ? "cleared" : ""}" style="--tone:${boss ? "#ff5144" : colors[id]};--map:url(/${worlds[route[i]]}.webp)">
       <small>0${i + 1}　/　${status}</small>
       <img alt="" src="/${names[id]}-face.webp">
       <b>${boss ? "Omega" : names[id]}</b><em>${stages[route[i]]}</em>
       <span>${"★".repeat(run.best[i]) + "☆".repeat(3 - run.best[i])}</span>
    </div>`;
    })
    .join("");
  $("#prize").textContent =
    (run.unlocked
      ? "Glacial skin unlocked"
      : "Win all 5 fights for the Glacial skin") +
    "   ·   " +
    run.best.reduce((a, b) => a + b, 0) +
    "/15 ★";
  $("#advance").textContent =
    "Fight " + (run.round === 4 ? "Omega" : names[rivals[run.round]]) + "   ›";
  tour.showModal();
  $("#advance").focus();
}
$("#exitCup").onclick = () => tour.close();
$("#advance").onclick = () => {
  tour.close();
  void battle(false, true);
};
let live = true;
try {
  live = localStorage.getItem("dynamic") !== "off";
} catch {}
$("#hazards").onclick = () => {
  live = !live;
  try {
    localStorage.setItem("dynamic", live ? "on" : "off");
  } catch {}
  selectWorld(world);
};
function selectWorld(i: number) {
  $("#hazards").setAttribute("aria-pressed", String(live));
  $("#hazards").textContent = live ? "⚡ Dynamic" : "Competitive";
  $("#arenaHint").textContent = live
    ? hints[i]
    : "Fixed platforms • Hazards off";

  world = i;
  $("#stageName").textContent = stages[i].toUpperCase();
  Array.from($("#worlds").children).forEach((el, j) =>
    el.setAttribute("aria-pressed", String(j === i)),
  );
}
stages.forEach((name, i) => {
  const b = document.createElement("button");
  b.textContent = name;
  b.style.backgroundImage =
    "linear-gradient(transparent 33%,#0b103aef),url(/" + worlds[i] + ".webp)";
  b.onclick = () => {
    selectWorld(i);
    try {
      localStorage.setItem("world", String(i));
    } catch {}
  };
  $("#worlds").append(b);
});
selectWorld(0);
try {
  const i = Number(localStorage.getItem("world"));
  if (worlds[i]) selectWorld(i);
} catch {}
function skip() {
  intro = 0;
  hud.inert = false;
  $("#intro").hidden = true;
  if (duel) {
    duel.player.beat = duel.cpu.beat = 0;
    duel.player.y = duel.cpu.y = duel.cpu.land = duel.player.land = 0;
  }
}
$("#intro").onclick = skip;
function opening(dt: number) {
  if (!duel) return;
  intro -= dt;
  if (intro <= 0) {
    skip();
    return;
  }
  const vs = intro > 1.86;
  $("#pair").hidden = !vs;
  const word = vs ? "" : ["FIGHT!", "1", "2", "3"][Math.floor(intro / 0.47)];
  if ($("#count").textContent !== word) {
    $("#count").textContent = word;
    audio.count(Number(word) || 0);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      $("#count").animate(
        [
          { transform: "scale(1.65)", opacity: 0.25 },
          { transform: "scale(1)", opacity: 1 },
        ],
        { duration: 210 },
      );
  }
  for (const f of [duel.player, duel.cpu]) {
    if (!vs && intro + dt > 1.86) f.perform("arrival", 0.73);
    const drop = clamp((intro - 1.23 + (f === duel.cpu ? 0.11 : 0)) / 0.48);
    f.y = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : vs
        ? 0
        : [
            drop * drop * 1.6,
            drop * (2 - drop) * 3.4,
            3.1 * smooth(drop),
            0.35 * drop,
            3.6 * drop * drop,
          ][f.hero];
    f.land = Math.max(
      0,
      0.17 - Math.abs(intro - (f === duel.cpu ? 1.12 : 1.23)),
    );
    f.beat = Math.max(0, f.beat - dt);
    f.t += dt;
  }
}
function handleSound(id: number, event: string) {
  if (event === "break") {
    audio.speak("break");
    audio.voice(id, "heavy");
    return;
  }
  if (event === "land") audio.voice(id, "surface" + active);
  if (event === "perfect") {
    audio.speak("counter" + id);
    return;
  }
  audio.voice(id, event);
  if (event === "signature") audio.speak("skill" + id);
  if (event === "ko")
    audio.announce(
      duel &&
        [duel.player, duel.cpu].some((f) => f.hero === id && f.lives === 1)
        ? "last"
        : "ko",
    );
  if (
    ["hit", "heavy", "thunder", "block"].includes(event) &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    if (
      document.documentElement.dataset.input === "pad" &&
      !(duel instanceof Brawl && duel.settings.party)
    )
      vibrate(-2, event === "heavy" ? 1.8 : 0.65);
    else if (document.documentElement.dataset.input === "touch")
      navigator.vibrate?.(
        event === "block"
          ? 8
          : event === "hit"
            ? [9, 18, 8, 11, 14][id]
            : [24, 24, 32],
      );
}
function showPage(next: Page) {
  guideFrame(undefined, false);
  clearBrawl();
  if (echo) echo.model.enabled = false;
  sequence.closeMovie();
  clear();
  skip();
  replay?.close();
  replay = undefined;
  school.close();
  duel = undefined;
  floor.enabled = false;
  flashLight(0, 0);
  skyLight(0);
  $("#outcome").hidden = true;
  lag = 0;
  if (page === "splash" && next !== "splash") leaveTitle();
  page = next;
  since = 0;
  document.body.dataset.page = page;
  lobby.hidden = page === "fight" || inspect;
  for (const id of ["splash", "home", "selectHero"])
    $("#" + id).hidden = page !== id;
  hud.hidden = page !== "fight";
  stats.style.visibility = page === "fight" ? "visible" : "hidden";
  $("#sky").classList.remove("versus");
  $("#sky").style.cssText = "";
  current.model.enabled = true;
  if (partner !== current) partner.model.enabled = page === "home";
  current.model.setLocalScale(1, 1, 1);
  podium.enabled = page === "home" || page === "selectHero";
  arena.enabled = drone.enabled = page === "fight";
  shadows[0].enabled = page === "fight" || podium.enabled;
  shadows[1].enabled = page === "fight" || page === "home";
  $("#restart").hidden = $("#toHome").hidden = page !== "fight";
  $("#resume").textContent = page === "fight" ? "Resume" : "Back";
  $("#pauseMenu h2").textContent =
    page === "fight" ? names[choice].toUpperCase() : "SETTINGS";

  if (page === "home" && document.documentElement.dataset.input !== "touch")
    $("#arcade").focus({ preventScroll: true });
  if (page === "selectHero")
    $("#roster button[aria-pressed=true]")?.focus({ preventScroll: true });
}
async function choose(i: number, next: Page) {
  const mine = ++ticket;
  const name = names[i];
  lobby.setAttribute("aria-busy", "true");
  try {
    const pick = await getHero(i);
    if (mine !== ticket) return;
    current.model.enabled = partner.model.enabled = false;
    current = pick;
    partner = pick;
    choice = i;
    if (next === "selectHero") audio.speak("select" + i);
    run = saves[i];
    dress();
    pose = pick.animate;
    $(".heroTitle span").textContent = name.toUpperCase();
    $("#className").textContent = selectCup
      ? "Ultimate   /   " + styles[i].title
      : types[i] + " · " + styles[i].title;
    $(".powers").hidden = selectCup;
    $("#attributes").hidden = !selectCup;
    $("#attributes").innerHTML = (["speed", "damage", "reach"] as const)
      .map((stat) => {
        const value = styles[i][stat];
        const fill = (value / Math.max(...styles.map((s) => s[stat]))) * 100;
        return `<div>${stat}<b>${value}</b><i style="--value:${fill}%"></i></div>`;
      })
      .join("");

    lobby.style.setProperty("--aura", colors[i]);
    Array.from($("#roster").children).forEach((b, j) =>
      b.setAttribute("aria-pressed", String(i === j)),
    );
    for (const sel of [".profile", ".left"]) {
      $(sel + " span").textContent = name.toUpperCase();
      $<HTMLImageElement>(sel + " img").src = "/" + name + "-face.webp";
    }
    showPage(next);
    if (next === "home" || next === "splash") {
      if (next === "splash") costume(current.model, 0);
      const other = await getHero(i === 1 ? 0 : 1);
      if (mine === ticket && page === next) {
        partner = other;
        costume(partner.model, 0);
        partner.model.enabled = true;
      }
    }
  } catch {
    if (
      mine === ticket &&
      lobby.hidden &&
      !inspect &&
      page === "splash" &&
      i !== 0
    ) {
      selected = 0;
      void choose(0, "splash");
    }
    notify("Could not load the model. Check your connection and try again.");
  } finally {
    if (mine === ticket) lobby.removeAttribute("aria-busy");
  }
}
let duel: Duel | undefined;
let level = 1,
  enemy = -1;
const guard = $<HTMLButtonElement>("#guard");
const enemySelect = $<HTMLSelectElement>("#enemy");
const levels = ["Easy", "Normal", "Hard", "Expert", "Legendary"];
function setLevel(i: number) {
  level = i;

  Array.from($("#difficulty").children).forEach((el, j) =>
    el.setAttribute("aria-pressed", String(i === j)),
  );
  try {
    localStorage.setItem("difficulty", String(i));
  } catch {}
}
try {
  level = clamp(Number(localStorage.getItem("difficulty") ?? 1) || 0, 0, 4);
} catch {}
setLevel(level);
document
  .querySelectorAll<HTMLButtonElement>("#difficulty button")
  .forEach((b, i) => (b.onclick = () => setLevel(i)));
enemySelect.onchange = () => (enemy = Number(enemySelect.value));
function setup() {
  enemySelect.replaceChildren(new Option("Auto", "-1"));
  names.forEach((name, i) => {
    if (i !== choice)
      enemySelect.add(new Option(name.toUpperCase(), String(i)));
  });
  if (enemy === choice) enemy = -1;
  enemySelect.value = String(enemy);
  info.showModal();
}
function startRound(foe = -1, cinematic = false) {
  sequence.closeMovie();
  skip();
  $("#arcRound").hidden = !arcade;
  $("#arcRound").textContent = arcade
    ? run.round === 4
      ? "FINAL BOSS"
      : "ARCADE   /   0" + (run.round + 1)
    : "";
  const rank = arcade ? [0, 0, 1, 2, 2][run.round] : level;
  const boss = arcade && run.round === 4;
  const title = boss ? "OMEGA" : names[foe]?.toUpperCase();
  skyLight(active);
  arena.enabled = false;
  floor.enabled = true;
  $("#sky").style.backgroundImage = "url(/" + worlds[active] + ".webp)";
  duel = foe < 0 ? undefined : new Duel(choice, foe, rank);
  if (duel) {
    duel.stage = new Stage(active, school.active ? false : live);
    if (school.active) {
      lag = 0;
      clear();
      school.attach(duel, () => startRound(foe));
    }
  }
  replay =
    duel && !school.active
      ? new Replay(
          duel,
          [current.model, partner.model],
          [
            ...(liftNodes.filter((n) => !!n) as NonNullable<
              (typeof liftNodes)[number]
            >[]),
            ...shadows,
          ],
        )
      : undefined;
  $("#outcome").hidden = true;
  hud.hidden = false;
  hud.classList.toggle("duel", !!duel);
  guard.hidden = !duel;
  $("#callout").hidden = true;
  hud.classList.remove("edgeLeft", "edgeRight");
  $("#dots").textContent = $(".right i").textContent = "";
  $("#dots").style.cssText = $(".right i").style.cssText = "";
  startGuide(choice, !!duel && !school.active && !arcade);
  g = duel?.player ?? new Sim();
  g.hero = choice;
  g.sound = audio.play;
  if (duel) {
    duel.cpu.sound = (event) => handleSound(foe, event);
    duel.player.sound = (event) => handleSound(choice, event);
    costume(partner.model, boss ? 2 : 0);
    if (arcade) {
      duel.decision = 0.83 - 0.134 * run.round;
      duel.powerDelay = 6 - run.round;
    }
    if (boss) {
      duel.cpu.lives = 4;
      duel.cpu.boss = true;
    }
    if (cinematic) {
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        for (const f of [duel.player, duel.cpu])
          f.perform(
            f.rival.hero === f.hero ? "duelCall" : "rival" + f.rival.hero,
            1.42,
          );
      intro = 3.28;
      $("#intro").hidden = $("#pair").hidden = false;
      $("#count").textContent = "";
      $("#track").textContent = stages[active] + "  • Tap to skip";
      document.body.style.setProperty("--leftAura", styles[choice].color);
      document.body.style.setProperty(
        "--rightAura",
        styles[duel.cpu.hero].color,
      );
      $("#pair").innerHTML =
        "<b>" +
        names[choice].toUpperCase() +
        "<small>" +
        styles[choice].title +
        "</small></b><i>VS</i><b>" +
        title +
        "<small>" +
        styles[duel.cpu.hero].title +
        "</small></b>";
      hud.inert = true;
    }
    current.model.setLocalScale(1, 1, 1);
    partner.model.setLocalScale(1, 1, 1);
    partner.model.enabled = true;
  }
  drone.enabled = !duel;
  $(".right span").textContent = foe < 0 ? "DRONE" : title;
  $<HTMLImageElement>(".right img").src =
    foe < 0 ? "/drone.webp" : "/" + names[foe] + "-face.webp";
  $(".right img").style.filter = boss ? "hue-rotate(-65deg)" : "";
  $("#special").dataset.type = String(choice);
  $("#special").setAttribute("aria-label", styles[choice].title);
  $("#pauseMenu h2").textContent = duel
    ? names[choice].toUpperCase() +
      " · " +
      levels[rank] +
      " · " +
      duel.personality
    : "TRAINING";
}
function getFloor(scene: number) {
  if (!floors[scene])
    floors[scene] = load(stageModels[scene])
      .then((m) => {
        prepareDistrict(m);
        m.enabled = false;
        return m;
      })
      .catch((e) => {
        delete floors[scene];
        throw e;
      });
  return floors[scene];
}
async function battle(
  training = false,
  cup = false,
  demo = false,
  lab = false,
) {
  void full();
  const mine = ++ticket;
  const scene = cup ? route[run.round] : world;
  const foe = cup
    ? bracket(choice)[run.round]
    : training
      ? -1
      : enemy >= 0 && enemy !== choice
        ? enemy
        : choice === 1
          ? 0
          : 1;
  lobby.setAttribute("aria-busy", "true");
  try {
    const bg = new Image();
    bg.src = "/" + worlds[scene] + ".webp";
    const [opponent, map] = await Promise.all([
      training ? null : getHero(foe),
      getFloor(scene),
      bg.decode(),
      training
        ? null
        : Promise.all([sequence.prepare(choice), sequence.prepare(foe)]),
    ]);
    if (mine !== ticket) return;
    selected = choice;
    try {
      localStorage.setItem("hero", names[selected]);
    } catch {}
    audio.play("jump");
    partner.model.enabled = false;
    if (opponent) partner = opponent;
    showPage("fight");
    active = scene;
    floor = training ? arena : map;
    liftNodes = [0, 1, 2, 3].map((i) => floor.findByName("Lift" + i));
    arcade = cup;
    school.active = lab;
    startRound(foe, !lab);
    if (demo && duel) {
      skip();
      duel.player.cd = 0;
      duel.player.special();
    }
  } catch {
    notify("Could not load opponent. Try again.");
  } finally {
    if (mine === ticket) lobby.removeAttribute("aria-busy");
  }
}
function result() {
  if (!duel || !$("#outcome").hidden) return;
  hud.hidden = true;
  $("#outcome").hidden = false;
  $("#ending").textContent =
    levels[level].toUpperCase() +
    "  /  " +
    (duel.time > 0 ? "K.O." : "TIME UP");
  $("#score").textContent =
    duel.winner === 1 ? "VICTORY" : duel.winner === -1 ? "DEFEAT" : "DRAW";
  $("#numbers").textContent =
    duel.player.lives +
    " – " +
    duel.cpu.lives +
    "   •   " +
    duel.player.hits +
    (duel.player.hits === 1 ? " hit" : " hits");
  const won = duel.winner === 1;
  const stars = won ? Math.min(3, duel.player.lives) : 0;
  const points = Math.round(
    duel.player.hits * 90 +
      (3 + Number(duel.cpu.boss) - duel.cpu.lives) * 350 +
      (won ? duel.time * 10 + stars * 300 : 0),
  );
  $("#numbers").textContent +=
    "\n" + points + " points   " + "★".repeat(stars) + "☆".repeat(3 - stars);
  $("#again").textContent = "REMATCH";
  if (arcade) {
    $("#ending").textContent = "ARCADE  •  " + (run.round + 1) + " / 5";
    if (won) {
      const first = !run.unlocked;
      if (!run.win(stars))
        notify("Progress will only be saved for this session.");
      $("#again").textContent = run.round ? "NEXT MATCH" : "VIEW LADDER";
      if (!run.round)
        $("#ending").textContent = first ? "GLACIAL SKIN UNLOCKED" : "CHAMPION";
    }
  }
  $("#again").focus();
  if (duel.winner) audio.announce(duel.winner === 1 ? "win" : "lose");
  audio.play(duel.winner === 1 ? "victory" : "heavy");
}
$("#again").onclick = () => {
  if (duel instanceof Brawl) {
    if (duel.settings.humans) {
      $("#outcome").hidden = true;
      return home();
    }
    if (duel.settings.party?.cup) {
      const party = duel.settings.party;
      if (party.round >= 3) {
        party.points.fill(0);
        party.round = 1;
      } else party.round++;
      return startBrawl(duel.settings);
    }
    if (duel.cup) {
      const q = duel;
      const round = q.nextRound ? (q.settings.round ?? 0) + 1 : 0;
      const next = {
        ...q.settings,
        round,
        draw: q.nextRound ? q.advanceDraw() : undefined,
      };
      const id = lineup(next)[1];
      void getHero(id).then((model) => {
        if (duel === q) {
          partner.model.enabled = false;
          partner = squad[1] = model;
          startBrawl(next);
        }
      });
      return;
    }
    return startBrawl(duel.settings);
  }
  if (duel) {
    clear();
    if (arcade && duel.winner === 1) {
      selectCup = true;
      void choose(selected, "selectHero").then(showLadder);
    } else startRound(duel.cpu.hero);
  }
};
$("#leave").onclick = () => {
  $("#outcome").hidden = true;
  home();
};
guard.onpointerdown = (e) => {
  guard.setPointerCapture(e.pointerId);
  duel?.player.defend(axis);
};
guard.onlostpointercapture =
  guard.onpointerup =
  guard.onpointercancel =
    () => duel?.player.release();
function home() {
  void choose(selected, "home");
}
$("#enter").onclick = () => {
  void full(true, false);
  audio.play("jump");
  const invite = new URLSearchParams(location.search).get("room");
  if (
    (invite && /^[A-F0-9]{8}$/.test(invite)) ||
    params.get("online") === "1"
  ) {
    void choose(selected, "home").then(() => {
      $("#brawl").click();
      toggleWire(true);
      $<HTMLInputElement>("#invite").value = invite ?? "";
      history.replaceState(null, "", location.pathname);
    });
  } else home();
};
const match = $<HTMLDialogElement>("#match");
const form = $<HTMLFormElement>("#matchForm");
const board = $("#board"),
  signal = $("#signal");
const radio = (name: string, i: number, text: string, checked = false) =>
  `<label><input type="radio" name="${name}" value="${i}" ${checked ? "checked" : ""}><span>${text}</span></label>`;
$("#rules").insertAdjacentHTML(
  "beforeend",
  rules.map((r, i) => radio("rules", i, r, i === 0)).join(""),
);
$("#rosterSize").insertAdjacentHTML(
  "beforeend",
  Array.from({ length: 7 }, (_, i) =>
    radio("count", i + 2, String(i + 2), i === 2),
  ).join(""),
);
$("#pickHero").insertAdjacentHTML(
  "beforeend",
  names
    .map((n, i) =>
      radio("hero", i, `<img src="/${n}-face.webp" alt="">${n.toUpperCase()}`),
    )
    .join(""),
);
form
  .querySelectorAll<HTMLElement>("#pickHero span")
  .forEach((e, i) => e.style.setProperty("--tone", colors[i] + "98"));
$("#pickArena").insertAdjacentHTML(
  "beforeend",
  [...stages, ...districts.map((w, i) => (i === 2 ? w.name + " 3D" : w.name))]
    .map((n, i) => radio("arena", i, n))
    .join(""),
);
form
  .querySelectorAll<HTMLElement>("#pickArena span")
  .forEach((e, i) =>
    e.style.setProperty(
      "--art",
      `url(/${isDistrict(i) ? getDistrict(i).backdrop : worlds[i]}.webp)`,
    ),
  );
const selectedOption = (name: string) =>
  Number($<HTMLInputElement>(`#match input[name="${name}"]:checked`).value);
$("#collection").onclick = () =>
  collection($<HTMLDialogElement>("#career"), names);
let relicModel: typeof hero | undefined;
const equipped = new Map<number, { node: typeof hero; kind: number }>();
function dropGear() {
  for (const e of equipped.values()) e.node.destroy();
  equipped.clear();
}
let relicBank: (typeof hero)[] = [];
const showroom = matchMedia(
  "(min-width:1150px) and (min-aspect-ratio: 8/5) and (min-height:560px)",
);
const displayPose = new Sim();
let displayActor: typeof current | undefined,
  requested = -1,
  previewTime = 0;
function stopPreview() {
  requested = -1;
  if (!displayActor) return;
  displayActor.model.enabled = false;
  displayActor = undefined;
  current.model.enabled = partner.model.enabled = true;
  shadows[1].enabled = true;
  $("#sky").style.backgroundImage = "";
  $("#previewHero").hidden = true;
}
function previewHero(id: number) {
  if (!showroom.matches || !match.open || requested === id) return;
  requested = id;
  void getHero(id)
    .then((actor) => {
      if (!match.open || requested !== id) return;
      if (displayActor) displayActor.model.enabled = false;
      displayActor = actor;
      displayPose.hero = id;
      previewTime = 0;
      $("#previewHero").textContent =
        names[id].toUpperCase() + " · " + types[id];
      $("#previewHero").hidden = false;
    })
    .catch(() => {
      requested = -1;
    });
}
function scenery(id: number) {
  if (showroom.matches && match.open)
    $("#sky").style.backgroundImage =
      "url(/" +
      (isDistrict(id)
          ? getDistrict(id).backdrop
          : worlds[id]) +
      ".webp)";
}
for (const name of ["hero", "arena"]) {
  const update = (id: number) =>
    name === "hero" ? previewHero(id) : scenery(id);
  const row = $(name === "hero" ? "#pickHero" : "#pickArena");
  for (const el of row.querySelectorAll<HTMLInputElement>("input")) {
    el.onfocus = el.onpointerenter = () => update(+el.value);
    el.onchange = () => update(+el.value);
  }
  row.onpointerleave = () => update(selectedOption(name));
}
function displayMatch(dt: number) {
  if (!showroom.matches) {
    stopPreview();
    return;
  }
  if (requested < 0) {
    previewHero(selectedOption("hero"));
    scenery(selectedOption("arena"));
  }
  if (!displayActor) return;
  const moving = !matchMedia("(prefers-reduced-motion:reduce)").matches;
  if (moving) previewTime += dt;
  const h = 3.72,
    x = -h * (innerWidth / innerHeight) * 0.742;
  current.model.enabled = partner.model.enabled = shadows[1].enabled = false;
  displayActor.model.enabled = true;
  displayActor.model.setLocalScale(1, 1, 1);
  displayPose.t = previewTime;
  displayPose.preview = moving && previewTime < 1.12 ? "taunt" : "";
  displayPose.phase = previewTime / 1.12;
  displayActor.animate(
    displayPose,
    true,
    18 + Math.sin(1.9 * previewTime) * 11,
  );
  displayActor.model.setPosition(x, 0, 0);
  podium.setPosition(x, 0, 0);
  podium.setLocalScale(1, 1, 1);
  shadows[0].setPosition(x, 0.015, 0);
  cam.camera!.orthoHeight = h;
  cam.setEulerAngles(-7, 0, 0);
  cam.setPosition(
    0,
    2.28 + 30 * Math.sin((7 * Math.PI) / 180),
    30 * Math.cos((7 * Math.PI) / 180),
  );
  light(1.23 + 0.23 * Math.sin(previewTime * 4));
  effects(displayPose, 0, 0, h, quality, true);
}

const mapBank = document.createElement("button");
mapBank.type = "button";
mapBank.id = "arenaBank";
$("#pickArena legend").after(mapBank);
mapBank.onclick = () => {
  const id = isDistrict(selectedOption("arena")) ? 0 : firstDistrict;
  $<HTMLInputElement>('#pickArena input[value="' + id + '"]').checked = true;
  showRules();
  scenery(id);
};
function showRules() {
  const arena = selectedOption("arena"),
    iso = isDistrict(arena);
  mapBank.textContent = iso ? "Classic ›" : "3D maps ›";
  $("#pickArena")
    .querySelectorAll("label")
    .forEach(
      (el, i) => (el.hidden = iso ? i < firstDistrict : i > firstDistrict),
    );
  const mode = selectedOption("rules");
  let n = selectedOption("count");
  for (const id of ["items", "matchLive"]) {
    const toggle = $<HTMLInputElement>("#" + id);
    toggle.disabled = mode === 3;
    if (mode === 3) {
      if (!toggle.dataset.saved) toggle.dataset.saved = String(toggle.checked);
      toggle.checked = true;
    } else if (toggle.dataset.saved) {
      toggle.checked = toggle.dataset.saved === "true";
      delete toggle.dataset.saved;
    }
  }
  if (mode === 8) {
    n = 2;
    $<HTMLInputElement>('[name=count][value="2"]').checked = true;
  }
  if (mode === 1 && (n < 4 || n % 2)) {
    n = Math.max(4, n + 1);
    $<HTMLInputElement>(`#match input[name=count][value="${n}"]`).checked =
      true;
  }
  form
    .querySelectorAll<HTMLInputElement>("[name=count]")
    .forEach(
      (e) =>
        (e.disabled =
          mode === 8 || (mode === 1 && (+e.value < 4 || +e.value % 2 === 1))),
    );
  $("#matchSize").textContent =
    "YOU + " + (n - 1) + (n === 2 ? " BOT" : " BOTS");
  $("#ruleText").textContent = [
    "Two lives each. Knock rivals off the stage to be the last one standing.",
    n / 2 +
      " vs " +
      n / 2 +
      " · You’re on blue. Knock out the red team. Two lives each.",
    "60 seconds · Most KOs wins. Unlimited lives. Self-destructs cost one point.",
    "Catch falling relics. Every arena changes after a warning.",
    "Everyone grows. Heavy hits launch opponents farther.",
    "Hold the golden beacon alone. Most seconds in 60s wins.",
    "One life. Start at 300%. Make the first hit count.",
    "Team up against the giant P2. Take every boss stock.",
    "Eight entrants. Win three consecutive duels for the cup.",
    "Survive endless waves for two minutes. Two lives.",
  ][mode];
  if (!iso && (mode === 3 || $<HTMLInputElement>("#items").checked))
    $("#ruleText").textContent =
      "Items active · Guard + Punch to lift. Aim and punch to throw.";
  if (iso) {
    const events = $<HTMLInputElement>("#matchLive").checked;
    const tip =
      !events && [6, 8, 10].includes(arena)
        ? "Enable Arena Events for hazards."
        : getDistrict(arena).hint;
    $("#ruleText").textContent =
      getDistrict(arena).name + " · " + tip + " Guard + Punch to lift.";
  }
}
const sizeIndex = () => $<HTMLSelectElement>("#arenaSize").selectedIndex;
$("#previewMap").onclick = () =>
  mapPreview(
    selectedOption("arena"),
    selectedOption("count"),
    sizeIndex(),
    $<HTMLInputElement>("#matchLive").checked,
  );
controls();
form.onchange = showRules;
$("#brawl").onclick = () => {
  for (const [name, id] of [
    ["hero", choice],
    ["arena", world],
  ])
    $<HTMLInputElement>(`#match input[name=${name}][value="${id}"]`).checked =
      true;
  $<HTMLSelectElement>("#botSkill").selectedIndex = level;
  $<HTMLInputElement>("#matchLive").checked = live;
  showRules();
  match.showModal();
};
$("#matchBack").onclick = () => match.close();
const onlinePanel = $("#multiplayer");
function toggleWire(open: boolean) {
  network.cancel();
  $("#couch").hidden = open;
  onlinePanel.hidden = !open;
  form.hidden = open;
  $("#wire").textContent = open ? "Local" : "Online";
  if (!open) return;
  $("#networkStatus").textContent = "Connecting…";
  $("#onlineHero").textContent = names[selectedOption("hero")].toUpperCase();
  fetch(battleOrigin + "/ladder")
    .then((r) => r.json())
    .then((rows) => {
      $("#ladder").textContent =
        rows
          .map(
            (p: { name: string; rating: number }) =>
              p.name + " · " + division(p.rating).name + " " + p.rating,
          )
          .join("   /   ") || "No ranked results yet";
      if (!network.socket) $("#networkStatus").textContent = "Server ready";
    })
    .catch(
      () =>
        ($("#networkStatus").textContent =
          "Online requires the Battle server. Local modes remain available."),
    );
}
$("#wire").onclick = () => {
  if (location.hostname === "volt-arena-kappa.vercel.app") {
    location.assign(
      "https://questgalaxy-battleverse.kazimakgul.workers.dev/?online=1",
    );
    return;
  }
  toggleWire(!!onlinePanel.hidden);
};
match.addEventListener("close", () => {
  stopPreview();
  if (!network.battle) toggleWire(false);
});
for (const [id, type] of [
  ["hostRoom", "create"],
  ["ranked", "rank"],
  ["joinRoom", "join"],
]) {
  $("#" + id).onclick = () => {
    const status = (mes: string) => {
      $("#networkStatus").textContent = mes;
      if (network.battle) notify(mes);
    };
    status("Connecting…");
    network.open(
      {
        type,
        count: selectedOption("count"),
        size: sizeIndex(),
        hero: selectedOption("hero"),
        arena: selectedOption("arena"),
        live: $<HTMLInputElement>("#matchLive").checked,
        props: $<HTMLInputElement>("#items").checked,
        teams: selectedOption("rules") === 1,
        code: $<HTMLInputElement>("#invite").value.trim().toUpperCase(),
      },
      status,
      () => form.requestSubmit(),
      () => {
        home();
        notify("Player disconnected");
      },
    );
  };
}
function netInput(action: string) {
  if (!network.battle) return;
  aim();
  network.input(
    network.battle.player.stick,
    network.battle.player.vertical,
    action,
  );
}
for (const key of ["strike", "jump", "guard", "special"]) {
  const el = $("#" + key);
  el.addEventListener(
    "pointerdown",
    (e) => {
      if (!network.battle) return;
      e.stopImmediatePropagation();
      el.setPointerCapture(e.pointerId);
      netInput(key);
    },
    true,
  );
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    el.addEventListener(
      name,
      (e) => {
        if (!network.battle) return;
        e.stopImmediatePropagation();
        if (name !== "lostpointercapture") netInput("-" + key);
      },
      true,
    );
}
const extra = new Map<number, ReturnType<typeof getHero>>();
let squad: Awaited<ReturnType<typeof getHero>>[] = [];
const shade = [...shadows];
const palette = [
  "#4dffff",
  "#ff7197",
  "#ffdf57",
  "#b5f766",
  "#ff944a",
  "#cb9bff",
  "#fff",
  "#ff91ec",
];
let inks: string[] = [],
  focusX = 0,
  focusY = 3,
  focusH = 9,
  previousKickX = 0,
  previousKickY = 0,
  roofPitch = Math.asin(1 / Math.sqrt(3));
let localEntry: { party: Party; count: number; mode: number } | undefined;
const guide = $<HTMLDialogElement>("#guide");
setupGuide(
  () => (match.open ? selectedOption("hero") : choice),
  () => {
    story.resetControls();
    clear();
    if (network.battle)
      for (const key of ["guard", "strike", "jump", "special"])
        network.input(0, 0, "-" + key);
  },
  () => !!network.battle,
);
const poll = station(
  names,
  () => (duel instanceof Brawl ? duel : undefined),
  (x, y) => {
    if (Math.sign(x) !== Math.sign(axis)) duel?.player.flick(Math.sign(x));
    move(x, y);
    aim();
  },
  () => {
    quality = [0, 2, 0, 0][prefs.quality];
    size();
  },
  (party, count, mode) => {
    localEntry = { party, count, mode };
    form.requestSubmit();
    localEntry = undefined;
  },
);
quality = [0, 2, 0, 0][prefs.quality];
for (const name of ["keydown", "keyup"] as const)
  window.addEventListener(
    name,
    (e) => {
      if (!network.battle || dialog.open || guide.open) return;
      const key = (
        {
          KeyQ: "grab",
          KeyT: "taunt",
          KeyJ: "strike",
          Space: "jump",
          KeyL: "guard",
          KeyK: "special",
        } as Record<string, string>
      )[e.code];
      if (key) {
        e.stopImmediatePropagation();
        e.preventDefault();
        if (!e.repeat) netInput((name === "keyup" ? "-" : "") + key);
      }
    },
    true,
  );
form.onsubmit = async (e) => {
  e.preventDefault();
  const s: Settings = network.pending ?? {
    hero: selectedOption("hero"),
    arena: selectedOption("arena"),
    mode: selectedOption("rules"),
    items: $<HTMLInputElement>("#items").checked,
    count: selectedOption("count"),
    size: sizeIndex(),
    live: $<HTMLInputElement>("#matchLive").checked,
    level: $<HTMLSelectElement>("#botSkill").selectedIndex,
  };
  if (localEntry && !network.pending)
    Object.assign(s, localEntry, { hero: localEntry.party.seats[0].hero });
  const button = $<HTMLButtonElement>("#launch");
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = "LOADING…";
  const mine = ++ticket;
  try {
    const ids = lineup(s);
    const [group, map] = await Promise.all([
      Promise.all(
        ids.map((id, i) => {
          const duplicate = ids.slice(0, i).filter((v) => v === id).length;
          if (!duplicate) return getHero(id);
          const key = duplicate * 5 + id;
          if (!extra.has(key))
            extra.set(
              key,
              load(names[id])
                .then((m) => fighter(m, id))
                .catch((err) => {
                  extra.delete(key);
                  throw err;
                }),
            );
          return extra.get(key)!;
        }),
      ),
      isDistrict(s.arena)
        ? prepareStreetKit().then(() => new Entity(getDistrict(s.arena).name))
        : getFloor(s.arena),
      s.count === 2 &&
      !s.humans &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
        ? Promise.all(ids.map((id) => sequence.prepare(id))).catch(() => null)
        : null,
      !isDistrict(s.arena) && (s.props || s.items || s.mode === 3)
        ? prepareStreetKit()
        : null,
      (s.items || s.mode === 3) && !relicModel
        ? load("mayhem").then((m) => {
            relicModel = m;
            m.enabled = false;
            relicBank = Array.from(
              { length: 11 },
              (_, i) => m.findByName("Relic" + i) as typeof hero,
            );
          })
        : null,
    ]);
    if (!match.open || mine !== ticket || (s.humans && network.pending !== s))
      return;
    stopPreview();
    match.close();
    current.model.enabled = partner.model.enabled = false;
    squad = group;
    current = group[0];
    partner = group[1];
    pose = current.animate;
    choice = selected = ids[s.humans ? network.slot : 0];
    run = saves[choice];
    try {
      localStorage.setItem("hero", names[choice]);
    } catch {}
    showPage("fight");
    active = isDistrict(s.arena) ? 1 : s.arena;
    floor = map;
    arcade = false;
    $("#arcRound").hidden = true;
    liftNodes = [0, 1, 2, 3].map((i) => floor.findByName("Lift" + i));
    while (shade.length < s.count) shade.push(shadow());
    startBrawl(s);
  } catch (err) {
    console.error(err);
    $("#ruleText").textContent =
      "Could not load fighters. Check your connection and try again.";
  } finally {
    button.disabled = false;
    button.textContent = "FIGHT ›";
  }
};
function startBrawl(s: Settings) {
  clear();
  skip();
  lag = 0;
  replay?.close();
  replay = undefined;
  dropGear();
  const q = new Brawl(s);

  document.documentElement.classList.toggle("party", !!s.party);
  document.documentElement.classList.toggle("remote", !!s.humans);
  $("#restart").toggleAttribute("disabled", !!s.party?.cup);

  $("#rankChange").textContent = "";
  $("#highlightReplay").hidden = true;
  q.cinematic =
    s.count === 2 &&
    !s.humans &&
    q.fighters.every((f) => sequence.ready(f.hero)) &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let remoteBeat = -1;
  if (s.humans) {
    q.local = network.slot;
    q.player = q.fighters[q.local];
    choice = q.player.hero;
    run = saves[choice];
    network.battle = q;
    network.send({ type: "ready" });
  }
  $("#restart").hidden = !!s.humans;
  $("#restart").style.display = s.humans ? "none" : "";
  if (relicModel) relicModel.enabled = !!q.mayhem;
  duel = q;
  g = q.player;
  $("#outcome").hidden = true;
  drone.enabled = false;
  arena.enabled = false;
  floor.enabled = true;
  if (!roofs) for (const island of battleIslands) island.destroy();
  battleIslands = [];
  district?.destroy();
  district = undefined;
  props?.destroy();
  props = undefined;
  fragments?.destroy();
  previousKickX = previousKickY = 0;
  fragments = fragmentMesh(app, q);
  if (!q.stage!.plan && q.cargo.length) props = classicKit(q, app);
  roofs?.destroy();
  roofs = undefined;
  if (isDistrict(s.arena)) {
    if (!floor.parent) app.root.addChild(floor);
    roofs = buildRooftop(floor, q, app.graphicsDevice);
  } else district = buildDistrict(floor, q.stage!);
  battleIslands =
    roofs?.lifts ??
    q.stage!.lifts.map((l) => {
      const source = liftNodes[l.source] as typeof hero;
      const island = source.clone();
      island.name = "Island";
      source.parent!.addChild(island);
      island.setLocalScale(l.scale, 1, 1);
      source.enabled = false;
      return island;
    });
  skyLight(active);
  $("#sky").style.backgroundImage = "url(/" + worlds[active] + ".webp)";
  if (roofs)
    $("#sky").style.backgroundImage =
      "linear-gradient(#0b092853,#14062236),url(/" +
      getDistrict(s.arena).backdrop +
      ".webp)";
  hud.classList.add("duel", "brawl");
  hud.classList.remove("out", "edgeLeft", "edgeRight");
  hud.hidden = false;
  hud.style.opacity = "1";
  guard.hidden = false;
  $("#callout").hidden = true;
  $("#pauseMenu h2").textContent = rules[s.mode] + " · " + levels[s.level];
  $("#special").dataset.type = String(choice);
  $("#special").setAttribute("aria-label", styles[choice].title);
  focusX = -0.54 * q.width;
  focusY = 3.1;
  focusH = Math.max(
    q.stage!.ceiling * 0.64,
    (10.65 * q.width * innerHeight) / innerWidth,
  );
  inks = q.fighters.map((_, i) => palette[q.side(i)]);
  board.hidden = false;
  board.classList.toggle("odd", !!(s.count % 2));
  board.classList.toggle("headToHead", s.count === 2);
  hud.classList.toggle("district", !!roofs);
  board.classList.toggle("dense", s.count >= 6);
  board.innerHTML = q.fighters
    .map(
      (f, i) =>
        (i === Math.ceil(s.count / 2) ? "<i></i>" : "") +
        (s.count === 2
          ? `<div style="--ink:${inks[i]}"><img alt="" src="/${names[f.hero]}-face.webp"><small>${names[f.hero].toUpperCase()}</small><b></b><span><em></em></span></div>`
          : `<div style="--ink:${inks[i]}"><small>${s.party || i !== q.local ? "P" + (i + 1) : "YOU"}</small><b></b></div>`),
    )
    .join("");
  for (const [i, f] of q.fighters.entries()) {
    if ((s.party && i < s.party.seats.length) || (!s.party && i === q.local)) {
      const tag = board.querySelectorAll(":scope > div")[i];
      const meters = document.createElement("u");
      meters.className = "stockMeters";
      meters.setAttribute("aria-label", "Shield and power recharge");
      tag.append(meters);
    }
    if (s.count > 2) {
      const portrait = new Image();
      portrait.alt = "";
      portrait.src = "/" + names[f.hero] + "-face.webp";
      board.querySelectorAll("div")[i].prepend(portrait);
    }
    const model = squad[i].model;
    highlight(
      model,
      (i === q.local || i < (s.party?.seats.length ?? 0)) && s.count > 2
        ? 1
        : 0,
      !!roofs,
    );
    model.enabled = true;
    model.setLocalScale(1, 1, 1);
    costume(
      model,
      i === q.local
        ? career.skin || Number(run.skin)
        : f.hero === q.player.hero
          ? career.skin === 2
            ? 1
            : 2
          : q.fighters.slice(0, i).some((other) => other.hero === f.hero)
            ? 2
            : 0,
    );
    f.sound = (event) => {
      if (
        ["hit", "heavy", "thunder", "block"].includes(event) &&
        i < (s.party?.seats.length ?? 0)
      )
        vibrate(s.party?.seats[i].device ?? -2, f.contactForce || 0.6);

      if (event === "fight" || event === "win" || event === "lose")
        audio.announce(event);
      else if (i === q.local) {
        if (event === "hit" || event === "heavy" || event === "thunder")
          audio.contact(f.hero, f.action, f.contactForce, f.contactDir);
        handleSound(f.hero, event);
      } else if (
        ["hit", "block", "heavy", "ko", "thunder"].includes(event) &&
        (s.count < 4 ||
          event === "ko" ||
          f.rival === q.player ||
          q.elapsed - remoteBeat > 0.105)
      ) {
        remoteBeat = q.elapsed;
        audio.voice(f.hero, event);
      }
    };
  }
  if (
    (!s.humans || roofs) &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    replay = new Replay(
      q,
      squad.map((m) => m.model),
      [
        ...battleIslands,
        ...(roofs?.boxes ?? props?.boxes ?? []),
        ...(roofs?.moving ?? props?.moving ?? []),
      ],
    );
  startGuide(choice, !s.humans && !s.party, !!roofs);
  $("#versus").innerHTML =
    "<small>" +
    (roofs ? getDistrict(s.arena).name : stages[active]).toUpperCase() +
    " · " +
    sizes[s.size ?? 2].toUpperCase() +
    "</small><div>" +
    q.fighters
      .map(
        (f, i) =>
          (i === Math.ceil(s.count / 2) ? "<b>VS</b>" : "") +
          '<span style="--ink:' +
          inks[i] +
          '"><img src="/' +
          names[f.hero] +
          '-face.webp" alt="">' +
          (s.party
            ? "P" + (i + 1)
            : i === q.local
              ? "YOU"
              : names[f.hero].toUpperCase()) +
          "</span>",
      )
      .join("") +
    "</div>";
  drawBrawl(q, 0);
}
function clearBrawl() {
  document.documentElement.classList.remove("party", "remote");
  $("#restart").toggleAttribute("disabled", false);
  $("#versus").hidden = true;
  $("#recap").textContent = "";
  if (!(duel instanceof Brawl)) return;
  props?.destroy();
  props = undefined;
  fragments?.destroy();
  fragments = undefined;
  sequence.closeMovie();
  dropGear();
  network.cancel();
  $("#restart").hidden = false;
  $("#restart").style.display = "";
  toggleWire(false);
  if (relicModel) relicModel.enabled = false;
  for (const m of squad) {
    highlight(m.model, 0);
    m.model.enabled = false;
    m.model.setLocalScale(1, 1, 1);
  }
  for (const e of shade) e.enabled = false;
  if (!roofs) for (const island of battleIslands) island.destroy();
  if (roofs) {
    roofs.destroy();
    roofs = undefined;
    floor.destroy();
    floor = arena;
  }
  battleIslands = [];
  district?.destroy();
  district = undefined;
  liftNodes.forEach((n) => {
    if (n) n.enabled = true;
  });
  floor.setLocalScale(1, 1, 1);
  hud.classList.remove("brawl", "out", "waiting");
  hud.classList.remove("district");
  board.hidden = signal.hidden = true;
  squad = [];
}
$("#highlightReplay").onclick = () => {
  if (!replay?.canWatch) return;
  replay.watch();
  $("#outcome").hidden = true;
};
function drawBrawl(q: Brawl, dt: number) {
  // Network simulations stop at the result snapshot. Advance presentation only.
  if (q.winner !== null && q.settings.humans) q.finish += dt;
  if (q.winner !== null && replay && !replay.done) {
    if (!replay.started) {
      dropGear();
      replay.capture(0);
    }
    if (replay.show(dt)) {
      if (fragments) fragments.node.enabled = false;
      hud.hidden = true;
      for (const e of shade) e.enabled = false;
      if (relicModel) relicModel.enabled = false;
      return;
    }
  }
  const alive = q.visibleFighters,
    ratio = innerWidth / innerHeight;
  const hero = q.player;
  audio.atmosphere(
    q.elapsed,
    q.serial,
    hero.hero,
    hero.percent,
    hero.lives,
    alive.length,
    q.timed,
  );
  const shared = q.settings.party
    ? q.fighters.slice(0, q.settings.party.seats.length).filter((f) => f.lives)
    : [];
  const follow = hero.lives && !q.countdown;
  const anchor = follow ? hero : (shared[0] ?? alive[0] ?? hero);
  const ratioSafe = Math.max(1.3, ratio);
  const framing = frameParty(
    shared,
    ratio,
    frameBattle(
      anchor,
      alive,
      network.battle ? Math.min(ratio, 16 / 9) : ratio,
    ),
  );
  const strike = alive.find(
    (f) =>
      f.flash >= 0 &&
      f.flash < 0.21 &&
      f.contactForce > 0 &&
      (f === anchor || f.rival === anchor),
  );
  const power =
    anchor.storm > 0 && anchor.storm < 1.1
      ? anchor
      : roofs || alive.length <= 2
        ? alive.find(
            (f) =>
              f.storm > 0 &&
              f.storm < 1.1 &&
              (!roofs || Math.hypot(f.x - anchor.x, f.z - anchor.z) < 10),
          )
        : undefined;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pulse =
    power && !reduced && (roofs || alive.length <= 2)
      ? Math.sin((Math.PI * power.storm) / 1.1)
      : 0;
  const lift =
    strike && !reduced
      ? strike.contactForce * (1 - strike.flash / 0.21) ** 2
      : 0;
  const temple = q.stage!.id === 0;
  const reveal = !reduced ? Math.max(0, (q.countdown - 0.42) / 1.58) ** 2 : 0;
  const rise = temple && !reduced ? q.stage!.sunlight : 0;
  if (temple) app.graphicsDevice.scope.resolve("sunrise").setValue(rise);
  else
    app.graphicsDevice.scope
      .resolve("weather")
      .setValue(
        reduced ? 0 : q.stage!.intensity * (alive.length >= 5 ? 0.57 : 1),
      );
  const h = q.countdown
    ? Math.max(q.stage!.ceiling * 0.64, (10.65 * q.width) / ratioSafe)
    : framing.height +
      rise * 0.62 -
      pulse * clamp(11 - framing.height, 0, 2.35) -
      lift * (alive.length <= 2 ? 0.83 : 0.32);
  const center = q.countdown ? -0.54 * q.width : framing.x;
  const targetY = q.countdown ? (q.stage!.ceiling - 8) * 0.49 : framing.y;
  const blend = 1 - Math.exp(-dt * 7.7);
  // Remove the previous frame's displacement before smoothing. Otherwise
  // hit-stop adds the same impulse once per display frame at high refresh.
  focusX -= previousKickX;
  focusY -= previousKickY;
  previousKickX = previousKickY = 0;
  let kick = 0;
  const finalPair =
    alive.length === 2 && q.fighters.length > 2 && !reduced && !q.timed;
  const impact =
    clamp(lift) * clamp(((strike?.contactForce ?? 0) - 0.42) * 2.1);
  const close = roofs
    ? clamp(
        1 -
          Math.hypot(anchor.x - anchor.rival.x, anchor.z - anchor.rival.z) / 10,
      )
    : 0;
  if (roofs) {
    const base = Math.asin(1 / Math.sqrt(3));
    const chosen =
      base +
      0.08 * clamp(anchor.y / 8) -
      close * 0.085 -
      pulse * 0.074 -
      (finalPair ? 0.064 : 0);
    roofPitch =
      reduced || q.countdown
        ? base
        : roofPitch + (chosen - roofPitch) * (1 - Math.exp(-dt * 5));
  }
  const pitch = roofs
    ? roofPitch + reveal * 0.105
    : 0.105 + pulse * 0.065 + reveal * 0.115 + rise * 0.032;
  const project = (y: number, z = 0) =>
    roofs ? y * Math.cos(pitch) - z * Math.sin(pitch) : y;
  if (roofs) {
    const targets = shared.length > 1 ? shared : [anchor, anchor.rival];
    const xs = targets.map((f) => f.x),
      ys = targets.map((f) => project(f.y + 2, f.z));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
      cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const intro = !!q.countdown;
    const w = Math.max(...xs) - Math.min(...xs),
      v = Math.max(...ys) - Math.min(...ys);
    const fit = Math.max(
      9.96 +
        Math.min(4, alive.length) * 0.28 -
        pulse * 0.94 -
        (reduced ? 0 : close * 2.3) -
        impact * 0.85 -
        (finalPair ? 0.68 : 0) -
        (alive.length <= 2 ? 0.7 : 0),
      (w * 0.5 + 4.2) / (ratio * 0.64),
      (v * 0.5 + 5) / 0.72,
    );
    const target = intro
      ? Math.max((8.44 + reveal * 1.6) * q.width, (10.8 * q.width) / ratio)
      : fit;
    const ease = intro ? 1 : 1 - Math.exp(-dt * 4.85);
    const group = shared.length > 1;
    // Keep the active pair left of the right thumb, and don't pan to distant target switches.
    const bias = group ? 0 : Math.min(1.85, ratio * target * 0.087);
    const aimX = group ? cx : anchor.x + clamp(cx - anchor.x, -4.4, 4.4);
    const aimY = group
      ? cy
      : project(anchor.y + 2, anchor.z) +
        clamp(cy - project(anchor.y + 2, anchor.z), -3.1, 3.1);
    focusX +=
      ((intro
        ? q.stage!.center - 2.2 * reveal
        : aimX * 0.92 +
          q.stage!.center * 0.08 +
          bias +
          clamp(anchor.vx, -12, 12) * 0.048) -
        focusX) *
      ease;
    focusY +=
      ((intro
        ? 5.45 + reveal * 1.2
        : aimY * 0.94 + 0.6 - clamp(anchor.vz, -12, 12) * 0.04) -
        focusY) *
      ease;
    focusH +=
      (target - focusH) *
      (intro
        ? 1
        : 1 - Math.exp(-dt * (target > focusH ? 6 : impact ? 10 : 2.85)));
    if (!reduced && prefs.shake && strike) {
      const wave = Math.cos(strike.flash * 79) * (0.15 * lift + 0.17 * impact);
      const dx = strike.ix - strike.x,
        dz = strike.impactZ - strike.z;
      const length = Math.max(0.5, Math.hypot(dx, dz));
      previousKickX = (wave * dx) / length;
      previousKickY = -wave * (0.38 + (dz / length) * 0.7);
      focusX += previousKickX;
      focusY += previousKickY;
    }
    if (!intro)
      for (const f of shared.length ? shared : [anchor]) {
        const half = focusH * ratio;
        focusX = clamp(
          focusX,
          f.x - Math.max(0, half * 0.36 - 1.6),
          f.x + Math.max(0, half * 0.62 - 1.55),
        );
        if (shared.length <= 1) {
          const projected = project(f.y + 2, f.z),
            limit = Math.max(0, focusH * 0.7 - 2.45);
          focusY = clamp(focusY, projected - limit, projected + limit);
        } else
          focusH = Math.max(
            focusH,
            (Math.abs(f.x - focusX) + 3) / (ratio * 0.75),
            (Math.abs(project(f.y + 2, f.z) - focusY) + 3) / 0.7,
          );
      }
  } else {
    focusX += (center - focusX) * blend;
    focusY += (targetY + reveal * 2.3 + rise * 0.54 - focusY) * blend;
    focusH +=
      (h - focusH) * (1 - Math.exp(-dt * (lift ? 14 : h > focusH ? 7 : 4.6)));
    const compression =
      strike?.hitPause && strike.stopLength
        ? strike.hitPause / strike.stopLength
        : 0;
    kick =
      prefs.shake && strike
        ? lift *
          strike.contactDir *
          (strike.hero === 1 ? 0.154 : 0.115) *
          (compression ? 1 - 1.4 * compression : Math.cos(strike.flash * 102))
        : 0;
    previousKickX = kick;
    previousKickY = -kick * 0.44;
    focusX += previousKickX;
    focusY += previousKickY;
    if (!q.countdown && shared.length > 1) {
      for (const f of shared)
        focusH = Math.max(
          focusH,
          (Math.abs(f.x - focusX) + 2) / (ratio * 0.92),
          (Math.abs(f.y + 1.7 - focusY) + 2.2) / 0.81,
        );
    }
  }
  cam.camera!.orthoHeight = focusH;
  cam.setEulerAngles((-pitch * 180) / Math.PI, 0, 0);
  cam.setPosition(
    focusX,
    (roofs ? focusY * Math.cos(pitch) : focusY) + 40 * Math.sin(pitch),
    40 * Math.cos(pitch) - (roofs ? focusY * Math.sin(pitch) : 0),
  );
  light(alive.length === 2 && q.fighters.length > 2 ? 1.34 : 1.13);
  if (q.mayhem && relicModel) {
    const p = q.mayhem.drop;
    const kind = p && (p.age < 1.36 ? 10 : p.kind);
    relicBank.forEach((m, i) => (m.enabled = i === kind));
    if (p) {
      relicModel.setPosition(
        p.x,
        p.y + 0.13 * Math.sin(5 * q.elapsed),
        (p.z ?? 0) + 1,
      );
      relicModel.setEulerAngles(0, 36 * Math.sin(q.elapsed * 4), 0);
    }
  }
  const detail =
    prefs.quality === 3
      ? 2
      : quality >= 2 || (!prefs.quality && quality > 0 && alive.length > 5)
        ? 0
        : 1;
  props?.step(reduced);
  fragments?.step(detail, reduced);
  roofs?.step(detail, reduced ? 0 : pulse + lift * 0.29, reduced, pitch);
  if (roofs || props) audio.districtSound(q);
  district?.step(
    reduced ? 0 : q.elapsed,
    reduced ? q.stage!.center : focusX,
    reduced ? 5 : focusY,
    quality,
    focusH,
  );
  q.stage!.lifts.forEach((l, i) => {
    const node = battleIslands[i];
    node.enabled = !l.hidden;
    node.setLocalPosition(l.x, l.y, l.z);
  });
  const actor =
    alive.find((f) => f.flash >= 0 && f.flash < 0.16) ?? alive[0] ?? q.player;
  flashLight(
    power?.hero ?? actor.hero,
    reduced ? 0 : power?.storm ? Math.sin((Math.PI * power.storm) / 1.1) : 0,
  );
  effects(actor, focusX, focusY, focusH, quality, !!roofs, q, active);
  const ctx = front;
  ctx.save();
  ctx.resetTransform();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  const unit = ctx.canvas.height / (2 * focusH);
  const tags = board.querySelectorAll("div");
  const sx = (x: number) => ctx.canvas.width / 2 + (x - focusX) * unit;
  const sy = (y: number, z = 0) =>
    ctx.canvas.height / 2 - (project(y, z) - focusY) * unit;
  if (!roofs) routes(ctx, q.stage!, sx, sy, unit);
  if (roofs) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    // Local pools of neon light follow the deck corners and the noodle sign.
    const bloom = (x: number, y: number, z: number, col: string, r: number) => {
      const a = sx(x),
        b = sy(y, z),
        size = r * unit;
      const g = ctx.createRadialGradient(a, b, 0, a, b, size);
      g.addColorStop(0, col + "83");
      g.addColorStop(0.24, col + "34");
      g.addColorStop(1, col + "00");
      ctx.fillStyle = g;
      ctx.fillRect(a - size, b - size, 2 * size, 2 * size);
    };
    if (detail > 0)
      q.stage!.plan!.slice(0, 4).forEach((l, i) => {
        const color = ["#00dfff", "#ff119d", "#ff5425", "#ffab14"][i];
        for (const s of [-1, 1]) {
          bloom(l.x + s * l.w, l.y, l.z, color, detail === 2 ? 3.5 : 2.6);
          bloom(l.x, l.y, l.z + s * l.w, color, 3);
        }
      });
    if (detail === 2)
      for (const l of q.stage!.plan!.slice(0, 2)) {
        for (const sign of [-1, 1])
          bloom(l.x + l.w * 0.5 * sign, 1.4, l.z + l.w * 0.5, "#ff469e", 2.3);
      }
    if (!reduced && power)
      bloom(
        power.x,
        power.y + 1.65,
        power.z,
        styles[power.hero].color,
        4 + 5 * pulse,
      );
    const bar = q.stage!.plan![5];
    bloom(bar.x, 9.5, bar.z - bar.depth + 2, "#ff7625", 4);
    for (const f of alive) {
      if (f.guard || f.storm >= 0 || f.blockSpark > 0) {
        const col = f.guard ? "#53eeff" : styles[f.hero].color;
        bloom(f.x, f.y + 1.7, f.z, col, 3);
        ctx.lineWidth = 0.09 * unit;
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.arc(
          sx(f.x),
          sy(f.y + 1.7, f.z),
          2.18 * unit * f.size,
          0,
          2 * Math.PI,
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (!reduced) elements(ctx, q, unit, sx, sy, detail);
  if (roofs || props) worldFX(ctx, q, unit, sx, sy, detail, reduced);
  if ((roofs || props) && !reduced) {
    if (roofs) districtFX(ctx, q, unit, sx, sy, detail, roofs.angles);
    ctx.save();
    for (const c of q.cargo) {
      const x = sx(c.x),
        y = sy(c.y + 0.74, c.z);
      if (c.owner >= 0) {
        const trail = ctx.createLinearGradient(
          x,
          y,
          x - c.vx * 0.14 * unit,
          y + project(c.vy, c.vz) * 0.14 * unit,
        );
        trail.addColorStop(0, "#ffda78");
        trail.addColorStop(1, "#ff5e0c00");
        ctx.strokeStyle = trail;
        ctx.lineWidth = unit * 0.085;
        for (const off of [-0.48, 0, 0.48]) {
          ctx.beginPath();
          ctx.moveTo(x, y + off * unit);
          ctx.lineTo(
            x - c.vx * 0.14 * unit,
            y + (off + project(c.vy, c.vz) * 0.14) * unit,
          );
          ctx.stroke();
        }
      } else if (c.reset > 6.22) {
        const t = 7 - c.reset;
        ctx.globalAlpha = clamp((0.78 - t) * 4);
        for (let j = 0; j < (detail ? 17 : 7); j++) {
          const a = j * 2.4,
            r = (2.4 + (j % 5)) * t,
            dx = Math.cos(a) * r,
            dz = Math.sin(a) * r;
          const altitude = 0.68 + (3 + (j % 4)) * t - 16 * t * t;
          const bounce =
            altitude < 0
              ? Math.max(0, -altitude * 0.26 - altitude * altitude * 0.048)
              : altitude;
          ctx.save();
          ctx.translate(sx(c.x + dx), sy(c.y + bounce, c.z + dz));
          ctx.rotate(j + t * (5 + (j % 6)));
          ctx.fillStyle = ["#f6ac45", "#4cfbfc", "#ad532a", "#552135"][j % 4];
          ctx.fillRect(-unit * 0.18, -unit * 0.062, unit * 0.36, unit * 0.124);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
  if ((roofs || props) && !q.countdown && q.player.lives && q.winner === null) {
    const carrier = q.cargo.find((c) => c.carrier === q.local);
    const near = q.player.ground && nearby(q, q.player);
    const { relay, vending, pipe, sign } = sockets(q.stage!);
    const canUse = (o: typeof relay, radius = 2.65) =>
      q.player.ground &&
      q.player.y < 1.5 &&
      Math.hypot(o.x - q.player.x, o.z - q.player.z) < radius;
    const prompt =
      !q.scenery.pipe && canUse(pipe, 2.32)
        ? "PUNCH · STEAM"
        : !q.scenery.sign && canUse(sign, 2.32)
          ? "PUNCH · CHARGE"
          : !q.scenery.relay && canUse(relay)
            ? "PUNCH  ·  STUN"
            : !q.scenery.vending && canUse(vending)
              ? "PUNCH  ·  ENERGY"
              : "";
    if (carrier || near || prompt) {
      ctx.save();
      ctx.font =
        "700 " +
        Math.max(12, ctx.canvas.height * 0.033) +
        "px 'Barlow Condensed',sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#100729";
      ctx.fillStyle = "#ffe4a0";
      const text = carrier
        ? "PUNCH  ·  THROW     /     STICK  ·  AIM"
        : near
          ? "GUARD + PUNCH  ·  LIFT"
          : prompt;
      ctx.strokeText(text, ctx.canvas.width / 2, ctx.canvas.height * 0.775);
      ctx.fillText(text, ctx.canvas.width / 2, ctx.canvas.height * 0.775);
      ctx.restore();
    }
  }
  if (!reduced)
    for (const f of alive) {
      if (
        alive.length >= 5 &&
        f !== anchor &&
        f.rival !== anchor &&
        Math.abs(f.x - anchor.x) > 10
      )
        continue;
      if (f.flash < 0 || f.flash > 0.24 || !f.contactForce) continue;
      const t = f.flash / 0.24,
        scale = unit * (0.36 + f.contactForce * 0.75);
      ctx.save();
      ctx.translate(
        sx(f.ix + f.waveX),
        sy(f.iy + f.waveY, roofs && f.runHits ? f.impactZ : f.z),
      );
      ctx.scale(scale * f.contactDir, scale);
      ctx.rotate(-f.contactRise);
      if (f.hero < 2 && quality < 2) {
        const release =
          f.hitPause && f.stopLength ? 1 - f.hitPause / f.stopLength : 1;
        ctx.save();
        ctx.globalAlpha = (0.36 + 0.54 * release) * (1 - t) ** 2;
        ctx.strokeStyle = f.hero === 0 ? "#88faff" : "#ffba73";
        ctx.lineWidth = 0.049;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          if (f.hero === 0) {
            ctx.moveTo(-0.8, 0.1 * side);
            for (let k = 0; k < 6; k++)
              ctx.lineTo(
                -0.63 + k * (0.28 + 0.24 * t),
                side *
                  (0.19 + 0.35 * release + 0.39 * t + (k % 2 ? 0.18 : 0)) *
                  Math.sin(((k + 1) * Math.PI) / 6),
              );
          } else {
            ctx.ellipse(
              0.18 + 0.57 * t,
              0,
              0.24 + 0.59 * t,
              0.41 + 0.48 * release + 0.85 * t,
              0,
              side * 0.39,
              side * 2.72,
              side < 0,
            );
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.globalAlpha = (1 - t) ** 2 * 0.87;
      ctx.strokeStyle = styles[f.hero].color;
      ctx.lineWidth = 0.08;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-0.14, sign * 0.24);
        ctx.lineTo(0.48 + t, sign * 0.7);
        ctx.lineTo(0.37 + t, sign * 0.43);
        ctx.lineTo(1.74 + t * 3, sign * (0.62 + 0.57 * t));
        ctx.stroke();
      }
      ctx.strokeStyle = "#fffadb";
      ctx.lineWidth = 0.052;
      ctx.beginPath();
      ctx.ellipse(
        0.18 + t * 0.8,
        0,
        0.24 + t * 0.52,
        0.63 + t * 1.5,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }
  for (const f of alive) {
    if (Math.abs(f.x - focusX) > focusH * ratio + 6) continue;
    drawTraits(ctx, f, sx, (y) => sy(y, f.z), unit, reduced);
    if (roofs && f.field) {
      const p = f.field;
      ctx.save();
      ctx.translate(sx(p.x), sy(p.y, p.z));
      ctx.fillStyle = styles[f.hero].color;
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = unit * 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, unit * 0.55, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(0, 0, unit * 0.28, 0, 2 * Math.PI);
      ctx.fill();
      ctx.restore();
    }
  }
  const beacon = (x: number, y: number, r: number, col: string, z = 0) => {
    ctx.save();
    ctx.translate(sx(x), sy(y, z));
    ctx.scale(unit, unit);
    const gradient = ctx.createLinearGradient(0, 0, 0, -5);
    gradient.addColorStop(0, col + "77");
    gradient.addColorStop(1, col + "00");
    ctx.fillStyle = gradient;
    ctx.fillRect(-r, -5, 2 * r, 5);
    ctx.strokeStyle = col;
    ctx.lineWidth = 0.08;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  if (q.king) beacon(q.hill, 0, 3.3, "#ffda44");
  const drop = q.mayhem?.drop,
    well = q.mayhem?.well;
  if (drop) {
    beacon(drop.x, drop.floor, 1.45, "#6effef", drop.z);
    if (drop.age > 1.36) {
      ctx.save();
      ctx.font =
        "italic 900 " + ctx.canvas.height * 0.027 + "px Montserrat,Arial";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#141339";
      ctx.lineWidth = 4;
      ctx.fillStyle = "#fff7b9";
      const name = relics[drop.kind].toUpperCase();
      ctx.strokeText(name, sx(drop.x), sy(drop.y + 1.45, drop.z));
      ctx.fillText(name, sx(drop.x), sy(drop.y + 1.45, drop.z));
      ctx.restore();
    }
  }
  if (well) beacon(well.x, well.y, 3, "#bd59ff", well.z);
  if (!reduced && q.stage!.eventTime > 2) {
    const t = q.stage!.eventTime - 2;
    ctx.save();
    ctx.globalAlpha = 0.52 * Math.min(1, t, 5 - t);
    const col = ["#40ebff", "#f6bb2e", "#fb481a", "#e0ffff", "#b282ff"][active];
    const gradient = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
    gradient.addColorStop(0, col + "cc");
    gradient.addColorStop(0.36, col + "00");
    gradient.addColorStop(1, col + "55");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.fillStyle = col;
    for (let j = 0; j < 50; j++) {
      const px =
        ctx.canvas.width *
        ((4 + j * 0.618 + t * (active === 3 ? 0.68 * q.stage!.drift : 0.07)) %
          1);
      const py =
        ctx.canvas.height * ((j * 0.274 + t * (0.32 + (j % 6) * 0.04)) % 1);
      ctx.fillRect(
        px,
        active === 2 ? ctx.canvas.height - py : py,
        active === 3 ? unit * 0.55 : unit * 0.08,
        active === 3 ? unit * 0.07 : unit * 0.36,
      );
    }
    ctx.restore();
  }
  for (const f of alive)
    finisher(
      ctx,
      f,
      q.elapsed,
      sx,
      (y) => sy(y, f.z),
      unit,
      !q.cinematic && (f === anchor || alive.length === 2),
      reduced || (q.cinematic && f.connected),
      quality,
    );
  if (q.ko > 0) {
    const k = 1 - q.ko / 0.65;
    ctx.save();
    ctx.translate(
      clamp(sx(q.koX), 0, ctx.canvas.width),
      clamp(sy(q.koY, q.koZ), 0, ctx.canvas.height),
    );
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = ["#ffd651", "#55eeff", "#ff55c7"][career.finish];
    for (let j = 0; j < 16; j++) {
      ctx.rotate(Math.PI / 8);
      ctx.fillRect(k * unit * 7, -unit * 0.09, (1 - k) * unit * 4, 0.18 * unit);
    }
    if (!reduced) {
      ctx.rotate(-k * 6);
      ctx.translate(0, -k * unit * 5);
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        ctx.rotate(Math.PI / 5);
        ctx.lineTo(0, unit * (j % 2 ? 0.39 : 1.04) * (1 - k));
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  const placed: [number, number][] = [];
  const W = ctx.canvas.width,
    H = ctx.canvas.height,
    inset = network.battle ? Math.max(0, (W - (H * 16) / 9) / 2) : 0;
  // Reserve the margin for the closest off-screen threat on each side.
  const flank = [0, 0],
    closest = [Infinity, Infinity];
  for (const f of alive) {
    const dx = (f.x - focusX) * unit;
    if (Math.abs(dx) > W * 0.5 - inset) {
      const side = Number(dx > 0);
      flank[side]++;
      closest[side] = Math.min(closest[side], Math.abs(dx));
    }
  }
  // Reserve the local marker before laying out opponent labels.
  for (let slot = 0; slot < q.fighters.length; slot++) {
    const i = (slot + q.local) % q.fighters.length,
      f = q.fighters[i];
    const m = squad[i],
      shadow = shade[i];
    const tag = tags[i],
      score = tag.querySelector("b")!;
    const next = q.king
      ? q.control[i].toFixed(1) + "s"
      : f.lives
        ? Math.round(f.percent) +
          "% " +
          (q.timed ? "· " + q.kos[i] : "♥" + f.lives)
        : "OUT";
    if (score.textContent !== next) {
      score.textContent = next;
      if (q.fighters.length > 2)
        tag.style.setProperty(
          "--reserve",
          Math.max(0, 100 - f.percent * 0.55) + "%",
        );
    }
    tag.classList.toggle("gone", !f.lives);
    if (q.fighters.length > 2)
      tag.classList.toggle(
        "tracked",
        q.player.lives > 0 &&
          f === q.player.rival &&
          !!f.lives &&
          !q.settings.party,
      );
    if (q.fighters.length === 2) {
      const danger =
        f.percent >= 100 ? "critical" : f.percent >= 60 ? "hot" : "safe";
      if (tag.dataset.risk !== danger) tag.dataset.risk = danger;
    }
    m.model.enabled = !!f.lives;
    if (!f.lives) {
      equipped.get(i)?.node.destroy();
      equipped.delete(i);
      shadow.enabled = false;
      continue;
    }
    if (f === q.player && q.winner === 1 && career.pose) {
      f.preview = career.pose === 1 ? "salute" : "podium";
      f.phase = clamp(q.finish / 1.12);
    }
    m.model.setLocalScale(f.size, f.size, f.size);
    m.animate(f);
    if (roofs) {
      m.model.translate(0, 0, f.z);
      const attacking = f.punch >= 0 || f.grapple || f.storm >= 0;
      const dz = attacking ? f.rival.z - f.z : f.vz;
      const dx = attacking ? f.rival.x - f.x : f.vx;
      const yaw =
        (-Math.atan2(dz * f.dir, Math.max(0.5, Math.abs(dx))) * 180) / Math.PI;
      const angles = roofs.angles;
      angles[i] +=
        (yaw - angles[i]) *
        (reduced ? 1 : 1 - Math.exp(-dt * (attacking ? 29 : 15)));
      m.model.rotate(0, angles[i], 0);
    }
    if (q.mayhem) {
      let gear = equipped.get(i);
      if (gear && gear.kind !== f.relic) {
        gear.node.destroy();
        equipped.delete(i);
        gear = undefined;
      }
      if (f.relic >= 0) {
        if (!gear) {
          const node = relicBank[f.relic].clone();
          node.enabled = true;
          app.root.addChild(node);
          gear = { kind: f.relic, node };
          equipped.set(i, gear);
          audio.pickup(f.relic);
        }
        const clip = bank[f.hero][f.action] ?? bank[f.hero].jab;
        const t = f.punch < 0 ? 0 : f.punch * 60;
        const frame = Math.round(
          Math.min(
            24,
            t <= clip[0]
              ? (9 * t) / Math.max(1, clip[0])
              : 9 +
                  (15 * (t - clip[0])) / Math.max(1, clip[2].length - clip[0]),
          ),
        );
        const [x, y, roll] = relicMotion[f.relic][frame];
        const scale = f.relic <= 1 ? 1.13 : 0.72;
        gear.node.setLocalScale(scale, scale, scale);
        gear.node.setPosition(
          f.x + x * f.dir,
          f.y + y + 0.08 * Math.sin(q.elapsed * 6),
          1.24 + f.z,
        );
        gear.node.setEulerAngles(0, f.dir < 0 ? 180 : 0, -roll);
      }
    }
    if (f.relic >= 0) beacon(f.x, f.y, 1.45, "#7afffa", f.z);
    const mine = i < (q.settings.party?.seats.length ?? 0) || i === q.local;
    tag.classList.toggle("mine", mine);
    if (mine) {
      const shield = Math.round(100 * clamp(f.stamina)) + "%",
        power = Math.round(100 * clamp(1 - f.cd / styles[f.hero].cd)) + "%";
      if (tag.style.getPropertyValue("--shield") !== shield)
        tag.style.setProperty("--shield", shield);
      if (tag.style.getPropertyValue("--power") !== power)
        tag.style.setProperty("--power", power);
    }
    if (mine || q.fighters.length === 2)
      tag.style.setProperty("--fill", Math.round(100 * clamp(f.gauge)) + "%");
    const ground = f.surfaces.find(
      ([l, r, y]) => f.x >= l && f.x <= r && f.y >= y - 0.05,
    );
    shadow.enabled = !!ground;
    if (ground) {
      const altitude = clamp((f.y - ground[2]) / 8),
        spread = f.size * (1 - 0.48 * altitude);
      shadow.setPosition(
        f.x -
          (prefs.quality === 3
            ? 0.94 + 0.23 * Math.sin(q.elapsed * 0.62)
            : 0.65) *
            altitude,
        ground[2] + 0.06,
        f.z + 0.15,
      );
      shadow.setLocalScale(3.85 * spread, 1, 2.65 * spread);
    }
    const size = H * (!mine ? 0.028 : 0.031);
    const px = W / 2 + (f.x - focusX) * unit;
    const lifting = (roofs || props) && q.cargo.some((c) => c.carrier === i);
    const py =
      H / 2 -
      (project(f.y + (lifting ? 6.65 : 4.83) * f.size, f.z) - focusY) * unit;
    const side = Number(px > W),
      off = px < inset || px > W - inset;
    const grouped = off && flank[side] >= 3 && i !== q.local;
    if (grouped && Math.abs(px - W * 0.5) > closest[side] + 0.001) continue;
    const x = clamp(
      px,
      inset + (grouped ? 3 : 2.25) * size,
      W - inset - (grouped ? 3 : 2.25) * size,
    );
    let y = clamp(py, H * 0.165, H * 0.93);
    const arrow =
      px < inset
        ? "◀"
        : px > W - inset
          ? "▶"
          : py + 2.7 * unit < 0
            ? "▲"
            : py > H
              ? "▼"
              : "";
    // Keep off-screen markers above thumb targets and the overview map.
    const bottom =
      H *
      (x < W * 0.21
        ? 0.55
        : x > W * 0.73
          ? 0.42
          : (q.settings.count >= 4 || q.width > 2.8) &&
              Math.abs(x - W / 2) < W * 0.155
            ? 0.78
            : 0.92);
    y = labelY(placed, x, y, size, H * 0.165, bottom);
    placed.push([x, y]);
    if (
      !reduced &&
      (alive.length < 5 || f.rival === anchor) &&
      i !== q.local &&
      f.hitPause &&
      f !== actor &&
      f.flash === 0
    ) {
      ctx.save();
      ctx.translate(
        W / 2 + (f.ix - focusX) * unit,
        H / 2 - (f.iy - focusY) * unit,
      );
      ctx.scale(unit, unit);
      for (let ray = 0; ray < 10; ray++) {
        ctx.rotate(Math.PI / 5);
        ctx.fillStyle = ray % 2 ? styles[f.hero].color : "#fff7c3";
        ctx.beginPath();
        ctx.moveTo(0.1, -0.085);
        ctx.lineTo((ray % 2 ? 1.1 : 0.68) * f.impact, 0);
        ctx.lineTo(0.1, 0.085);
        ctx.fill();
      }
      ctx.restore();
    }
    if (mine) {
      ctx.fillStyle = inks[i];
      ctx.beginPath();
      ctx.moveTo(x - size * 0.45, y + size * 0.54);
      ctx.lineTo(x + size * 0.45, y + size * 0.54);
      ctx.lineTo(x, y + size);
      ctx.fill();
    }
    ctx.fillStyle = inks[i];
    ctx.strokeStyle = "#0a0d29";
    ctx.lineWidth = size * 0.26;
    ctx.font = "italic 900 " + size + "px Montserrat,Arial";
    ctx.textAlign = "center";
    const label = grouped
      ? arrow + " ×" + flank[side]
      : q.settings.party || i !== q.local
        ? arrow + "P" + (i + 1)
        : "YOU";
    if (mine) {
      ctx.fillStyle = "#043054";
      ctx.beginPath();
      ctx.rect(x - size * 1.73, y - size * 1.06, size * 3.46, size * 1.42);
      ctx.fill();
      ctx.strokeStyle = inks[i];
      ctx.lineWidth = 0.1 * size;
      ctx.stroke();
      ctx.fillStyle = "white";
    } else ctx.strokeText(label, x, y);
    ctx.fillText(label, x, y);
  }
  if (roofs || props) combatFX(ctx, q, unit, sx, sy, reduced, detail);
  focusX -= kick;
  focusY += kick * 0.44;
  if (
    (q.settings.count >= 4 || q.width > 2.8) &&
    !q.countdown &&
    q.winner === null
  )
    radar(q, ctx, inks, focusX, focusH * ratio);
  ctx.restore();
  if (q.winner === null && !q.countdown) replay?.capture(dt);
  const seconds = Math.ceil(q.time);
  const clock = $("#pause span");
  const stamp =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  if (clock.textContent !== stamp) clock.textContent = stamp;
  meter.hidden = false;
  const charge = g.cd
    ? Math.floor(100 - (g.cd * 100) / styles[choice].cd) + "%"
    : "MAX";
  if (meter.textContent !== charge) {
    meter.textContent = charge;
    $("#special").style.setProperty("--cd", g.cd ? charge : "0%");
  }
  $("#special").classList.toggle("fullPower", !g.cd);
  guard.style.setProperty("--guard", q.player.stamina * 100 + "%");
  hud.classList.toggle("out", !shared.length && !q.player.lives);
  hud.classList.toggle("waiting", q.countdown > 0);
  $("#versus").hidden = q.countdown < (roofs ? 1.24 : 0.84);
  const msg = q.countdown
    ? rules[q.settings.mode] + " · " + Math.ceil(q.countdown)
    : q.stage!.eventTime > 0 && q.stage!.eventTime < 2
      ? q.stage!.phenomenon + " · " + Math.ceil(2 - q.stage!.eventTime)
      : q.banner > 0
        ? q.event
        : q.settings.party?.cup
          ? "COUCH CUP · ROUND " + q.settings.party.round + " / 3"
          : q.settings.party && shared.length
            ? ""
            : !q.player.lives
              ? "SPECTATING"
              : q.timed
                ? q.king
                  ? q.objective
                  : "KO RUSH · " + q.kos[q.local] + " PTS"
                : q.player.relic >= 0
                  ? traits[q.player.relic] +
                    " · " +
                    Math.ceil(q.player.relicTime) +
                    "s"
                  : q.objective;
  signal.hidden = !msg;
  if (signal.textContent !== msg) signal.textContent = msg;
  if (
    q.winner !== null &&
    q.finish > (q.winner === 1 && career.pose ? 1.25 : 0.45) &&
    $("#outcome").hidden
  ) {
    clear();
    hud.hidden = true;
    $("#outcome").hidden = false;
    $("#again").focus();
    $("#ending").textContent =
      rules[q.settings.mode] +
      " · " +
      (roofs ? getDistrict(q.settings.arena).name : stages[active]);
    $("#score").textContent =
      q.winner > 0 ? "VICTORY" : q.winner < 0 ? "DEFEAT" : "DRAW";
    const winner =
      q.top < 0
        ? q.winner === 0
          ? "Shared first place"
          : "Rivals tied for first"
        : q.teams
          ? q.top === 1
            ? "Red team wins"
            : "Blue team wins"
          : q.top !== q.local
            ? "P" +
              (q.top + 1) +
              " · " +
              names[q.fighters[q.top].hero].toUpperCase() +
              " wins"
            : "You win";
    $("#numbers").textContent = q.timed
      ? (q.top > 0 ? "P" + (q.top + 1) + " wins · " : "") +
        "Top score " +
        Math.max(...q.kos) +
        "  •  Your score " +
        q.kos[q.local]
      : winner + "  •  Your KOs " + q.kos[q.local];
    if (q.king)
      $("#numbers").textContent =
        "Control · " +
        q.control[0].toFixed(1) +
        "s / Best " +
        Math.max(...q.control).toFixed(1) +
        "s";
    if (q.nextRound)
      $("#numbers").textContent =
        "Next · " +
        names[q.advanceDraw()[1]].toUpperCase() +
        " · " +
        (4 >> (q.settings.round ?? 0)) +
        " left";
    if (q.raid || q.survival)
      $("#numbers").textContent =
        (q.raid ? "Boss Raid" : "Wave " + q.wave) +
        " · " +
        q.kos[q.local] +
        " KOs";
    const party = q.settings.party;
    if (party) {
      const title =
        q.top < 0
          ? "DRAW"
          : q.teams
            ? q.top
              ? "RED WINS"
              : "BLUE WINS"
            : "P" + (q.top + 1) + " WINS";
      if (party.cup) {
        for (const [i] of party.seats.entries())
          party.points[i] += q.kos[i] + (q.top === i ? 3 : 0);
        const high = Math.max(...party.points),
          leader = party.points.indexOf(high);
        $("#score").textContent =
          party.round === 3
            ? leader === party.points.lastIndexOf(high)
              ? "P" + (leader + 1) + " CHAMPION"
              : "CUP TIE"
            : title;
        $("#numbers").textContent = standings(party);
        $("#ending").textContent = "Couch Cup · Round " + party.round + " / 3";
      } else {
        $("#score").textContent = title;
        $("#ending").textContent = rules[q.settings.mode] + " · Local";
        $("#numbers").textContent = party.seats
          .map(
            (_, i) =>
              "P" +
              (i + 1) +
              " · " +
              (q.king ? q.control[i].toFixed(1) + "s" : q.kos[i] + " KO"),
          )
          .join("   /   ");
      }
      $("#recap").textContent = party.cup
        ? "1 point per KO · 3 per win"
        : roofs
          ? getDistrict(q.settings.arena).name
          : stages[active];
      $("#again").textContent = party.cup
        ? party.round === 3
          ? "NEW CUP"
          : "NEXT ROUND"
        : "REMATCH";
      return;
    }
    recap(q, names);
    $("#highlightReplay").hidden = !replay?.canWatch;
    if (q.settings.humans) $("#rankChange").textContent = network.standings;
    $("#ending").textContent = rules[q.settings.mode] + " · " + reward(q);
    if (q.cup && q.winner === 1 && !q.nextRound) {
      $("#score").textContent = "CHAMPION";
      audio.speak("champion");
    } else if (q.winner === 1) audio.speak("victory" + q.player.hero);
    $("#again").textContent = q.settings.humans
      ? "HOME"
      : q.nextRound
        ? "NEXT ROUND"
        : "REMATCH";
  }
}

$("#battle").onclick = () => void battle();
$("#ready").onclick = () => (selectCup ? showLadder() : void battle());
$("#heroes").onclick = $("#profile").onclick = () => fighterSelect(false);
$("#back").onclick = home;
$("#toHome").onclick = () => {
  dialog.close();
  home();
};
$("#settings").onclick = pause;
$("#stage").onclick = setup;
$("#learn").onclick = () => void battle(false, false, false, true);
$("#labStart").onclick = () => {
  info.close();
  void battle(false, false, false, true);
};
$("#train").onclick = () => {
  info.close();
  void battle(true);
};
$("#stageClose").onclick = () => info.close();
$("#stagePlay").onclick = () => {
  info.close();
  battle();
};
$("#mute").onclick = () => $("#sound").click();
$("#prev").onclick = () => void choose((choice + 4) % 5, "selectHero");
$("#next").onclick = () => void choose((choice + 1) % 5, "selectHero");
for (const [i, name] of names.entries()) {
  const b = document.createElement("button");
  b.setAttribute("aria-label", name.toUpperCase());
  b.style.setProperty("--tone", colors[i]);
  b.innerHTML = `<img src="/${name}-face.webp" alt=""><small>${name}</small>`;
  b.onclick = () => {
    audio.play("swing");
    void choose(i, "selectHero");
  };
  $("#roster").append(b);
}
$(".powers button:first-child svg").innerHTML = $("#strike svg").innerHTML;
$(".powers button:last-child svg").innerHTML = $("#jump svg").innerHTML;
const tips = [
  "Punch · Hit at close range",
  "Special",
  "Double jump · Tap again in midair",
];
document.querySelectorAll<HTMLButtonElement>(".powers button").forEach(
  (b, i) =>
    (b.onclick = () => {
      if (i === 1) {
        void battle(false, false, true);
        return;
      }
      notify(tips[i]);
      audio.play(["swing", "charge", "jump"][i]);
    }),
);
let orbitAngle = 0;
let orbitPointer = -1,
  lastOrbit = 0;
addEventListener("pointerdown", (e) => {
  if (
    page === "selectHero" &&
    e.clientX < innerWidth * 0.47 &&
    !(e.target as Element).closest("button,dialog")
  ) {
    orbitPointer = e.pointerId;
    lastOrbit = e.clientX;
  }
});
addEventListener("pointermove", (e) => {
  if (e.pointerId === orbitPointer) {
    orbitAngle += (e.clientX - lastOrbit) * 0.76;
    lastOrbit = e.clientX;
  }
});
for (const event of ["pointerup", "pointercancel"])
  addEventListener(event, () => (orbitPointer = -1));
function showcase(dt: number) {
  if (page === "splash")
    return title(dt, current, partner, podium, shadows, quality);
  const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  clock += motion ? dt : 0;
  since += dt;
  const homePage = page === "home",
    aspect = innerWidth / innerHeight;
  const h = homePage
    ? Math.max(2.72, 5.02 / aspect)
    : Math.max(3.04, 5.42 / aspect);
  const x = 2 * h * aspect * ((homePage ? 0.566 : 0.261) - 0.5);
  const pitch = 8 + 0.65 * Math.sin(clock * 0.64);
  cam.camera!.orthoHeight = h;
  cam.setEulerAngles(-pitch, 0, 0);
  cam.setPosition(
    0,
    h * (homePage ? 0.72 : 0.594) + 30 * Math.sin((pitch * Math.PI) / 180),
    30 * Math.cos((pitch * Math.PI) / 180),
  );
  idle.hero = choice;
  sidekick.hero = choice === 1 ? 0 : 1;
  idle.t = clock;
  idle.preview = motion && page === "selectHero" && since < 1.12 ? "taunt" : "";
  idle.phase = since / 1.12;
  idle.punch = -1;
  idle.storm = -1;
  idle.dir = idle.face = 1;
  const turn = motion
    ? Math.sin(clock * 1.4) * 4 -
      24 * Math.exp(-since * 8) +
      (page === "selectHero"
        ? 360 * smooth(clamp((since - 2.2) / 3.1)) + orbitAngle
        : 0)
    : 0;
  current.animate(idle, true, (homePage ? 19 : 21) + turn);
  current.model.setPosition(x, 0, 0);
  const both = homePage && partner !== current;
  if (both) {
    sidekick.t = clock + 0.42;
    partner.animate(sidekick, true, -22 + Math.sin(clock * 1.5) * 5);
    partner.model.setLocalScale(0.79, 0.79, 0.79);
    partner.model.setPosition(
      x + Math.max(2.67, 2 * h * aspect * 0.244),
      0.015,
      -0.68,
    );
  }
  current.model.setLocalScale(1, 1, 1);
  podium.setPosition(x + (homePage ? 1.02 : 0), 0, 0);
  podium.setLocalScale(homePage ? 1.53 : 1, 1, 1);
  for (const [i, e] of shadows.entries()) {
    e.setPosition(
      i ? x + Math.max(2.67, 2 * h * aspect * 0.244) : x,
      0.022,
      i ? -0.66 : 0.04,
    );
    e.setLocalScale(i ? 2.9 : 3.35, 1, 2.2);
  }
  light(1.22 + 0.26 * Math.sin(clock * 4));
  effects(idle, 0, 0, h, quality, true);
  lobbyFX(clock, x, h, homePage, colors[choice]);
}

addEventListener("click", () => audio.unlock(), { capture: true });
addEventListener("pointerup", () => audio.unlock(), { capture: true });
pad.onpointerdown = (e) => {
  if (finger < 0) {
    finger = e.pointerId;
    pad.setPointerCapture(finger);
    joystick(e);
  }
};
function joystick(e: PointerEvent) {
  if (finger !== e.pointerId) return;
  let b = pad.getBoundingClientRect();
  const x = (e.clientX - b.x - b.width / 2) / (0.31 * b.width);
  const y = (b.y + b.height / 2 - e.clientY) / (0.31 * b.height);
  const [dx, dy] = stickVector(x, y, sensitivity, axis, vertical);
  move(dx, dy);
  aim();
  duel?.player.flick(axis);
  if (duel) duel.player.stick = axis;
}
pad.onpointermove = joystick;
pad.onlostpointercapture =
  pad.onpointercancel =
  pad.onpointerup =
    (e: PointerEvent) => {
      if (e.pointerId === finger) {
        finger = -1;
        duel?.player.flick(0);
        move(0);
        aim();
        if (duel) duel.player.stick = 0;
      }
    };
function powerInput(held = false) {
  aim();
  const h =
    axis ||
    Number(keys.has("KeyD") || keys.has("ArrowRight")) -
      Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  if (duel && Math.max(Math.abs(h), Math.abs(duel.player.vertical)) > 0.37) {
    if (duel.player.hero === 4) duel.player.chargeHeld = held;
    duel.player.branch(h, duel.player.vertical);
    return;
  }
  if (duel && g.cd > 0) {
    duel.announce("DIRECTION + ⚡", 0.66);
    return;
  }
  g.special();
}
for (const action of ["jump", "strike", "special"] as const) {
  const button = $("#" + action);
  if (action === "special")
    button.onpointerup =
      button.onlostpointercapture =
      button.onpointercancel =
        () => {
          if (duel) duel.player.chargeHeld = false;
        };
  button.onpointerdown = (e) => {
    button.setPointerCapture(e.pointerId);
    if (action === "strike" && duel) {
      aim();
      duel.player.press();
    } else if (action === "jump" && duel) duel.player.jumpDown();
    else if (action === "special") powerInput(true);
    else g[action]();
  };
  if (action === "jump")
    button.onpointerup =
      button.onpointercancel =
      button.onlostpointercapture =
        () => duel?.player.jumpUp();
  if (action === "strike") {
    button.onpointerup = () => duel?.player.unpress();
    button.onpointercancel = button.onlostpointercapture = () =>
      duel?.player.unpress(false);
  }
  button.onclick = (e) => {
    if (e.detail === 0) {
      if (action === "special") powerInput();
      else if (action === "strike" && duel) {
        duel.player.press();
        duel.player.unpress();
      } else g[action]();
    }
  };
}
$("#pause").onclick = $("#resume").onclick = pause;
$("#restart").onclick = () => {
  if (duel instanceof Brawl && !duel.settings.humans) startBrawl(duel.settings);
  else startRound(duel?.cpu.hero);
  pause();
};
$("#sound").onclick = () => {
  audio.toggle();
  $("#mute").classList.toggle("silent", !audio.enabled);
  $("#mute").setAttribute("aria-pressed", String(!audio.enabled));
  $("#sound").textContent = audio.enabled ? "Sound on" : "Sound off";
};
$("#fps").onclick = () => {
  stats.hidden = !stats.hidden;
  $("#fps").textContent = "Performance " + (stats.hidden ? "off" : "on");
};
addEventListener("keydown", (e) => {
  if (story.blocked() || guide.open) return;
  if (school.demo && e.code !== "Escape") return;
  if (school.active && !dialog.open && e.code === "Period") {
    $("#step").click();
    return;
  }
  if (
    school.active &&
    e.code === "Space" &&
    e.target instanceof HTMLButtonElement &&
    e.target.closest("#lab")
  )
    return;
  if (inspect || e.repeat || !$("#outcome").hidden) return;
  if (
    duel instanceof Brawl &&
    duel.countdown > 0 &&
    e.code !== "Escape" &&
    e.code !== "KeyP" &&
    !/^(Key[WASD]|Arrow)/.test(e.code)
  )
    return;
  if (dialog.open || info.open || tour.open || match.open) return;
  if (duel && duel.winner !== null && $("#replay").hidden) return;
  if (!$("#replay").hidden) {
    e.preventDefault();
    if (["Enter", "Space", "Escape"].includes(e.code)) replay?.close();
    return;
  }
  if (sequence.running) {
    e.preventDefault();
    if (e.code === "Escape") pause();
    else if (["Enter", "Space"].includes(e.code)) sequence.closeMovie();
    return;
  }
  if (intro) {
    e.preventDefault();
    skip();
    return;
  }
  if (page !== "fight") {
    if (page === "selectHero" && e.code === "Escape") home();
    if (
      page === "selectHero" &&
      selectCup &&
      e.code === "Enter" &&
      document.activeElement?.closest("#roster")
    ) {
      e.preventDefault();
      if (!e.repeat) showLadder();
      return;
    }
    if (
      page === "selectHero" &&
      (e.code === "ArrowLeft" || e.code === "ArrowRight") &&
      !e.defaultPrevented &&
      !e.altKey &&
      !e.metaKey &&
      !e.ctrlKey
    ) {
      e.preventDefault();
      $(e.code === "ArrowLeft" ? "#prev" : "#next").click();
    }
    return;
  }
  audio.unlock();
  if (e.code === "Escape") {
    e.preventDefault();
    pause();
    return;
  }

  if (e.code === "Space") e.preventDefault();
  keys.add(e.code);
  aim();
  if (["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(e.code))
    duel?.player.flick(e.code === "KeyA" || e.code === "ArrowLeft" ? -1 : 1);
  if (e.code === "KeyL")
    duel?.player.defend(
      Number(keys.has("KeyD") || keys.has("ArrowRight")) -
        Number(keys.has("KeyA") || keys.has("ArrowLeft")),
    );
  if (e.code === "Space") duel ? duel.player.jumpDown() : g.jump();
  if (e.code === "KeyJ") duel ? duel.player.press() : g.strike();
  if (e.code === "KeyK") powerInput(true);
  if (e.code === "KeyQ") duel?.player.grab();
  if (e.code === "KeyT") taunt();
});
addEventListener("keyup", (e) => {
  if (story.blocked() || guide.open) return;
  if (e.code === "KeyK" && duel) duel.player.chargeHeld = false;
  keys.delete(e.code);
  if (e.code === "Space") duel?.player.jumpUp();
  aim();
  if (["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(e.code))
    duel?.player.flick(0);
  if (e.code === "KeyJ") duel?.player.unpress();
  if (e.code === "KeyL") duel?.player.release();
});
window.onblur = () => {
  clear();
  if (
    page === "fight" &&
    !network.battle &&
    !dialog.open &&
    !inspect &&
    !document.querySelector("dialog[open]")
  )
    pause();
};
document.onvisibilitychange = () => {
  clear();
  if (
    document.hidden &&
    page === "fight" &&
    $("#outcome").hidden &&
    !dialog.open
  )
    pause();
};
function size() {
  document.documentElement.dataset.graphics = String(prefs.quality);
  resize(
    prefs.quality === 3 ? 3 : prefs.quality === 2 ? 2 : [1.65, 1.3, 1][quality],
    prefs.quality === 3,
  );
}
window.onresize = () => {
  if (innerHeight > innerWidth) clear();
  size();
};
screen.orientation?.addEventListener("change", clear);
let angle = 24,
  zoom = 2.62,
  playing = true,
  frame = 0;
const slider = $<HTMLInputElement>("input"),
  clip = $<HTMLSelectElement>("select");
if (inspect) {
  hud.hidden = true;
  $("aside").hidden = false;
  drone.enabled = arena.enabled = false;
  shadows.forEach((e) => (e.enabled = false));
  for (const n of [
    "Idle",
    "Run",
    "Turn",
    "Takeoff",
    "Rise",
    "Fall",
    "Land",
    "Punch",
    "Air strike",
    styles[Math.max(0, names.indexOf(params.get("hero") || ""))].title,
    "Hook",
    "Uppercut",
    "Block",
    "Dodge",
    "Hit",
    "Victory",
    "Defeat",
  ])
    clip.add(new Option(n));
  const id = names.indexOf(params.get("hero") || "volt");
  if (bank[id])
    for (const n of Object.keys(bank[id]))
      clip.add(new Option("Blender · " + n));
  clip.onchange = () => {
    frame = 0;
    playing = true;
    $("#play").textContent = "Ⅱ";
  };
  slider.oninput = () => {
    playing = false;
    frame = +slider.value;
    $("#play").textContent = "▶";
  };
  $("#play").onclick = () => {
    playing = !playing;
    $("#play").textContent = playing ? "Ⅱ" : "▶";
  };
  const pts = new Map<number, PointerEvent>();
  const pinch = () => {
    let [a, b] = pts.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  $("#fx").onpointerdown = (e) => {
    $("#fx").setPointerCapture(e.pointerId);
    pts.set(e.pointerId, e);
  };
  $("#fx").onpointermove = (e) => {
    const old = pts.get(e.pointerId);
    if (!old) return;
    if (pts.size === 2) {
      const d = pinch();
      pts.set(e.pointerId, e);
      zoom = clamp((zoom * d) / Math.max(1, pinch()), 1.25, 4);
    } else {
      angle += (e.clientX - old.clientX) * 0.52;
      pts.set(e.pointerId, e);
    }
  };
  $("#fx").onlostpointercapture = (e) => pts.delete(e.pointerId);
  window.onwheel = (e) => (zoom = clamp(zoom + e.deltaY * 0.003, 1.25, 4));
}
function preview(dt: number) {
  const n = clip.selectedIndex,
    key = Object.keys(bank[choice] || {})[n - 17],
    len = key
      ? bank[choice][key][2].length - 1
      : [
          240, 120, 60, 32, 32, 32, 32, 30, 30, 90, 28, 32, 60, 27, 45, 150,
          150,
        ][n];
  if (playing)
    frame =
      (frame + 60 * dt * Number($<HTMLSelectElement>("#rate").value)) % len;
  slider.max = String(len);
  slider.value = String(frame);
  $("output").textContent = String(Math.floor(frame));
  const t = frame / 60;
  g = new Sim();
  g.t = t;
  g.walk = t * 16.4;
  if (n === 1) g.vx = 8;
  if (n === 2) {
    g.face = Math.cos(t * Math.PI);
    g.dir = Math.sign(g.face) || 1;
  }
  if ([3, 4, 5, 8].includes(n)) {
    g.ground = n === 3 && t < 0.1;
    g.land = g.ground ? 0.17 - t : 0;
    g.vy = n === 5 ? -t * 25 : n === 4 ? 11 - t * 20 : 16 - t * 20;
  }
  if (n === 6) g.land = Math.max(0, 0.17 - t);
  if (n === 7 || n === 8) g.punch = t;
  if (n === 9) g.storm = t;
  g.hero = choice;
  if (n === 10 || n === 11) {
    g.punch = t * (n === 11 ? 0.81 : 1);
    g.combo = n - 8;
  }
  if (n === 8) g.action = "air";
  if (n === 10 || n === 11) g.action = n === 10 ? "cross" : "upper";
  if (key) {
    const [start] = bank[choice][key];
    if (start) {
      g.action = key;
      g.punch = t;
      g.combo = key === "cross" ? 2 : 1;
    } else {
      g.preview = key;
      g.phase = frame / len;
    }
  }
  if (n === 12) g.guard = true;
  if (n === 13) g.roll = Math.max(0, 0.32 - t);
  if (n === 14) g.hurt = Math.max(0, 0.49 - t);
  if (n === 15 || n === 16) {
    g.result = n === 15 ? 1 : -1;
    g.phase = clamp(t / 1.2);
  }
  g.capeAngle = n === 1 ? 14 : n === 5 ? 12 : 0;
  g.hemAngle = g.capeAngle + Math.sin(t * 8) * 6;
  pose(g, true, angle + (n === 2 ? g.face * 42 : 0));
}
// Only allocate the second rig when a VOLT match uses the echo.
let echo: ReturnType<typeof heroEcho> | undefined,
  echoLoading = false;
function heroEcho(model: typeof hero) {
  model.enabled = false;
  const animate = rig(model),
    motion = new Sim();
  return {
    model,
    draw(f: import("./duel").Fighter) {
      const p = f.field!;
      motion.x = p.x;
      motion.y = p.y - 1.5;
      motion.t = f.t;
      motion.dir = motion.face = Math.sign(p.vx);
      motion.punch = (p.duration - p.life) * 0.45;
      motion.action = "surge";
      motion.combo = 1;
      model.enabled = true;
      animate(motion);
      const size = 0.76 * smooth(p.life / 0.18);
      model.setLocalScale(size, size, size);
    },
  };
}
function renderEcho(f: import("./duel").Fighter) {
  if (f.hero || f.field?.slot !== 3) return;
  if (echo) echo.draw(f);
  else if (!echoLoading) {
    echoLoading = true;
    void load("volt", true)
      .then((m) => {
        echo = heroEcho(m);
      })
      .catch(() => {
        echoLoading = false;
      });
  }
}

function draw(dt = 0) {
  if (duel instanceof Brawl) {
    if (sequence.running) {
      hud.style.opacity = "0";
      floor.enabled = false;
      for (const shadow of shade) shadow.enabled = false;
      if (relicModel) relicModel.enabled = false;
      for (const gear of equipped.values()) gear.node.enabled = false;
      sequence.movie(
        lead ? squad[0] : squad[1],
        lead ? squad[1] : squad[0],
        quality,
      );
      return;
    }
    if (!floor.enabled) {
      floor.enabled = true;
      hud.style.opacity = "1";
      for (const gear of equipped.values()) gear.node.enabled = true;
    }
    return drawBrawl(duel, dt);
  }
  if (echo) echo.model.enabled = false;
  if (sequence.running) {
    hud.style.opacity = "0";
    floor.enabled = false;
    shadows.forEach((e) => (e.enabled = false));
    sequence.movie(lead ? current : partner, lead ? partner : current, quality);
    return;
  }
  const cpu = duel?.cpu;
  const actor =
    cpu &&
    (cpu.storm >= 0 ||
      ((cpu.flash >= 0 || cpu.punch >= 0) && g.storm < 0 && g.flash < 0))
      ? cpu
      : g;
  const ended = duel && duel.winner !== null;
  if (ended && replay?.show(dt)) {
    hud.hidden = true;
    floor.enabled = true;
    if (params.has("review"))
      Object.assign(window, { replayTime: replay.elapsed });
    return;
  }
  if (ended && duel) {
    duel.player.phase = duel.cpu.phase = duel.finish / 1.8;
  }
  const final = ended ? smooth(duel!.finish / 0.65) : 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (duel && intro > 1.86) {
    const slide = reduced ? 0 : 1 - smooth((3.28 - intro) / 0.38);
    const height = Math.max(2.66, (4.3 * innerHeight) / innerWidth);
    cam.camera!.orthoHeight = height;
    cam.setPosition(0, 1.74, 30);
    cam.setEulerAngles(0, 0, 0);
    floor.enabled = false;
    $("#sky").classList.add("versus");
    hud.style.opacity = "0";
    for (const [i, f] of [duel.player, duel.cpu].entries()) {
      shadows[i].enabled = false;
      const m = i ? partner : current;
      m.animate(f, true, f.dir * (24 + slide * 48 + Math.sin(intro * 4) * 4));
      m.model.setPosition(
        ((-f.dir * height * innerWidth) / innerHeight) * (0.49 + slide),
        -0.22,
        0,
      );
    }
    light(1.6);
    effects(g, 0, 0, height, quality, true);
    return;
  }
  $("#sky").classList.remove("versus");
  if (!inspect) floor.enabled = true;
  duel?.stage?.lifts.forEach((l, j) => {
    const node = liftNodes[j]!;
    node.enabled = !l.hidden;
    node.setLocalPosition(l.x, l.y, 0);
  });
  const ratio = innerWidth / innerHeight,
    z = inspect ? 0 : actor.zoom * (reduced ? 0.25 : 1);
  const burst =
    !reduced && actor.flash >= 0 && !ended && !school.active
      ? Math.max(0, 1 - actor.flash / 0.21) ** 2
      : 0;
  flashLight(actor.hero, burst * actor.impact * 0.29);
  const emphasis =
    actor.flash >= 0 && actor.impact > 1.3
      ? (actor.action.startsWith("link") ? 0.47 : 0.25) *
        (1 - smooth(actor.flash / 0.34))
      : 0;
  const cinema =
    duel && !reduced && !ended && !school.active
      ? Math.max(emphasis, Math.min(1, duel.slow * 6)) * (1 - z)
      : 0;
  const top = cpu ? Math.max(g.y, cpu.y) : g.y;
  const bottom = cpu ? Math.min(0, g.y, cpu.y) : 0;
  const rise = cpu
    ? Math.max(0, top - 1.7) * 0.49 + bottom * 0.45
    : Math.max(0, g.y - 1.32) * 0.97;
  let half = inspect
    ? zoom
    : (Math.max(
        (duel ? [6.36, 6.48, 6.25, 6.32, 6.55][active] : 6.25) +
          Math.max(0, top - bottom - 2) * 0.5 * Number(!!cpu),
        (cpu
          ? Math.max(10.95, Math.max(Math.abs(g.x), Math.abs(cpu.x)) + 1.68)
          : 10.95) / ratio,
      ) *
        (1 - z) +
        z * 3.09) *
        (1 - 0.37 * cinema) *
        (1 - final) +
      final * 2.86;
  const shake =
    actor.flash < 0 || !prefs.shake || reduced || school.active
      ? 0
      : (actor.impact > 1.3 ? 0.118 : 0.064) *
        actor.impact *
        Math.exp(-actor.flash * 16) *
        Math.cos(123 * actor.flash);
  let cx = inspect
    ? 0
    : (actor.x + actor.dir * 1.96) * z +
      shake +
      cinema * (1 - z) * ((g.x + (cpu?.x ?? 0)) / 2);

  let cy = inspect
    ? 1.61
    : half * 0.28 * (1 - z) +
      z * (actor.y + (actor.hero === 2 ? 2.49 : 2.16)) +
      rise * (1 - z) +
      cinema * (top * 0.39 + 0.54) +
      final * 1.16 +
      shake * 0.61;
  // Keep both silhouettes inside the action-safe area during a power zoom.
  if (cpu && !ended && !inspect) {
    const lo = Math.min(g.y, cpu.y) - 0.48,
      hi = top + 4.41;
    const left = Math.min(g.x, cpu.x) - 1.88,
      right = Math.max(g.x, cpu.x) + 1.88;
    half = Math.max(half, (hi - lo) / 2, (right - left) / (2 * ratio));
    cx = clamp(cx, right - half * ratio, left + half * ratio);
    cy = clamp(cy, hi - half, lo + half);
  }
  const pitch = inspect
    ? 2
    : school.active && school.zones
      ? 0
      : 7 - z * 4 - 4 * cinema;
  const orbit = ended && !reduced && duel ? 1 - smooth(duel.finish / 1.12) : 0;
  if (ended) half += orbit * 0.44;
  cam.camera!.orthoHeight = half;
  cam.setEulerAngles(-pitch, 0, -actor.dir * cinema * 4);
  cam.setPosition(
    cx,
    cy + 30 * Math.sin((pitch * Math.PI) / 180),
    30 * Math.cos((pitch * Math.PI) / 180),
  );
  light(1.07 + 0.19 * Math.sin(g.t * 5) + z * 1.55);
  if (!inspect) {
    pose(g);
    if (duel && cpu) {
      partner.animate(cpu);
      if (!ended) {
        renderEcho(duel.player);
        renderEcho(cpu);
      }
      if (intro && !reduced) {
        for (const [i, f] of [duel.player, cpu].entries()) {
          const turn = smooth((intro - 1.23 + (i ? 0.11 : 0)) / 0.56),
            id = f.hero,
            m = (i ? partner : current).model;
          m.translate(-f.dir * [4.1, 0.66, 1.2, 0, 2.7][id] * turn, 0, 0);
          m.setEulerAngles(
            0,
            f.dir * (36 + turn * [47, -53, 360, -87, 154][id]),
            -f.dir * turn * [19, -10, 9, 0, 36][id],
          );
        }
      }
      const winner = duel.winner === -1 ? partner : current;
      const loser = duel.winner === -1 ? current : partner;
      if (ended) {
        if (duel.finish > 0.78) result();
        if (duel.winner === 0) {
          loser.model.setLocalScale(1, 1, 1);
        }
        winner.model.setPosition(
          half * ratio * 0.31,
          (winner === current ? g.hero : cpu.hero) === 2
            ? 0.18 + 0.13 * Math.sin(g.t * 4)
            : 0,
          0,
        );
        winner.model.setEulerAngles(
          0,
          14 +
            orbit *
              [49, -36, 62, -28, 48][winner === current ? choice : cpu.hero],
          0,
        );
        loser.model.setPosition(half * ratio * 0.724, 0, -1);
        loser.model.setEulerAngles(0, -24, 0);
        if (duel.winner !== 0) loser.model.setLocalScale(0.74, 0.74, 0.74);
      }
    }
    drone.setPosition(g.tx, g.ty, -2.55 * clamp(2.85 - Math.abs(g.tx - g.x)));
    drone.setEulerAngles(
      0,
      -28 + Math.sin(g.t * 2) * 7,
      6 * Math.sin(g.t * 3) - g.spin,
    );
    drone.setLocalScale(1 + g.freeze * 2, 1 - g.freeze * 2, 1);
    shadows.forEach((e, i) => {
      const x = ended
          ? (i ? 0.724 : 0.32) * half * ratio
          : i
            ? (cpu?.x ?? g.tx)
            : g.x,
        y = i ? (cpu?.y ?? g.ty) : g.y;
      const h = (duel?.player.surfaces ?? platforms)
        .filter(([l, r, h]) => x >= l && x <= r && h <= y + 0.005)
        .sort((a, b) => a[2] - b[2])
        .at(-1)?.[2];
      e.enabled = h !== undefined;
      if (h !== undefined) {
        e.setPosition(x, h + 0.034, 0.17);
        const r = 1 / (1 + (y - h) * 0.17);
        const f = i ? cpu : g,
          load = ended || !f ? 0 : clamp(f.land / 0.17) + 0.36 * f.windup;
        e.setLocalScale(
          (3.77 + 0.49 * load) * r,
          1,
          (2.65 + 0.6 * r + 0.36 * load) * r,
        );
      }
    });
    if (!intro && !ended) replay?.capture(dt);
    if (params.has("review") && duel)
      Object.assign(window, {
        review: {
          time: duel.elapsed,
          cx,
          cy,
          half,
          ratio,
          freeze: duel.freeze,
          stage: active,
          actors: [duel.player, duel.cpu].map((f, i) => ({
            x: f.x,
            y: f.y,
            v: f.vx,
            ground: f.ground,
            action: f.action,
            frame: f.punch * 60,
            hits: f.hits,
            hurt: f.hurt,
            damage: f.percent,
            flash: f.flash,
            ix: f.ix,
            iy: f.iy,
            supported: f.surfaces.some(
              ([a, b, y]) =>
                f.x >= a - 0.01 && f.x <= b + 0.01 && Math.abs(f.y - y) < 0.01,
            ),
            bones: ["BootR", "BootL", "HandR", "HandL"].map((k) => {
              const v = (i ? partner : current).model
                .findByName(k)
                ?.getPosition();
              return v ? [v.x, v.y] : null;
            }),
          })),
        },
      });
    hud.style.opacity = intro ? "0" : String(1 - z);
    if (duel && cpu) {
      hud.classList.toggle("edgeLeft", g.x < -7 && g.y < 1.6);
      hud.classList.toggle("edgeRight", g.x > 6.2 && g.y < 1.6);
      $("#energy").textContent = duel.player.percent + "%";
      $("#damage").textContent = cpu.percent + "%";
      $("#dots").textContent = "♥".repeat(duel.player.lives);
      $(".right i").textContent = "♥".repeat(cpu.lives);
      guard.style.setProperty("--guard", duel.player.stamina * 100 + "%");
      guard.style.opacity = duel.player.evade > 0 ? ".58" : "1";
      for (const [i, f] of [duel.player, cpu].entries()) {
        const bar = i ? rightGauge : leftGauge;
        bar.hidden = false;
        if (!bar.hidden) {
          const v = f.gauge;
          bar.style.setProperty("--charge", 100 * v + "%");
          bar.classList.toggle("max", v >= 1);
        }
      }
      const msg = duel?.player.riposte
        ? "HIT · COUNTER"
        : g.hang
          ? "HIT · SHIELD · JUMP"
          : g.tech
            ? "RECOVERED!"
            : g.recovery
              ? choice === 0
                ? "FLASH STEP"
                : choice === 1
                  ? "RAGE LEAP"
                  : "COMEBACK"
              : duel.player.perfect
                ? "PERFECT DODGE"
                : duel.player.counter > 0
                  ? "COUNTER!"
                  : duel.banner > 0
                    ? duel.event
                    : duel.elapsed < 1.15 && !arcade
                      ? "DUEL"
                      : "";
      $("#callout").classList.toggle(
        "away",
        top > 2.6 && Math.abs((g.y >= cpu.y ? g : cpu).x) < 4,
      );
      $("#callout").textContent = msg;
      $("#callout").hidden = !msg;
    } else {
      $("#energy").textContent = Math.floor(100 - g.cd * 20) + "%";
      $("#damage").textContent = g.damage + "%";
      $(".right i").style.opacity = g.stun > 0 ? ".26" : "1";
      $("#dots").style.opacity = g.jumps === 2 ? "0" : "1";
      $("#dots").style.boxShadow = g.jumps === 1 ? "none" : "";
    }
    $("#special").style.setProperty(
      "--cd",
      g.cd ? 100 - (g.cd * 100) / (duel ? styles[choice].cd : 5) + "%" : "0%",
    );
    meter.hidden = !duel;
    if (duel)
      meter.textContent = g.cd
        ? Math.floor(100 - (g.cd * 100) / styles[choice].cd) + "%"
        : "MAX";
    $("#special svg").style.opacity = duel
      ? duel.player.skillLock
        ? ".42"
        : "1"
      : g.cd
        ? ".38"
        : "1";
    if (duel && duel.player.skillLock && g.cd)
      meter.textContent = duel.player.skillLock.toFixed(1) + "s";
    $("#special").classList.toggle("fullPower", !!duel && !g.cd);
    const seconds = duel ? Math.ceil(duel.time) : g.t;
    $("#pause span").textContent = [
      Math.floor(seconds / 60),
      Math.floor(seconds % 60),
    ]
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
  }
  if (school.active && duel) {
    school.draw(duel);
    $("#pause span").textContent = "∞";
  }
  effects(
    actor,
    cx,
    cy,
    half,
    quality,
    inspect || !!ended,
    duel,
    active,
    school.active && school.zones,
  );
  if (!reduced && duel && (intro || (ended && duel.winner))) {
    for (const [i, f] of [duel.player, duel.cpu].entries()) {
      if (ended && duel.winner !== (i ? -1 : 1)) continue;
      const pos = cam.camera!.worldToScreen(
        (i ? partner : current).model.getPosition(),
      );
      flourish(
        f.hero,
        pos.x,
        pos.y,
        ended ? duel.finish : 1.23 - intro - (i ? 0.11 : 0),
        f.dir,
        !!ended,
      );
    }
  }
}
let samples: number[] = [],
  last = performance.now(),
  fast = 0,
  slow = 0;
app.on("update", (dt: number) => {
  poll();
  if (guide.open) {
    last = performance.now();
    return;
  }
  if (match.open) {
    displayMatch(dt);
    last = performance.now();
    return;
  }
  if (story.update(dt)) {
    last = performance.now();
    return;
  }
  const now = performance.now();
  if (!dialog.open && !tour.open && !info.open && !lobby.hidden) {
    showcase(dt);
    last = now;
    return;
  }
  if (!dialog.open && !tour.open && !info.open && innerWidth > innerHeight) {
    if (duel && duel.winner === null)
      audio.music(
        active,
        duel.time < 23 ||
          (duel instanceof Brawl
            ? !duel.timed &&
              duel.visibleFighters.length <= 2 &&
              duel.visibleFighters.some((f) => f.lives === 1)
            : Math.min(duel.cpu.lives, duel.player.lives) === 1),
      );
    if (sequence.running) sequence.advanceMovie(dt);
    else if (intro) opening(dt);
    else if (inspect) preview(dt);
    else {
      if (school.active && !school.demo && school.rate === 3) {
        lag = step * school.ticks;
        school.ticks = 0;
      } else {
        let rate = 1;
        if (
          duel instanceof Brawl &&
          !duel.settings.humans &&
          !duel.settings.party &&
          !school.active &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          const attacker = duel.player;
          if (
            attacker.contactForce > 0.78 &&
            attacker.flash >= 0 &&
            attacker.flash < 0.11 &&
            !attacker.hitPause
          )
            rate = 0.56 + 0.44 * smooth(attacker.flash / 0.11);
        }
        lag += Math.min(0.1, dt) * school.speed * rate;
      }
      const key =
        Number(keys.has("KeyD") || keys.has("ArrowRight")) -
        Number(keys.has("KeyA") || keys.has("ArrowLeft"));
      aim();
      while (lag >= step) {
        if (duel) {
          const before = duel.cpu.percent;
          if (school.active) school.before(duel);
          if (network.battle) {
            if (!network.battle.countdown) netInput("");
          } else {
            // Give beginners a few seconds to practice before the first approach.
            if (
              learning() &&
              duel.elapsed < 8 &&
              !duel.cpu.percent &&
              !duel.player.percent &&
              !duel.cpu.outside
            ) {
              const brain =
                duel instanceof Brawl
                  ? duel.settings.count === 2 && duel.settings.mode === 0
                    ? duel.brains[1]
                    : null
                  : duel;
              if (brain) brain.decision = Math.max(brain.decision, 0.12);
            }
            duel.tick(school.demo ? 0 : axis || key);
            if (learning() && (!(duel instanceof Brawl) || !duel.countdown))
              observe(duel.player);
          }
          if (school.active && school.after(duel, before)) break;
          if (duel.ultimate) {
            const f = duel.ultimate;
            duel.ultimate = undefined;
            lead = f === duel.player;
            sequence.openMovie(f);
            if (sequence.running) {
              clear();
              lag = 0;
              break;
            }
          }
        } else g.tick(axis || key);
        lag -= step;
      }
    }
    draw(dt);
    guideFrame(
      duel?.player,
      !!duel &&
        !intro &&
        !sequence.running &&
        !school.active &&
        !hud.hidden &&
        duel.winner === null &&
        (!(duel instanceof Brawl) || duel.countdown <= 0),
    );
    samples.push(now - last);
    if (samples.length === 90) {
      const fps = 90000 / samples.reduce((a, b) => a + b),
        p95 = samples.sort((a, b) => a - b)[85];
      stats.textContent =
        Math.round(fps) + " FPS · p95 " + p95.toFixed(1) + " ms";
      slow = fps < 50 || p95 > 29 ? slow + 1 : 0;
      fast = fps > 58 && p95 < 20 ? fast + 1 : 0;
      if (!prefs.quality && fast >= 8 && quality > 0) {
        quality--;
        size();
        fast = 0;
      }
      if (!prefs.quality && slow >= 2 && quality < 2) {
        quality++;
        size();
        slow = 0;
      }
      samples = [];
    }
  }
  last = now;
});
size();
if (page === "splash") prepareTitle();
await choose(
  inspect
    ? Math.max(0, names.indexOf(params.get("hero") || ""))
    : page === "splash"
      ? 0
      : selected,
  page,
);
if (params.get("play") === "1" && !inspect) startRound();
if (inspect) preview(0);
if (lobby.hidden) draw();
else showcase(0);
if (page === "home" && params.has("royale")) {
  const wide = matchMedia("(orientation: landscape)");
  function openRoof() {
    if (!wide.matches) return;
    wide.removeEventListener("change", openRoof);
    $("#brawl").click();
    const index = districts.findIndex((w) => w.sky === params.get("map"));
    $<HTMLInputElement>(
      '#pickArena input[value="' + (firstDistrict + Math.max(0, index)) + '"]',
    ).checked = true;
    $<HTMLInputElement>("#matchLive").checked = index > 0;
    showRules();
  }
  wide.addEventListener("change", openRoof);
  openRoof();
}
if (page === "home" && params.has("classic")) story.openClassic();
app.once("frameend", () => {
  $("#loading").remove();
  performance.mark("ready");
  requestAnimationFrame(() => prepareOffline());
});
app.start();
