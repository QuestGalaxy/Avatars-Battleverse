import { keyLabel } from "./party";
import { prefs } from "./station";
import {
  Journey,
  chooseHero,
  crew,
  chapters,
  magic,
  regions,
  key,
  restore,
  upgrade,
  level,
  points,
  plus,
  relics,
  rarity,
} from "./saga";
import * as audio from "./audio";
import { StoryScene } from "./storyScene";
import "./story.css";
const el = (s: string) => document.querySelector<HTMLElement>(s)!;
const ui = document.createElement("section"),
  panel = document.createElement("dialog");
panel.id = "atlas";
panel.setAttribute("aria-label", "Heart Base");
ui.id = "journey";
ui.hidden = true;
document.body.append(ui, panel);
ui.innerHTML = `<div id="trail"><div id="life"><img alt=""><div><b></b><meter aria-label="Health" min="0"></meter><meter aria-label="Energy" min="0" max="100"></meter></div></div><div id="goal"><small id="routeName"></small><b id="task"></b><progress id="distance" aria-label="Progress to gate"></progress></div><button id="camp" aria-label="Pause and open map">Ⅱ</button>
<div id="sHint" role="status"></div><div id="powers"></div></div>
<div id="film"><button id="fast">SKIP ›</button><div id="line"></div></div><div id="summary"></div>`;
let saved = true;
function read() {
  try {
    return restore(localStorage.getItem(key));
  } catch {
    saved = false;
    return restore(null);
  }
}
const s = read();
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(s));
    saved = true;
  } catch {
    saved = false;
  }
}
const buttons = new Set<string>();
let scene: StoryScene | undefined,
  q: Journey | undefined,
  busy = false,
  tab = 0,
  selected = s.chapter,
  mode = "",
  phrase = "",
  lag = 0;
