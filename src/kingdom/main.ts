import "./screen.css";
import { app } from "../render";
import { stage, veil } from "./stage";
import {
  Chapter,
  blank,
  fresh,
  key,
  roads,
  type Input,
  type Save,
} from "./journey";
import * as audio from "../audio";
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const canvas = $("#game");
document.body.replaceChildren($("#sky"), canvas, veil, $("#rotate"));
const actions = [
  "jump",
  "hit",
  "skill",
  "guard",
  "dash",
  "lift",
  "ult",
  "tag",
] as const;
type Action = (typeof actions)[number];
const icons = {
  tag: "M3 8H21L16 3M21 16H3L8 21",
  jump: "M5 17 12 10 19 17 M5 10 12 3 19 10",
  hit: "M4 14 3 8Q3 5 7 6V4Q8 2 11 4Q14 1 16 5Q20 3 20 8V14L15 21H8Z M7 6V10M11 4V9M16 5V9 M4 14 10 11 13 13 9 16",
  skill: "M14 2 4 14H11L9 22 20 9H13Z",
  dash: "M4 6 10 12 4 18 M12 6 18 12 12 18",
  lift: "M12 21V3M4 11 12 3 20 11",
  guard: "M12 2 21 6Q21 17 12 22Q3 17 3 6Z",
  ult: "M12 21 3 12Q-1 2 8 4L12 7 16 4Q25 2 21 12Z",
};
const keys: Record<string, Action> = {
  ArrowUp: "jump",
  Space: "jump",
  KeyA: "hit",
  KeyS: "skill",
  KeyD: "guard",
  KeyQ: "dash",
  KeyW: "lift",
  KeyE: "ult",
  KeyR: "tag",
};
const old = () => {
  try {
    const file = JSON.parse(localStorage.getItem(key) || "null");
    if (
      file &&
      Number.isInteger(file.part) &&
      roads[file.part] &&
      Array.isArray(file.beacons)
    )
      return file as Save;
  } catch {}
  return fresh();
};
let saveOK = true,
  store = old(),
  muted = false,
  running = false,
  paused = false,
  ready = false,
  touch = matchMedia("(pointer:coarse)").matches;
