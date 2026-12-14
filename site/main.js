import { stages } from "../src/arcade";
const styles = __FIGHTER_STYLES__;
import { sparks } from "./sparks";
const $ = (q) => document.querySelector(q);
const toggle = $("header button");
function menu(open) {
  toggle.setAttribute("aria-expanded", open);
  $("nav").classList.toggle("open", open);
}
toggle.onclick = () => menu(toggle.getAttribute("aria-expanded") !== "true");
$("nav").onclick = () => menu(false);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
    menu(false);
    toggle.focus();
  }
});
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const opening = $("#opening"),
  arena = $("#arena"),
  film = $("#film"),
  box = $("#lightbox");
let paused = reduced.matches || !!navigator.connection?.saveData,
  still = paused,
  scene,
  loading,
  hero = 0,
  world = 0;
const visible = new Set();
const glow = sparks($("#sparks"));
function sync() {
  const active =
    !paused && !document.hidden && !document.querySelector("dialog[open]");
  const home = active && visible.has("home");
  $("#motion").textContent = paused ? "▶" : "Ⅱ";
  $("#motion").setAttribute(
    "aria-label",
    paused ? "Play animation" : "Pause animation",
  );
  glow(home);
  if (home && !opening.ended) {
    if (!opening.src) opening.src = "media/opening.mp4";
    opening.play().catch(() => {});
  } else opening.pause();
  if (visible.has("arenas") && !arena.src)
    arena.src = "media/arena" + world + ".mp4";
  if (active && visible.has("arenas")) {
    arena.play().catch(() => {});
  } else arena.pause();
  const draw =
    visible.has("fighters") &&
    !document.hidden &&
    !film.open &&
    !box.open &&
    !still;
  scene?.run(draw);
  $("#special").disabled = !$(".stage").classList.contains("ready");
  $("#freeze").textContent = still ? "Resume" : "Pause";
}
$("#motion").onclick = () => {
  paused = still = !paused;
  if (!paused && opening.ended) opening.currentTime = 0;
  sync();
};
reduced.onchange = () => {
  paused = still = reduced.matches;
  sync();
};
opening.onplaying = () => opening.classList.add("show");
opening.onended = opening.onerror = () => opening.classList.remove("show");
document.addEventListener("visibilitychange", sync);
function watch(title, url) {
  $("#filmTitle").textContent = title;
  const video = $("#film video");
  video.src = url;
  film.showModal();
  sync();
  video.play().catch(() => {});
}
film.onclose = () => {
  const video = $("#film video");
  video.pause();
  video.removeAttribute("src");
  video.load();
  sync();
};
document
  .querySelectorAll(".trailer")
  .forEach(
    (b) =>
      (b.onclick = () =>
        watch("Battleverse • Gameplay trailer", "media/trailer.mp4")),
  );