const num = (n: number) => String(n + 1).padStart(2, "0");
function label() {
  el("#story").innerHTML =
    `<span>◆ &nbsp;STORY</span><small>CH. I</small>`;
  document.body.style.setProperty(
    "--homeStory",
    `url('/${chapters[s.chapter][3]}.webp')`,
  );
}
label();
function show(t = 0) {
  tab = t;
  resetControls();
  talk("");
  const a = chapters[selected],
    h = crew[s.hero],
    rank = s.gear[s.hero];
  const list = Object.keys(s.flags),
    count = (k: string) => list.filter((v) => v.includes(k)).length;
  const achievements = [
    ["First Step", s.done > 0],
    ["Lost Memories", count("quest") >= 1],
    ["Vault Hunter", count("secret") >= 5],
    ["Together", s.done >= 8],
    ["Voice of the Heart", !!s.ending],
  ];
  const row = (v: string, i: number) =>
    `<button data-tab="${i}" aria-pressed="${t === i}">${v}</button>`;
  const unlocked = selected <= s.done;
  const pos = [
    [9, 66],
    [22, 40],
    [36, 57],
    [46, 79],
    [61, 69],
    [79, 79],
    [91, 51],
    [77, 25],
    [58, 34],
    [43, 15],
  ];
  const completed = selected < s.done;
  const stage = s.checks[selected];
  const route = stage === 3 ? "Boss" : "Route " + (stage + 1);
  const title = ["WORLD MAP", "HEROES", "INVENTORY", "JOURNAL"][t];
  panel.style.setProperty("--tone", "#" + a[4]);
  panel.style.setProperty("--land", `url('/${a[3]}.webp')`);
  const locks = [0, 2, 4, 6, 8];
  const portraits = crew
    .map(
      (n, i) =>
        `<button data-hero="${i}" aria-pressed="${i === s.hero}" ${s.done < locks[i] ? "disabled" : ""}><img src="/${n}-face.webp" alt="">${n.toUpperCase()}${s.done < locks[i] ? " · " + num(locks[i] - 1) : ""}</button>`,
    )
    .join("");
  const playable = unlocked && !busy;
  panel.innerHTML = `<header><button id="leave" aria-label="Back">‹</button><h1>${title}</h1><a id="fallen" href="/?kingdom">✦ Fallen Kingdom ›</a><div>♥ ${s.done}/10 &nbsp; ◈ ${s.coins} &nbsp; LV ${level(s)}</div></header>
 <nav>${["Map", "Team", "Inventory", "Journal"].map(row).join("")}</nav>
 <section>${
   t === 0
     ? `<div class="constellation"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pos.join(" ")}" fill="none" stroke="#fff9cc" stroke-width=".56" stroke-dasharray="1.4 1.2"/></svg>${pos.map(([x, y], i) => `<button data-node="${i}" style="left:${x}%;top:${y}%;--sky:url('/${chapters[i][3]}.webp')" class="${i > s.done ? "sealed" : ""}" aria-pressed="${i === selected}" aria-label="${chapters[i][0]}">${num(i)}${s.done > i ? "✓" : ""}</button>`).join("")}</div>
 <article><small>WORLD ${num(selected)} / 10 · ${!unlocked ? "LOCKED" : completed ? "COMPLETE" : stage === 3 ? "BOSS" : "ROUTE " + (stage + 1)}</small><h2>${a[0]}</h2>
 <strong>${unlocked ? "Defeat " + a[1] : "First clear " + chapters[selected - 1][0]}</strong>
 <p>${!unlocked ? "Defeat " + chapters[selected - 1][1] + " to unlock this world." : stage === 3 ? "Dodge the attack. Move in and strike when the shield drops." : "Follow the gates to the right. Enemies and seals are optional."}</p>
 <small>Reward · ${a[2]}</small>
 <div id="paths">${[0, 1, 2, 3].map((i) => `<button data-zone="${i}" aria-label="${i === 3 ? a[1] + " boss fight" : "Route " + (i + 1)}" ${i === stage && !completed && unlocked ? 'aria-current="step"' : ""} ${!playable || (selected >= s.done && s.checks[selected] < i) ? "disabled" : ""}>${completed || i < stage ? "✓ " : ""}${i === 3 ? "BOSS" : i + 1}</button>`).join("")}</div>
 <button class="sun" id="depart" ${playable ? "" : "disabled"}>${busy ? "LOADING" : !unlocked ? "LOCKED" : stage ? route.toUpperCase() + " ›" : completed ? "REPLAY ›" : "START ›"}</button></article>`
     : t === 1
       ? `<div class="rack"><div class="portraits">${portraits}</div><h2>${h.toUpperCase()} · ${points(s)} skill point${points(s) === 1 ? "" : "s"}</h2><div class="skillset">${["Power", "Agility", "Spirit"].map((k, i) => `<button data-up="${i}" ${points(s) && s.levels[i] < 16 ? "" : "disabled"}>${k} +${s.levels[i]}<p>${["Hit damage", "Run and jump", "Health and energy"][i]}</p><progress aria-label="${k}" max="16" value="${s.levels[i]}"></progress></button>`).join("")}</div><p>Team level ${level(s)} / 50 · ${level(s) === 50 ? "Complete" : (s.xp % 260) + " / 260 XP"} · Spend points separately for each hero.</p></div>`
       : t === 2
         ? `<div class="rack"><div class="portraits">${portraits}</div><h2>${relics[s.hero]} · ${rarity[rank]}</h2><p>+${2 * (rank + 1)} damage per hit · ${s.wear ? ["Charge energy", "Fire aura", "Spread wings", "Slow time", "Heal"][s.hero] : "In bag"}</p><div class="skillset"><button id="equip">${s.wear ? "Unequip" : "Equip"}</button><button data-up="3" ${rank === 4 || s.coins < 25 * (rank + 1) ? "disabled" : ""}>${rank === 4 ? "Max level" : "Upgrade · ◈ " + 25 * (rank + 1)}</button><button id="dye">Skin · ${["Original", "Polar", "Night"][s.skin]}</button></div><p>${
             chapters
               .slice(0, s.done)
               .map((a) => a[2])
               .join(" · ") || "Titan guards the first permanent power."
           }</p></div>`
         : `<div class="rack"><h2>The Shattered Heart ${s.cycle ? "· NG+ " + s.cycle : ""}</h2><p>Head right through three gates. Defeat the boss to unlock the next world. Seals, chests and fights earn bonuses. Hold shield at a purple gate to enter a bonus cave.</p><p>◈ ${count("chest")} chests · ✧ ${count("shard")} memories · ◆ ${count("secret")}/30 hidden vaults · ${count("cavern")}/30 caves</p><p>${achievements.map(([n, on]) => (on ? "★ " : "☆ ") + n).join("　")}</p><p><span id="storyKeys"></span> · P pause</p><button id="prologue">Watch intro</button> ${s.done === 10 && s.ending ? `<button id="plus">New Game +</button> · ${s.ending === "one" ? "United Hearts" : "Free Worlds"}` : ""}</div>`
 }</section>
 <footer>${!saved ? "Saving unavailable · Local storage disabled" : q ? "" : "HEART BASE /　 " + h.toUpperCase()}${q ? '<button id="atlasHome">Main menu</button> <button id="resumePath">Resume ›</button>' : ""}</footer>`;
  const legend = document.getElementById("storyKeys");
  if (legend)
    legend.textContent = [
      ["Move", 5],
      ["", 6],
      ["Jump", 0],
      ["Hit", 1],
      ["Power", 2],
      ["Shield", 3],
      ["Aim up", 7],
      ["Down", 8],
    ]
      .map(([name, i]) => name + " " + keyLabel(prefs.keys[+i]))
      .join("  ");
  if (!panel.open) panel.showModal();
}
function talk(line: string) {
  if (line === phrase) return;
  phrase = line;
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  if (!line || !audio.enabled) return;
  const voice = speechSynthesis
    .getVoices()
    .find((v) => /^en(?:-|$)/i.test(v.lang) && v.localService);
  if (voice) {
    const u = new SpeechSynthesisUtterance(line);
    u.lang = voice.lang;
    u.voice = voice;
    u.rate = 1.08;
    speechSynthesis.speak(u);
  }
}
async function launch(zone: number, prologue = false) {
  if (busy) return;
  busy = true;
  show(0);
  try {
    const next = new StoryScene();
    await next.init(s.hero, selected, prologue || !s.seen);
    stop();
    s.chapter = selected;
    label();
    save();
    scene = next;
    q = new Journey(s, save, audio.play);
    if (prologue) {
      q.zone = 0;
      q.build();
      q.scene("opening");
    } else if (q.zone !== zone) {
      q.zone = zone;
      q.build();
    }
    mode = "";
    scene.enter();
    ui.hidden = false;
    panel.close();
    el("#life img").setAttribute("src", "/" + crew[s.hero] + "-face.webp");
    update(0);
  } catch (e) {
    console.error(e);
    busy = false;
    show();
    el("#atlas footer").textContent =
      "World failed to load. Check your connection and try again.";
  } finally {
    busy = false;
  }
}
function stop() {
  if (q) controlsVisible(false);
  talk("");
  resetControls();
  scene?.leave();
  scene = undefined;
  q = undefined;
  ui.hidden = true;
  lag = 0;
}
panel.onclick = (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b || busy) return;
  const d = b.dataset;
  if (d.tab) {
    show(+d.tab);
    el('[data-tab="' + d.tab + '"]').focus();
    return;
  }
  if (d.node) {
    selected = +d.node;
    show();
    el('[data-node="' + d.node + '"]').focus();
    return;
  }
  if (d.zone) return void launch(+d.zone);
  if (d.hero) {
    if (q && s.hero !== +d.hero) stop();
    chooseHero(s, +d.hero);
  } else if (d.up) upgrade(s, +d.up);
  else
    switch (b.id) {
      case "depart":
        return void launch(s.checks[selected]);
      case "prologue":
        selected = 0;
        return void launch(0, true);
      case "leave":
      case "resumePath":
        panel.close();
        return;
      case "atlasHome":
        stop();
        panel.close();
        return;
      case "equip":
        s.wear = !s.wear;
        break;
      case "dye":
        if (s.done < 1) {
          el("#atlas footer").textContent = "Defeat Titan to unlock skins.";
          return;
        }
        s.skin = (s.skin + 1) % 3;
        break;
      case "plus":
        if (b.textContent !== "Confirm · Reset worlds") {
          b.textContent = "Confirm · Reset worlds";
          return;
        }
        stop();
        plus(s);
        selected = 0;
        tab = 0;
        break;
      default:
        return;
    }
  save();
  label();
  show(tab);
};
panel.oncancel = (e) => {
  if (busy) e.preventDefault();
};
el("#story").onclick = () => location.assign("/?kingdom");
export function openClassic() {
  selected = s.chapter < s.done && s.done < 10 ? s.done : s.chapter;
  show();
}
el("#camp").onclick = () => {
  selected = s.chapter;
  show();
};
el("#fast").onclick = () => q?.skip();
el("#summary").onclick = (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b || !q || busy) return;
  if (b.id === "retryMap") {
    selected = q.id;
    stop();
    show();
    return;
  }
  if (b.id === "retry") {
    q.retry();
    mode = "";
    return;
  }
  if (b.id === "continueWorld" && q.mode === "reward" && q.id < 9) {
    selected = q.id + 1;
    return void launch(s.checks[selected]);
  }
  if (b.id === "nextPath") {
    selected = Math.min(9, q.id + 1);
    stop();
    show();
    return;
  }
  if (b.dataset.end) {
    s.ending = b.dataset.end;
    save();
    q.scene("ending");
  }
};
function press(code: string) {
  if (!q || panel.open) return;
  if (code === "KeyP" || code === "Escape") {
    selected = s.chapter;
    show();
    return;
  }
  if (!q.playing) {
    if (code === "Enter" || code === "Space") q.skip();
    return;
  }
  buttons.add(code);
  q.g.stick = axisX();
  q.g.vertical = axisY();
  if (code === "KeyL" && !q.guardPressed) {
    q.g.defend(q.g.stick);
    q.guardPressed = true;
  }
  if (code === "KeyJ") q.strike(true);
  if (code === "Space") q.jump();
  if (code === "KeyK") q.special();
}
let stickX = 0,
  stickY = 0;