const songs = [0, 1].map((i) => {
  const track = new Audio("/kingdom-" + i + ".m4a");
  track.loop = true;
  track.preload = "metadata";
  track.volume = 0;
  return track;
});
let activeTrack = -1;
function soundtrack() {
  const next =
    !running || muted
      ? -1
      : j.boss ||
          j.chase ||
          j.flying ||
          j.memory ||
          j.showdown ||
          j.style >= 105
        ? 1
        : 0;
  if (next === activeTrack) return;
  activeTrack = next;
  for (const [i, track] of songs.entries()) {
    if (i !== next) {
      track.pause();
      continue;
    }
    track.volume = 0.38;
    track.play().catch(() => {});
  }
}
let lastPulse = 0;
function rumble() {
  if (
    performance.now() - lastPulse < 190 ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  lastPulse = performance.now();
  const motor = navigator.getGamepads?.()[0]?.vibrationActuator;
  if (motor?.playEffect)
    void motor
      .playEffect("dual-rumble", {
        duration: 74,
        strongMagnitude: 0.57,
        weakMagnitude: 0.29,
      })
      .catch(() => {});
  else if (touch) navigator.vibrate?.(22);
}
const j = new Chapter(
  store,
  () => {
    try {
      localStorage.setItem(key, JSON.stringify(store));
      saveOK = true;
    } catch {
      saveOK = false;
    }
  },
  (name) => {
    if (!running) return;
    if (name === "shatter") return audio.fracture();
    if (name === "heavy" || name === "block") rumble();
    if (name === "hit" || name === "heavy")
      audio.kingdomImpact(j.g.hero, name === "heavy", j.style, j.g.dir);
    if (name === "chime") return audio.towerBell();
    if (name === "heavy" || name === "hit")
      audio.contact(
        j.memory ? 1 : 0,
        j.g.action,
        name === "heavy" ? 1 : 0.6,
        j.g.dir,
      );
    if (name === "storm") audio.cue(j.memory ? 1 : 0, 0);
    audio.play(name === "hurt" ? "heavy" : name);
  },
);
document.body.insertAdjacentHTML(
  "beforeend",
  `

<div id="gameUI" hidden>
<div id="bars"><img src="/volt-face.webp" alt=""><div><b id="actor">VOLT</b> <small id="lvl"></small><meter min="0" max="100" id="hp" aria-label="Health"></meter><meter min="0" max="100" id="energy" aria-label="Heartstorm"></meter></div></div>
<div id="quest"><small id="place"></small><strong id="goal"></strong><i id="distance"></i></div>
<div id="styleRank" hidden><b id="grade"></b><span id="chain"></span><small id="moveName"></small><i></i></div>
<div id="pad"><i></i></div>
<div id="buttons">${actions.map((a) => '<button aria-label="' + a + '" id="' + a + '"><svg viewBox="0 0 24 24"><path d="' + icons[a] + '"/></svg></button>').join("")}</div>
<div id="help">← → Move　↑ Jump ×2　↕ I / K Depth　 A Strike　 S Surge　 D Guard　 Q Dash　 W Launch　 E Heartstorm　 R Swap</div>
</div>
<div id="sub"></div>
<button id="pause" hidden aria-label="Pause">Ⅱ</button><button id="skip" hidden>SKIP ›</button>
<div id="menu">
<small id="chapter">THE SHATTERED HEART　 /　 I</small>
<h1>The Fallen<br>Kingdom</h1>
<p id="note">The crown has taken Fury. Follow her heartbeat.</p>
<div id="row"><button id="play" disabled>Loading…</button><button id="restart" hidden>Restart</button><button id="sound" aria-label="Sound">Sound on</button></div>
<nav id="campaignLinks"><a href="/?home">‹ Main menu</a><a href="/?classic">Classic Story</a></nav>
</div>`,
);
document.getElementById("bootStyle")?.remove();
const btn = $("#play") as HTMLButtonElement;
const updateMenu = () => {
  const continuing = j.part > 0 || j.checkpoint > 0;
  const passage = j.part + 1 + " / " + roads.length + "   ·   " + j.row[0];
  $("#menu").style.setProperty(
    "--landscape",
    "url(/kingdom" + j.region + ".webp)",
  );
  $("#chapter").textContent = j.done
    ? "CHAPTER I　 /　 COMPLETE"
    : paused
      ? "PAUSED　 /　 " + passage
      : "THE SHATTERED HEART　 /　 I";
  $("#note").textContent = j.done
    ? "Titan is free. Beyond the ruins, the forest calls Fury’s name."
    : !saveOK
      ? "Storage unavailable. Keep this tab open to continue."
      : paused
        ? j.checkpoint
          ? "Saved at the last checkpoint."
          : "Reloading starts this passage from the beginning."
        : continuing
          ? passage +
            "  ·  " +
            (j.checkpoint
              ? Math.floor((j.checkpoint / j.end) * 100) + "%  ·  "
              : "") +
            j.save.beacons.length +
            (j.save.beacons.length === 1 ? " echo" : " echoes")
          : "The crown has taken Fury. Follow her heartbeat.";
  $("#restart").hidden = (!paused && !continuing) || j.done;
  btn.textContent = !ready
    ? "Loading…"
    : j.done
      ? "Play again"
      : paused
        ? "Resume"
        : continuing
          ? "Continue  ›"
          : "Begin  ›";
};
updateMenu();
const down = new Set<string>(),
  pressed = new Set<Action>();
const fingers = new Map<number, Action>();
let stick = -1,
  ax = 0,
  az = 0;
function clear() {
  down.clear();
  pressed.clear();
  fingers.clear();
  stick = -1;
  ax = az = 0;
  $("#pad i").style.transform = "none";
  document.querySelectorAll(".held").forEach((b) => b.classList.remove("held"));
}
function menu() {
  paused = true;
  running = false;
  soundtrack();
  clear();
  $("#menu").hidden = false;
  $("#pause").hidden = $("#skip").hidden = $("#gameUI").hidden = true;
  $("#sub").textContent = "";
  updateMenu();
  btn.focus();
}
function full() {
  if (touch && !document.fullscreenElement)
    document.documentElement
      .requestFullscreen?.({ navigationUI: "hide" })
      .then(() =>
        (
          screen.orientation as ScreenOrientation & {
            lock?: (s: string) => Promise<void>;
          }
        ).lock?.("landscape"),
      )
      .catch(() => {});
}
$("#rotate").onclick = full;
btn.onclick = () => {
  full();
  audio.unlock();
  if (j.done) {
    j.build();
    updateMenu();
  }
  paused = false;
  running = true;
  soundtrack();
  $("#menu").hidden = true;
  clear();
  btn.blur();
  audio.play(j.film ? "charge" : "blink");
};
$("#restart").onclick = () => {
  if (!confirm("Return to the first passage? Collected echoes will be kept."))
    return;
  store.part = 0;
  delete store.checkpoint;
  j.persist();
  j.build();
  btn.click();
};
$("#sound").onclick = () => {
  audio.toggle();
  muted = !audio.enabled;
  soundtrack();
  $("#sound").textContent = muted ? "Sound off" : "Sound on";
};
$("#pause").onclick = menu;
$("#skip").onclick = () => {
  if (j.film) j.skip();
};
window.addEventListener("blur", () => {
  if (running) menu();
});
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (!running) {
    if (e.code === "Enter" && document.activeElement === document.body)
      btn.click();
    return;
  }
  e.preventDefault();
  if (["KeyP", "Escape"].includes(e.code)) {
    menu();
    return;
  }
  if (j.film) {
    if (["Enter", "Space"].includes(e.code)) j.skip();
    return;
  }
  down.add(e.code);
  if (keys[e.code]) pressed.add(keys[e.code]);
});
window.addEventListener("keyup", (e) => down.delete(e.code));
const pad = $("#pad");
function move(e: PointerEvent) {
  if (e.pointerId !== stick) return;
  const b = pad.getBoundingClientRect();
  const x = (e.clientX - b.left - b.width / 2) / (0.38 * b.width),
    z = (e.clientY - b.top - b.height / 2) / (0.38 * b.height);
  const length = Math.max(1, Math.hypot(x, z));
  ax = x / length;
  az = z / length;
  $("#pad i").style.transform =
    "translate(" + ax * b.width * 0.33 + "px," + az * b.height * 0.33 + "px)";
}
pad.onpointerdown = (e) => {
  stick = e.pointerId;
  pad.setPointerCapture(stick);
  move(e);
};
pad.onpointermove = move;
pad.onlostpointercapture = (e) => {
  if (stick === e.pointerId) {
    stick = -1;
    ax = az = 0;
    $("#pad i").style.transform = "none";
  }
};
for (const a of actions) {
  const el = $("#" + a);
  el.onpointerdown = (e) => {
    e.preventDefault();
    fingers.set(e.pointerId, a);
    el.classList.add("held");
    el.setPointerCapture(e.pointerId);
    pressed.add(a);
  };
  el.onlostpointercapture = (e) => {
    fingers.delete(e.pointerId);
    el.classList.remove("held");
  };
}
document.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch") touch = true;
});
document.addEventListener("contextmenu", (e) => e.preventDefault());
function input(): Input {
  const p = navigator.getGamepads?.()[0],
    a = blank();
  const held = (key: string) => +down.has(key);
  const dead = (x: number) => (Math.abs(x) > 0.19 ? x : 0);
  a.x =
    dead(ax) || held("ArrowRight") - held("ArrowLeft") || dead(p?.axes[0] || 0);
  a.z =
    dead(az) ||
    held("ArrowDown") +
      held("KeyK") -
      held("KeyI") -
      (j.flying ? held("ArrowUp") : 0) ||
    dead(p?.axes[1] || 0);
  for (const [i, k] of actions.entries()) {
    const current = !!p?.buttons[[0, 2, 3, 4, 5, 1, 7, 6][i]]?.pressed;
    a[k] =
      pressed.has(k) ||
      (current && (!padKeys[i] || k === "guard" || k === "hit"));
    padKeys[i] = current;
  }
  a.guard ||= down.has("KeyD") || [...fingers.values()].includes("guard");
  a.hit ||= down.has("KeyA") || [...fingers.values()].includes("hit");
  pressed.clear();
  return a;
}
const padKeys: boolean[] = [];
let startHeld = false;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && running) menu();
});
window.addEventListener("resize", () => {
  if (innerHeight > innerWidth && running) menu();
});