function options(selector, items, label, select) {
  const buttons = items.map((item, i) => {
    const button = document.createElement("button");
    button.innerHTML = label(item, i);
    button.onclick = () => apply(i);
    $(selector).append(button);
    return button;
  });
  function apply(index) {
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", index === i));
    select(index);
  }
  apply(0);
}
const fighters = [
  [
    "volt",
    "Speedster",
    "Close the gap in a flash. Chain quick hits and chase your rival into the air.",
  ],
  [
    "fury",
    "Brawler",
    "Stay close and punish a missed strike with a crushing counter.",
  ],
  [
    "aero",
    "Sky guardian",
    "Take the high ground and strike from above before your rival lands.",
  ],
  [
    "ion",
    "Ice warden",
    "Hold the center. Catch an incoming fighter and send them back over the edge.",
  ],
  [
    "blaze",
    "Firestarter",
    "Turn up the pressure with fast approaches and explosive finishers.",
  ],
];
async function inspect() {
  const id = hero;
  try {
    loading ??= import("./scene");
    scene = await loading;
    if (hero !== id) return;
    sync();
    await scene.select(fighters[id][0], id);
    if (hero !== id) return;
    $(".stage").classList.add("ready");
    $("#status").textContent = "Drag to rotate";
    $("#special").disabled = false;
  } catch (e) {
    if (hero !== id) return;
    console.warn("3D unavailable", e);
    $("#status").textContent = "3D unavailable • Watch the cinematic";
    $(".stage").classList.add("offline");
  }
}
options(
  ".cards",
  fighters,
  ([name]) => '<img src="assets/' + name + '-face.webp" alt="' + name + '">',
  (id) => {
    hero = id;
    const [name, role, bio] = fighters[id];
    $("#fighters").style.setProperty("--accent", styles[id].color);
    $("#name").textContent = name;
    $("#role").textContent = role;
    $("#bio").textContent = bio;
    $("#power").textContent = styles[id].title;
    $("#standin").src = "assets/" + name + "-face.webp";
    $(".stage").classList.remove("ready", "offline");
    $("#status").textContent = "Loading 3D…";
    $("#special").disabled = true;
    if (loading) inspect();
  },
);
$("#left").onclick = () => scene?.rotate(-35);
$("#right").onclick = () => scene?.rotate(35);
$("#reset").onclick = () => scene?.reset();
$("#zoom").onclick = () => scene?.magnify();
$("#freeze").onclick = () => {
  still = !still;
  sync();
};
$("#special").onclick = () => {
  if (!$(".stage").classList.contains("ready")) return $("#finish").click();
  still = false;
  sync();
  scene.special();
};
$("#finish").onclick = () =>
  watch(styles[hero].title, "media/ultimate" + hero + ".mp4");
const descriptions = [
  "Fight above the clouds on floating temple ruins.",
  "Trade blows between the gears of a giant foundry.",
  "Claim the platforms above a river of lava.",
  "Duel beneath the frozen spires of the ice palace.",
  "Face the storm on a fortress high above the city.",
];
options(
  ".arena-list",
  stages,
  (name, i) => "<span>0" + (i + 1) + "</span>" + name,
  (i) => {
    world = i;
    $("figcaption").textContent = descriptions[i];
    arena.poster = "media/arena" + i + ".jpg";
    arena.setAttribute("aria-label", stages[i] + " gameplay");
    if (arena.src || visible.has("arenas"))
      arena.src = "media/arena" + i + ".mp4";
    sync();
  },
);
let index = 0;
const art = [5, 1, 3, 4, 8, 6, 7, 2];
const image = (i) => "assets/banner-0" + art[i] + ".webp";
function browse(i) {
  index = (i + art.length) % art.length;
  $("#lightbox img").src = image(index);
  $("#lightbox img").alt = "AvatarsAI collection artwork " + art[index];
  $(".browse span").textContent = index + 1 + " / " + art.length;
}
art.forEach((id, i) => {
  const b = document.createElement("button");
  b.innerHTML =
    '<img width="512" height="512" loading="lazy" src="' +
    image(i) +
    '" alt="View artwork ' +
    id +
    '">';
  b.onclick = () => {
    browse(i);
    box.showModal();
    sync();
  };
  $(".gallery").append(b);
});
box.onclose = sync;
$(".browse button").onclick = () => browse(index - 1);
$(".browse button:last-child").onclick = () => browse(index + 1);
box.onkeydown = (e) => {
  if (e.key === "ArrowRight") browse(index + 1);
  if (e.key === "ArrowLeft") browse(index - 1);
};
let swipe;
$("#lightbox img").addEventListener(
  "touchstart",
  (e) => {
    swipe = e.touches[0].clientX;
  },
  { passive: true },
);
$("#lightbox img").addEventListener("touchend", (e) => {
  const shift = e.changedTouches[0].clientX - swipe;
  if (Math.abs(shift) > 45) browse(index - Math.sign(shift));
});
const observer = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    const section = target.id || "fighters";
    if (isIntersecting) visible.add(section);
    else visible.delete(section);
    if (section === "fighters" && isIntersecting && !loading) inspect();
  }
  sync();
});
for (const id of ["home", "arenas"]) observer.observe($("#" + id));
observer.observe($(".stage"));