function axisX() {
  return stickX || +buttons.has("KeyD") - +buttons.has("KeyA");
}
function axisY() {
  return stickY || +buttons.has("KeyW") - +buttons.has("KeyS");
}
export function analog(x: number, y: number) {
  if (!q) return;
  stickX = x;
  stickY = y;
  q.g.stick = x;
  q.g.vertical = y;
}
function up(k: string, cancel = false) {
  if (!buttons.delete(k) || !q) return;
  if (k === "Space") q.g.jumpUp();
  if (k === "KeyJ") q.g.unpress(!cancel);
  if (k === "KeyL") {
    q.g.release();
    q.guardPressed = false;
  }
}
export function resetControls() {
  for (const k of buttons) up(k, true);
  stickX = stickY = 0;
  el("#pad b").style.transform = "";
}
const controls = el("main");
function controlsVisible(on: boolean) {
  controls.hidden = !on;
  controls.inert = false;
  controls.classList.toggle("expedition", on);
  if (on) {
    controls.style.opacity = "1";
    el("#guard").hidden = false;
  }
}
for (const [name, k] of Object.entries({
  jump: "Space",
  strike: "KeyJ",
  special: "KeyK",
  guard: "KeyL",
})) {
  const btn = el("#" + name);
  btn.addEventListener(
    "pointerdown",
    (e) => {
      if (!q) return;
      e.stopImmediatePropagation();
      btn.setPointerCapture(e.pointerId);
      press(k);
    },
    true,
  );
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    btn.addEventListener(
      type,
      (e) => {
        if (!q) return;
        e.stopImmediatePropagation();
        up(k, type !== "pointerup");
      },
      true,
    );
  btn.addEventListener(
    "click",
    (e) => {
      if (!q) return;
      e.stopImmediatePropagation();
      if (!e.detail) {
        press(k);
        up(k);
      }
    },
    true,
  );
}
const code = (s: string) =>
  s === "ArrowUp"
    ? "KeyW"
    : s === "ArrowDown"
      ? "KeyS"
      : s === "ArrowLeft"
        ? "KeyA"
        : s === "ArrowRight"
          ? "KeyD"
          : s;
