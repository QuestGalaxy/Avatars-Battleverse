import { techniques } from "./schools";
import { titles } from "./links";
import { styles, type Fighter } from "./duel";
import { actions, codes, keyLabel } from "./party";
import { prefs, padKeys } from "./station";
import "./guide.css";

const el = (id: string) => document.getElementById(id)!;
const book = el("guide") as HTMLDialogElement;
const coach = el("coach");
const strip = el("keyStrip");
const byInput = () => document.documentElement.dataset.input;
let district = false;
const lessons = [
  "Move left or right",
  "Jump",
  "Strike",
  "Stand still & shield",
];
const lessonKeys = [5, 0, 1, 3, 2];
const saved = "battleverse-first-steps";
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
let progress = Math.min(5, Math.max(0, parseInt(read(saved) ?? "0", 10) || 0)),
  showKeys = read("battleverse-keys") !== "off";
let hero = 0,
  solo = false,
  visible = false,
  doneUntil = 0;
const down = new Set<number>();
const names = ["volt", "fury", "aero", "ion", "blaze"];

function legend() {
  if (byInput() === "pad")
    return [...prefs.buttons.map((i) => padKeys()[i]), "←", "→", "↑", "↓"];
  if (byInput() === "touch")
    return ["↑↑", "Hit", "⚡", "Shield", "—", "←", "→", "↑", "↓"];
  return prefs.keys.map(keyLabel);
}
function cap(i: number, labels: string[]) {
  // Key labels come from local preferences, never inject arbitrary markup.
  const key = document.createElement("kbd");
  key.dataset.bind = String(i);
  key.textContent = labels[i];
  return key.outerHTML;
}
function paint() {
  for (const e of document.querySelectorAll<HTMLElement>("[data-bind]"))
    e.classList.toggle("lit", down.has(Number(e.dataset.bind)));
}
function showStep() {
  const keys = legend();
  const i = lessonKeys[progress];
  el("skipTips").hidden = progress >= 5;
  if (progress >= 5) {
    el("taskText").textContent = "✓  Ready to fight!";
    return;
  }
  el("taskText").innerHTML =
    "<small>" +
    (progress + 1) +
    " / 5</small> " +
    (progress === 0
      ? byInput() === "keyboard"
        ? cap(5, keys) + cap(6, keys)
        : "↔"
      : progress === 4
        ? cap(7, keys) + " + " + cap(2, keys)
        : cap(i, keys)) +
    " " +
    (progress === 4 ? techniques[hero][1] : lessons[progress]);
  paint();
}
let rendered = "";
function draw() {
  const type = byInput(),
    keys = legend();
  const key = [type, hero, showKeys, progress, ...keys].join("|");
  if (key === rendered) return;
  rendered = key;
  const k = (i: number) => cap(i, keys);
  const pad = type === "pad",
    touch = type === "touch";
  el("deviceName").textContent = pad
    ? padKeys()[0] === "×"
      ? "PLAYSTATION"
      : "GAMEPAD"
    : touch
      ? "TOUCH"
      : "KEYBOARD";
  const keyboard = !pad && !touch;
  el("moveKeys").innerHTML =
    "<div>" + k(keyboard ? 0 : 7) + "</div>" + k(5) + k(8) + k(6);
  el("moveHint").textContent = district
    ? keyboard
      ? "W A S D · Move in any direction"
      : "Move in any direction"
    : pad
      ? "Left stick or D-pad"
      : touch
        ? "Drag the joystick"
        : keys[0] +
          " Jump · " +
          keys[5] +
          " " +
          keys[6] +
          " Move · " +
          keys[8] +
          " Drop";
  el("actionKeys").innerHTML = keyboard
    ? [9, 7, 4, 1, 2, 3]
        .map(
          (i, n) =>
            "<span>" +
            k(i) +
            ["Grab", "Aim up", "Taunt", "Strike", "Power", "Shield"][n] +
            "</span>",
        )
        .join("")
    : actions
        .map((name, i) =>
          touch && i === 4
            ? ""
            : "<span>" +
              k(i) +
              (touch ? ["Jump", "Strike", "Power", "Block"][i] : name) +
              "</span>",
        )
        .join("");
  el("guideName").textContent =
    names[hero].toUpperCase() + " · " + styles[hero].title;
  const img = el("guideFace") as HTMLImageElement;
  img.src = "/" + names[hero] + "-face.webp";
  const dirs = ["Forward", k(7), k(8), "Back"];
  el("moveList").innerHTML = techniques[hero]
    .map(
      (name, i) =>
        "<div><span>" + dirs[i] + " + " + k(2) + "</span>" + name + "</div>",
    )
    .join("");
  el("comboList").innerHTML = titles[hero]
    .map(
      (name, i) =>
        "<div><span>" +
        k(1) +
        " › " +
        ["", k(7) + " + ", k(8) + " + ", "Fwd + "][i] +
        k(1) +
        " › " +
        k(1) +
        "</span>" +
        name +
        "</div>",
    )
    .join("");
  el("guideNote").innerHTML =
    (keyboard
      ? k(9) + " to grab. Hold " + k(7) + " to aim up without jumping."
      : "Hold " + k(3) + " + " + k(1) + " to grab.") +
    " At MAX, release direction and press " +
    k(2) +
    " for your Ultimate." +
    (hero < 2
      ? " On hit two, press Back + " +
        k(1) +
        " for " +
        (hero === 0 ? "Flash Chase." : "Crimson Bounce.")
      : "");
  el("stepsToggle").textContent = progress >= 5 ? "Replay tips" : "Skip tips";
  el("keysToggle").textContent = showKeys ? "Hide key bar" : "Show key bar";
  el("keysToggle").hidden = touch;
  const move = keyboard ? k(5) + k(6) : "↔";
  strip.innerHTML =
    "<div>" +
    move +
    " Move " +
    k(0) +
    " Jump " +
    (district ? "" : keyboard ? k(8) + " Drop " + k(7) + " Aim" : "") +
    "</div><div>" +
    k(1) +
    " Strike " +
    k(2) +
    " Power " +
    k(3) +
    " Shield " +
    (keyboard ? k(9) + " Grab " : "") +
    k(4) +
    ' Taunt <button id="quickGuide">' +
    (pad ? "Select" : "F1") +
    " · Moves</button></div>";
  el("quickGuide").onclick = toggleGuide;
  const tip =
    "<b>" +
    techniques[hero][1] +
    "</b> &nbsp; " +
    k(7) +
    " + " +
    k(2) +
    " &nbsp; · &nbsp; " +
    k(0) +
    " Jump &nbsp; " +
    k(1) +
    " Strike &nbsp; " +
    k(3) +
    " Shield";
  el("battleTip").innerHTML = tip;
  el("duelTip").innerHTML = tip;
  showStep();
  paint();
}
let toggleGuide = () => {};
export function setupGuide(
  getHero: () => number,
  freeze: () => void,
  isOnline: () => boolean,
) {
  toggleGuide = () => {
    if (document.querySelector("#station[open],#layout[open]")) return;
    if (book.open) {
      book.close();
      return;
    }
    freeze();
    hero = getHero();
    el("onlineNote").hidden = !isOnline();
    draw();
    book.showModal();
  };
  el("openGuide").onclick = el("pauseGuide").onclick = toggleGuide;
  el("closeGuide").onclick = () => book.close();
  el("stepsToggle").onclick = () => {
    progress = progress >= 5 ? 0 : 5;
    write(saved, String(progress));
    doneUntil = 0;
    draw();
  };
  el("keysToggle").onclick = () => {
    showKeys = !showKeys;
    write("battleverse-keys", showKeys ? "on" : "off");
    draw();
  };
  el("skipTips").onclick = () => {
    progress = 5;
    write(saved, "5");
    doneUntil = 0;
    coach.hidden = true;
  };
  el("editKeys").onclick = () => el("configure").click();
  window.addEventListener("bindingschange", draw);
  window.addEventListener("movesguide", toggleGuide);
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.code === "F1") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) toggleGuide();
        return;
      }
      if (book.open || !visible) return;
      const i = (e.isTrusted ? prefs.keys : codes).indexOf(e.code);
      if (i >= 0 && !down.has(i)) {
        down.add(i);
        paint();
      }
    },
    true,
  );
  window.addEventListener(
    "keyup",
    (e) => {
      const i = (e.isTrusted ? prefs.keys : codes).indexOf(e.code);
      if (down.delete(i)) paint();
    },
    true,
  );
  window.addEventListener("blur", clearKeys);
  book.addEventListener("close", clearKeys);
  draw();
}
export function clearKeys() {
  if (down.size) {
    down.clear();
    paint();
  }
}
export function startGuide(id: number, teach: boolean, neon = false) {
  district = neon;
  lessons[0] = neon ? "Move in any direction" : "Move left or right";
  hero = id;
  solo = teach;
  visible = false;
  doneUntil = 0;
  coach.hidden = strip.hidden = true;
  clearKeys();
  draw();
}
export function learning() {
  return solo && progress < 5;
}
export function observe(f: Fighter) {
  if (!learning() || !f.lives) return;
  const success =
    progress === 0
      ? Math.hypot(f.stick, district ? f.vertical : 0) > 0.32 &&
        !f.hurt &&
        Math.hypot(f.vx, f.vz) > 0.5
      : progress === 1
        ? !f.ground && f.jumps > 0 && f.vy > 1 && !f.hurt
        : progress === 2
          ? f.punch >= 0 && f.skillLock <= 0
          : progress === 3
            ? f.guard
            : f.action === "vault" && f.punch >= 0;
  if (success) {
    rendered = "";
    progress++;
    write(saved, String(progress));
    if (progress === 5) doneUntil = performance.now() + 1800;
    showStep();
  }
}
export function guideFrame(f: Fighter | undefined, playing: boolean) {
  if (!playing) {
    if (visible) {
      coach.hidden = strip.hidden = true;
      visible = false;
    }
    return;
  }
  const touch = byInput() === "touch";
  if (strip.hidden !== (!showKeys || touch)) strip.hidden = !showKeys || touch;
  if (!visible) {
    visible = true;
    showStep();
  }
  const hide =
    !solo || !f || !f.lives || (progress >= 5 && performance.now() > doneUntil);
  if (coach.hidden !== hide) coach.hidden = hide;
}
