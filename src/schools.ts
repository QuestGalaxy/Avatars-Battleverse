import type { Fighter } from "./duel.ts";
import { clamp } from "./sim.ts";
export const techniques = [
  ["FLASH STEP", "ARC LEAP", "CHAIN CURRENT", "ECHO"],
  ["SHOULDER RUSH", "GIANT THROW", "QUAKE", "RAGE BURST"],
  ["WIND BLAST", "UPDRAFT", "WING DIVE", "CYCLONE"],
  ["ICE SPEAR", "ICE STEP", "CRYSTAL TRAP", "FROST"],
  ["FIREBALL", "FLAME PILLAR", "MAGMA", "EMBER DASH"],
];
export const slots = ["surge", "vault", "quake", "reversal"];
export type Field = {
  z?: number;
  x: number;
  y: number;
  vx: number;
  life: number;
  duration: number;
  slot: number;
  spent: boolean;
  charge?: number;
  ricochet?: boolean;
};
export function emit(a: Fighter, i: number) {
  const s = a.dir,
    h = a.hero;
  const place = (x: number, y: number, v: number, d: number) =>
    (a.field = {
      z: a.z,
      x: a.x + s * x,
      y: a.y + y,
      vx: s * v,
      life: d,
      duration: d,
      slot: i,
      spent: false,
    });
  if (h === 0) {
    if (i === 0 || i === 3) {
      a.fromX = a.x;
      a.blink = 0.26;
      a.sound("blink");
      if (!i) {
        a.x += s * clamp(Math.abs(a.rival.x - a.x) - 3.45, 0, 3.2);
        a.safe = 0.08;
      }
    }
    if (i === 2) place(3, 1.1, 10, 0.42);
    if (i === 3) place(1.52, 1.5, 5, 0.64);
  } else if (h === 1) {
    if (i === 2) place(1, 0.18, 13, 0.59);
    if (i === 3) {
      a.rage = 1.25;
      place(0, 1.25, 0, 0.34);
    }
  } else if (h === 2) {
    if (i === 0) place(1.45, 1.59, 16, 0.64);
    if (i === 1) {
      a.jumpHeld = true;
      a.element = Math.max(0, a.element - 0.36);
    }
    if (i === 3) place(2.4, 1.22, 3, 1.12);
  } else if (h === 3) {
    if (i === 0) place(1.53, 1.55, 19, 0.55);
    if (i === 1) {
      a.shelf = 2.6;
      a.shelfZ = a.z;
      a.shelfX = a.x + s * 0.88;
      a.shelfY = a.y + 0.72;
    }
    if (i === 2) place(3.56, 0.42, 0, 2.5);
    if (i === 3) place(0.9, 0.38, 0, 2.48);
  } else if (!a.overheat) {
    if (i === 0) {
      place(1.38, 1.43, 15 + 5 * a.plasma, 0.88);
      a.field!.charge = a.plasma;
      a.element = clamp(a.element + a.plasma * 0.19);
    }
    if (i === 2) {
      a.mine = 3;
      a.mineZ = a.z;
      a.mineX = clamp(a.x + 3.7 * s, -9.45 * a.arenaWidth, 8.4 * a.arenaWidth);
      a.mineY =
        a.surfaces.find(
          ([l, r, y]) => l <= a.mineX && a.mineX <= r && y <= a.y + 0.12,
        )?.[2] ?? 0;
    }
    if (i === 1) {
      a.vy = Math.max(a.vy, 14.7);
      a.vx = s * 3.5;
    }
    if (i === 1) place(0.94, 1.52, 0, 0.49);
    if (i >= 2) {
      a.lava = 2.43;
      a.lavaZ = a.z;
      a.lavaX = a.x + s * 1.44;
      a.lavaY = a.y;
    }
  }
}
// Transient attacks share a single hit with the releasing limb.
export function stepField(a: Fighter, d: number) {
  const p = a.field;
  if (!p) return;
  p.life -= d;
  p.x += p.vx * d;
  if (p.life <= 0) {
    a.field = undefined;
    return;
  }
  const b = a.rival,
    h = a.hero,
    i = p.slot;
  if (
    h === 3 &&
    i === 0 &&
    !p.ricochet &&
    a.ward &&
    Math.abs(p.x - a.wallX) < 0.9 &&
    Math.abs(p.y - a.wallY - 1.4) < 2.6
  ) {
    p.ricochet = true;
    p.vx = Math.sign(b.x - p.x || a.dir) * 24;
    p.y += clamp(b.y + 1.42 - p.y, -1.2, 1.2);
    a.shard = 0.39;
    a.ward = 0;
    a.sound("wall");
  }
  const dx = b.x - p.x,
    dy = b.y + 1.23 - p.y;
  if (
    h === 3 &&
    i === 3 &&
    Math.hypot(dx, b.z - (p.z ?? 0)) < 3.35 &&
    Math.abs(dy) < 1.42 &&
    b.ground
  )
    b.slip = 0.15;
  if (p.spent || b.storm >= 0 || b.safe || b.roll || b.grapple || b.hang)
    return;
  const dist =
    h === 1 && i === 3
      ? 4.9
      : h === 2 && i === 3
        ? 2.21
        : h === 3 && i === 3
          ? 3.33
          : 1.46 + (p.charge ?? 0) * 0.42;
  if (
    Math.hypot(dx, b.z - (p.z ?? 0)) > dist ||
    Math.abs(dy) > (h === 4 && i === 1 ? 3 : 1.51)
  )
    return;
  p.spent = true;
  if (i === 0 || h === 0) p.life = Math.min(p.life, 0.112);
  if (a.action === slots[i]) a.connected = true;
  if (b.guard || (b.ward && Math.abs(b.y - b.wallY) < 3.2)) {
    if (b.guard) b.earn(12);
    else b.ward = 0;
    b.blockSpark = 0.2;
    b.sound("block");
    return;
  }
  const sign = Math.sign(b.x - a.x) || a.dir;
  b.cancel();
  b.lock = 0.22;
  b.hurt = 0.28;
  b.launched = true;
  b.ground = false;
  b.vx = (sign * [6, 12, 10, 3, 9][h]) / b.mass;
  b.vy = h === 2 && i === 3 ? 14 : h === 4 && i === 1 ? 13 : 5;
  if (h === 3) b.ice = i === 2 ? 0.55 : 0.22;
  if (!h) b.stagger = 0.33;
  b.percent +=
    [7, 11, 6, 7, 10][h] +
    Math.round((p.charge ?? 0) * 7) +
    (p.ricochet ? 4 : 0);
  if (p.charge) b.vx *= 1 + 0.56 * p.charge;
  if (p.ricochet) b.ice = 0.44;
  a.hits++;
  a.earn(13);
  b.earn(6);
  b.perform("reelHigh", 0.25);
  b.sound("hit");
}