window.addEventListener("keydown", (e) => {
  if (!q || panel.open || e.repeat || el("#guide").hasAttribute("open")) return;
  if (
    e.target instanceof HTMLButtonElement &&
    ["Enter", "Space"].includes(e.code) &&
    !q.playing
  )
    return;
  if (
    [
      "KeyW",
      "KeyS",
      "KeyA",
      "KeyD",
      "KeyJ",
      "KeyK",
      "KeyL",
      "Space",
      "Escape",
      "KeyP",
      "Enter",
    ].includes(code(e.code))
  ) {
    e.preventDefault();
    press(code(e.code));
  }
});
window.addEventListener("keyup", (e) => up(code(e.code)));
window.addEventListener("blur", () => resetControls());
document.addEventListener("visibilitychange", () => {
  if (document.hidden && q && !panel.open && q.playing) show();
});
function hud(j: Journey) {
  if (controls.hidden === j.playing) controlsVisible(j.playing);
  const ch = chapters[j.id],
    g = j.g;
  if (mode !== j.mode) {
    mode = j.mode;
    resetControls();
    talk("");
    label();
    el("#trail").hidden = !j.playing;
    el("#film").hidden = ![
      "opening",
      "challenge",
      "fall",
      "transform",
    ].includes(mode);
    const end = el("#summary");
    end.hidden = !["lost", "reward", "ending"].includes(mode);
    if (!end.hidden) {
      const failed = mode === "lost",
        done = mode === "ending";
      const words = failed
        ? j.zone === 3
          ? "Restart the boss fight at full health."
          : "Continue from the last safe platform at full health."
        : done
          ? s.ending === "one"
            ? "Ten islands rose into one sky. Omega’s heart now beats in all of us."
            : "A different light shines above each island. Paths now connect the worlds where walls once stood."
          : ch[6];
      end.innerHTML = `<small>${failed ? ch[0] : done ? "THE END" : "◆ " + ch[2] + " unlocked"}</small><h2>${failed ? "RESPAWN" : done ? "A NEW DAWN" : ch[1].toUpperCase() + " DEFEATED"}</h2><p>${words}</p>${!failed && !done && j.id === 9 ? '<button data-end="one">Unite the hearts</button> <button data-end="many">Free the worlds</button>' : `<button class="sun" id="${failed ? "retry" : "nextPath"}">${failed ? (j.zone === 3 ? "Try again" : "Continue ›") : "Back to map ›"}</button>`}`;
      if (failed) {
        el("#retry").insertAdjacentHTML(
          "afterend",
          ' <button id="retryMap">Map</button>',
        );
      }
      if (!failed && !done && j.id < 9) {
        el("#nextPath").className = "";
        el("#nextPath").insertAdjacentHTML(
          "beforebegin",
          '<button class="sun" id="continueWorld">Next world ›</button> ',
        );
      }
      talk(words);
      if (!failed) audio.play("victory");
    }
  }
  if (!el("#film").hidden) {
    const line =
      mode === "opening"
        ? [
            "The Heart Core shattered into ten pieces.",
            "All five of us fell from the sky.",
            "VOLT… Can you hear me?",
            "Wake up. Titan holds the first shard in his heart.",
          ][Math.min(3, Math.floor(j.time / 3))]
        : mode === "challenge"
          ? ch[5]
          : mode === "fall"
            ? "Heart shard found"
            : crew[g.hero].toUpperCase() + " · SUPER FORM";
    el("#line").textContent = line;
    talk(line);
  }
  if (!j.playing) return;
  const bars = ui.querySelectorAll("meter");
  bars[0].max = j.max;
  bars[0].value = j.hp;
  bars[1].value = j.energy;
  el("#life b").textContent = crew[s.hero].toUpperCase() + " · " + j.hp + " ♥";
  const boss = j.zone === 3;
  const title = j.cave
    ? "BONUS · " + j.resonance + "/4 lights · Shield to exit"
    : boss
      ? ch[1].toUpperCase() + " · " + Math.ceil(j.boss) + " ♥"
      : j.zone + 1 + "/3 · " + regions[j.id].split(" · ")[j.zone];
  const goal = el("#goal");
  const bar = el("#distance") as HTMLProgressElement;
  const task =
    !boss && j.finishX - g.x < 10
      ? j.cave
        ? "Exit →"
        : "Enter the gate →"
      : j.objective;
  if (goal.dataset.text !== title + task) {
    goal.dataset.text = title + task;
    goal.classList.toggle("boss", boss);
    el("#routeName").textContent = title;
    el("#task").textContent = task;
    bar.setAttribute("aria-label", boss ? "Boss health" : "Progress to exit");
  }
  const max = boss ? j.maxBoss : j.finishX;
  if (bar.max !== max) bar.max = max;
  const value = boss
    ? j.boss
    : Math.min(max, Math.max(0, Math.round(g.x * 10) / 10));
  if (bar.value !== value) bar.value = value;
  el("#sHint").textContent = !saved
    ? "Saving off"
    : j.ttl
      ? j.message
      : j.comboTimer && j.comboHits >= 2
        ? j.comboHits + " HITS"
        : "";
  el("#powers").textContent = j.buff
    .map((v, i) => (v ? magic[i] + " " + Math.ceil(v) : ""))
    .filter(Boolean)
    .join(" · ");
  const special = el("#special");
  special.classList.toggle("fullPower", j.energy >= 100 && !g.cd);
  el("#special svg").style.opacity = g.cd ? ".4" : "1";
  special.style.setProperty(
    "--cd",
    g.cd
      ? 100 - (100 * g.cd) / Math.max(1.1, 3.3 - j.s.levels[2] * 0.1) + "%"
      : "0%",
  );
  el("#guard").style.setProperty("--guard", g.stamina * 100 + "%");
}
export function blocked() {
  return !!q || panel.open;
}
export function update(dt: number) {
  if (!q || !scene) return false;
  if (panel.open || innerWidth < innerHeight) return true;
  lag += Math.min(0.075, dt);
  while (lag >= 1 / 120) {
    q.tick(
      1 / 120,
      axisX(),
      buttons.has("KeyL"),
      buttons.has("Space"),
      axisY(),
    );
    lag -= 1 / 120;
  }
  audio.music([0, 0, 2, 3, 1, 3, 4, 1, 0, 4][q.id], q.zone === 3);
  if (q.zone === 3 && q.mode === "battle") audio.guardian(q.id, q.phase);
  hud(q);
  scene.draw(q);
  return true;
}
