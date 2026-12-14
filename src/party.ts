import type { Fighter } from "./duel.ts";
export const actions = ["Jump", "Strike", "Power", "Shield", "Taunt"] as const;
export const codes = [
  "Space",
  "KeyJ",
  "KeyK",
  "KeyL",
  "KeyT",
  "KeyA",
  "KeyD",
  "KeyW",
  "KeyS",
  "KeyQ",
];
// Keep physical keyboard bindings separate from the game's internal actions.
// Aiming up is independent of jumping, including during grounded combos.
export const keyboardDefaults = [
  "ArrowUp",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyE",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "ArrowDown",
  "KeyQ",
];
const arrows: Record<string, string> = {
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
};
export const keyLabel = (code: string) =>
  arrows[code] ?? code.replace(/^(Digit|Key)/, "");
export function restoreKeys(saved: unknown) {
  const keys = keyboardDefaults.slice();
  if (
    !Array.isArray(saved) ||
    ![9, 10].includes(saved.length) ||
    new Set(saved).size !== saved.length ||
    !saved.every(
      (k) =>
        typeof k === "string" &&
        /^(Space|Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down))$/.test(k),
    )
  )
    return keys;
  if (saved.length === keys.length) return saved.slice();
  // Older profiles also saved unmodified WASD bindings when changing graphics.
  // Carry over only deliberate changes, swapping collisions as the editor does.
  saved.forEach((key, i) => {
    if (key === codes[i]) return;
    const other = keys.indexOf(key);
    if (other >= 0) keys[other] = keys[i];
    keys[i] = key;
  });
  return keys;
}

export const defaultButtons = [0, 2, 1, 5, 3];
export type Seat = { device: number; hero: number };
export type Party = {
  seats: Seat[];
  cup: boolean;
  points: number[];
  round: number;
};
export function vector(x: number, y: number, dead: number) {
  const length = Math.hypot(x, y);
  if (length <= dead) return [0, 0];
  const gain = Math.min(1, (length - dead) / (1 - dead)) / length;
  return [x * gain, y * gain];
}
export function drive(f: Fighter, action: number, down: boolean) {
  switch (action) {
    case 0:
      if (down) f.jumpDown();
      else f.jumpUp();
      break;
    case 1:
      if (down) f.press();
      else f.unpress();
      break;
    case 2:
      if (!down) f.chargeHeld = false;
      else if (Math.max(Math.abs(f.stick), Math.abs(f.vertical)) > 0.37) {
        if (f.hero === 4) f.chargeHeld = true;
        f.branch(f.stick, f.vertical);
      } else if (f.cd <= 0) f.special();
      break;
    case 3:
      if (down) f.defend(f.stick);
      else f.release();
      break;
    case 9:
      if (down) f.grab();
      break;
    case 4:
      if (down && f.free) {
        f.perform("tauntLoop", 1);
        f.lock = 0.36;
      }
  }
}
export function releaseSeat(f: Fighter) {
  f.stick = f.vertical = f.buffer = 0;
  f.chargeHeld = f.jumpHeld = false;
  f.release();
  f.unpress(false);
}
export function standings(p: Party) {
  return p.points.map((v, i) => "P" + (i + 1) + "  " + v).join("   /   ");
}
