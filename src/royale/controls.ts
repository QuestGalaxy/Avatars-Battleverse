import { idle, type Input } from "./player";
type Action = "attack" | "jump" | "guard" | "ultimate";
const keys: Record<string, Action> = {
  Space: "attack",
  KeyJ: "attack",
  KeyK: "jump",
  KeyL: "guard",
  KeyU: "ultimate",
};
const directions = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "KeyA",
  "KeyD",
  "KeyW",
  "KeyS",
];
export function controls() {
  const panel = document.getElementById("manual")!,
    stick = document.getElementById("stick")!,
    knob = stick.firstElementChild as HTMLElement;
  const down = new Set<string>(),
    held = new Map<number, Action>(),
    taps = new Set<Action>();
  let pointer = -1,
    x = 0,
    z = 0;
  function center() {
    pointer = -1;
    x = z = 0;
    knob.style.transform = "";
  }
  function reset() {
    center();
    down.clear();
    held.clear();
    taps.clear();
  }
  function steer(e: PointerEvent) {
    if (pointer !== e.pointerId) return;
    const r = stick.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dz = e.clientY - r.top - r.height / 2;
    const length = Math.hypot(dx, dz),
      limit = Math.min(length, r.width * 0.31);
    x = length > 8 ? dx / length : 0;
    z = length > 8 ? dz / length : 0;
    knob.style.transform = "translate(" + x * limit + "px," + z * limit + "px)";
  }
  stick.onpointerdown = (e) => {
    if (e.button || pointer !== -1) return;
    pointer = e.pointerId;
    stick.setPointerCapture(pointer);
    steer(e);
  };
  stick.onpointermove = steer;
  stick.onlostpointercapture =
    stick.onpointercancel =
    stick.onpointerup =
      (e) => {
        if (e.pointerId === pointer) center();
      };
  for (const button of panel.querySelectorAll<HTMLButtonElement>(
    "[data-action]",
  )) {
    const action = button.dataset.action as Action;
    button.onpointerdown = (e) => {
      if (e.button) return;
      button.setPointerCapture(e.pointerId);
      held.set(e.pointerId, action);
      taps.add(action);
    };
    button.onpointerup =
      button.onlostpointercapture =
      button.onpointercancel =
        (e) => {
          held.delete(e.pointerId);
        };
    button.onclick = (e) => {
      if (!e.detail) taps.add(action);
    };
  }
  addEventListener("keydown", (e) => {
    if (
      panel.hidden ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      !(keys[e.code] || directions.includes(e.code))
    )
      return;
    e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    if (keys[e.code]) taps.add(keys[e.code]);
  });
  addEventListener("keyup", (e) => down.delete(e.code));
  addEventListener("blur", reset);
  addEventListener("resize", reset);
  function read(): Input {
    const active = (i: number) =>
      +(down.has(directions[i]) || down.has(directions[i + 4]));
    const dx = active(1) - active(0),
      dz = active(3) - active(2),
      len = Math.hypot(dx, dz);
    const input = { ...idle, x: len ? dx / len : x, z: len ? dz / len : z };
    for (const action of taps) input[action] = true;
    for (const action of held.values())
      if (action !== "jump") input[action] = true;
    for (const code of down)
      if (keys[code] && keys[code] !== "jump") input[keys[code]] = true;
    taps.clear();
    return input;
  }
  return { reset, read };
}