function write(q: string, text: string) {
  const el = $(q);
  if (el.textContent !== text) el.textContent = text;
}
function hud() {
  const f = j.film,
    t = j.filmTime;
  document.body.classList.toggle("cinema", !!f);
  document.body.classList.toggle("touch", touch);
  $("#gameUI").hidden = !!f;
  $("#skip").hidden = !f;
  $("#pause").hidden = false;
  const name = j.memory ? "FURY" : "VOLT";
  if ($("#actor").textContent !== name) {
    write("#actor", name);
    ($("#bars img") as HTMLImageElement).src =
      "/" + name.toLowerCase() + "-face.webp";
  }
  document.body.classList.toggle("flight", j.flying);
  if (f) {
    write(
      "#sub",
      f === "gate"
        ? "THE REGENT   /   Keeper of the last bell"
        : f === "wake"
          ? t < 3
            ? "THE FALLEN KINGDOM"
            : t < 7.5
              ? "FURY   /   Volt… if you can hear me, run."
              : "VOLT   /   Fury!"
          : f === "titan"
            ? "TITAN   /   The last guardian"
            : f === "rise"
              ? "FURY   /   Climb the broken arm. Aim for the heart."
              : f === "crown"
                ? "VOLT   /   The crown is exposed!"
                : f === "heart"
                  ? t < 4
                    ? "HEARTSTORM"
                    : t < 6
                      ? ""
                      : "TITAN   /   I remember you both."
                  : j.part === 2
                    ? "FURY   /   The other side of the tower"
                    : j.row[0],
    );
    return;
  }
  write(
    "#place",
    j.boss
      ? "TITAN　 /　 " + ["THE AWAKENING", "THE COLLAPSE", "THE CROWN"][j.phase]
      : String(j.part + 1).padStart(2, "0") + "　/　" + j.row[0],
  );
  const gap = j.map.find((b) => b.type !== "loft" && b.x > j.g.x + 3);
  let goal = j.row[1] + "　›";
  if (j.flying)
    goal = touch
      ? "Steer up and down   ·   Strike the sentries"
      : "I / K to steer   ·   A to strike";
  else if (j.boss)
    goal = j.finishing
      ? "Strike to unleash Heartstorm"
      : j.clock < 1.1 && j.clock > -0.4
        ? ["Dodge the slam", "Jump over the wave", "Move to the near edge"][
            j.move
          ]
        : j.phase === 1 && j.g.y < 3
          ? "Climb the stone steps"
          : "Strike the exposed core";
  else if (j.showdown) {
    const e = j.regent!;
    goal =
      e.mode === "wind"
        ? e.cast! % 2
          ? "Jump over the shockwave"
          : "Dodge the charge"
        : "Defeat the Regent";
    write(
      "#place",
      "The Regent   /   " + Math.ceil((e.hp / e.max) * 100) + "%",
    );
  } else if (j.finishTime) goal = "Gate opened";
  else if (j.jumpCue) goal = j.jumpCue;
  else if (gap?.type === "+" && gap.x - j.g.x < 11)
    goal = "Jump onto the ledge";
  write("#goal", goal);
  $("#jump").classList.toggle(
    "prompt",
    goal === "Jump now" || goal === "Jump again",
  );
  $("#distance").style.width =
    (j.showdown
      ? (100 * j.regent!.hp) / j.regent!.max
      : j.boss
        ? j.bossHP
        : Math.max(0, (j.g.x / j.end) * 100)) + "%";
  $("#distance").style.background =
    j.boss || j.showdown ? "#ff6577" : "#70ffec";
  ($("#hp") as HTMLMeterElement).value = j.hp;
  ($("#energy") as HTMLMeterElement).value = j.energy;
  write(
    "#lvl",
    j.flying
      ? "✧ " + store.beacons.length
      : j.memory
        ? j.furyTime
          ? "RAGE " + Math.ceil(j.furyTime)
          : "✧ " + store.beacons.length
        : "◆".repeat(j.sparksHeld) + "◇".repeat(3 - j.sparksHeld),
  );
  const rank = $("#styleRank");
  rank.hidden = j.flying || !j.styleTime;
  if (!rank.hidden) {
    write("#grade", j.grade);
    write(
      "#chain",
      j.hits > 0 ? j.hits + (j.hits === 1 ? " HIT" : " HITS") : "STYLE",
    );
    write(
      "#moveName",
      j.memory && j.furyTime ? "RAGE  /  " + j.moveName : j.moveName,
    );
    rank.style.setProperty("--score", Math.min(1, j.style / 210) * 100 + "%");
    rank.style.setProperty(
      "--glow",
      j.memory && j.furyTime
        ? "#ff7299"
        : j.style >= 140
          ? "#ffce6d"
          : "#67edff",
    );
  }
  const other = j.memory ? "Volt" : "Fury";
  const tag = $("#tag");
  tag.hidden = !j.canTag;
  tag.setAttribute("aria-label", "Swap to " + other);
  tag.classList.toggle("volt", j.memory);
  tag.classList.toggle("cool", j.tagCD > 0.2);
  tag.classList.toggle("link", !j.tagCD && j.hitCD > 1.72);
  $("#ult").classList.toggle("twin", j.duetReady);
  $("#ult").classList.toggle("charged", j.energy === 100);
  $("#skill").classList.toggle("cool", !!j.skillCD);
  write(
    "#sub",
    j.respawn
      ? "Returning to safety…"
      : j.finishTime
        ? "Crown broken  ·  The gate is open"
        : j.duo
          ? "TWIN HEARTSTORM"
          : j.duetReady && !j.caught
            ? (touch
                ? "Tap ♥"
                : navigator.getGamepads?.()[0]
                  ? "RT"
                  : "Press E") + "  ·  Twin Heartstorm"
            : j.canTag && !j.tagCD && j.hitCD > 1.72 && !j.caught
              ? (touch
                  ? "Tap ⇄"
                  : navigator.getGamepads?.()[0]
                    ? "LT"
                    : "Press R") +
                "  ·  " +
                other +
                " follow-up"
              : !j.memory &&
                  j.sparksHeld === 3 &&
                  !j.skillCD &&
                  !j.caught &&
                  !j.flying
                ? (touch
                    ? "Tap ⚡"
                    : navigator.getGamepads?.()[0]
                      ? "Y"
                      : "Press S") + "  ·  Overcharge"
                : j.dodge
                  ? "Perfect dodge  ·  Strike now"
                  : j.hits > 0 &&
                      j.hitCD > 1.32 &&
                      !j.skillCD &&
                      !j.boss &&
                      !j.flying &&
                      !j.showdown
                    ? (touch ? "Tap ⚡" : "Press S") +
                      (j.memory
                        ? " for a seismic throw"
                        : " for chain lightning")
                    : j.counter > 0
                      ? touch
                        ? "Perfect guard  ·  Tap the fist"
                        : "Perfect guard  ·  Press A"
                      : j.part === 0 && j.g.x > 14 && j.g.x < 30 && !j.hits
                        ? touch
                          ? "Tap ↑ to launch, then hold the fist"
                          : "W to launch, then hold A"
                        : j.part === 0 && j.g.x > 66 && j.g.x < 92
                          ? "Keep running  ·  The bridge is falling"
                          : j.echoPulse
                            ? "Echo recovered   ·   Health & power restored"
                            : j.sayTime
                              ? j.line
                              : j.part === 0 && j.g.x < 13
                                ? touch
                                  ? "Move right   ·   Hold the fist to chain hits"
                                  : "Move right   ·   Hold A to chain hits"
                                : j.part === 0 && j.g.x > 34 && j.g.x < 54
                                  ? touch
                                    ? "Jump again near the top of your jump"
                                    : "Press ↑ again near the top of your jump"
                                  : j.part === 0 && j.g.x > 95 && j.g.x < 113
                                    ? touch
                                      ? "Tap » to dodge an attack"
                                      : "Press Q to dodge an attack"
                                    : j.part === 1 && j.g.x < 24
                                      ? touch
                                        ? "Slide the stick up or down to sidestep"
                                        : "Use I and K to sidestep"
                                      : !j.flying && j.energy === 100
                                        ? touch
                                          ? "Tap ♥ for Heartstorm"
                                          : "Press E for Heartstorm"
                                        : "",
  );
}
try {
  const draw = await stage(j);
  ready = true;
  btn.disabled = false;
  updateMenu();
  let lag = 0;
  app.on("update", (dt: number) => {
    const start = !!navigator.getGamepads?.()[0]?.buttons[9]?.pressed;
    if (start && !startHeld) {
      if (!running) btn.click();
      else if (j.film) j.skip();
      else menu();
    }
    startHeld = start;
    if (!running || innerHeight > innerWidth) return;
    lag += Math.min(0.075, dt);
    while (lag >= 1 / 100) {
      j.step(0.01, input());
      lag -= 0.01;
    }
    if (j.done) {
      menu();
      return;
    }
    if (!muted) {
      soundtrack();
      if (songs[activeTrack]?.error)
        audio.music(
          j.chase || j.boss ? 2 : [3, 0, 4][j.region],
          j.boss || j.chase,
        );
    }
    draw(dt);
    hud();
  });
  app.start();
} catch (err) {
  console.error(err);
  $("#note").textContent = "The kingdom could not load. Check your connection.";
  btn.disabled = false;
  btn.textContent = "Retry";
  btn.onclick = () => location.reload();
}
