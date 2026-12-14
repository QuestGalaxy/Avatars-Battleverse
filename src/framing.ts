import type { Fighter } from "./duel.ts";
import { clamp } from "./sim.ts";

// Fit a nearby skirmish without letting distant spectators pull the player
// under the touch controls. Lead the target in its direction of travel.
export function frameBattle(anchor: Fighter, alive: Fighter[], aspect: number) {
  const ratio = Math.max(1.3, aspect);
  const focal = anchor.x + clamp(anchor.vx * 0.11, -1.5, 1.5);
  let left = focal,
    right = focal,
    low = anchor.y,
    high = anchor.y;
  let crowd = 0;
  for (const f of alive) {
    if (f === anchor) continue;
    const dx = f.x - anchor.x;
    const x = f.x + clamp(f.vx * 0.14, -2.8, 2.8);
    const importance = f === anchor.rival || f.rival === anchor ? 1 : 0.74;
    const vertical =
      alive.length < 4
        ? 1
        : clamp(
            (18 - Math.abs(f.y - anchor.y)) / 7,
            importance === 1 ? 0.35 : 0,
            1,
          );
    const weight =
      alive.length === 2
        ? 1
        : clamp((ratio * 15 - Math.abs(dx)) / (ratio * 6)) *
          importance *
          vertical;
    if (weight <= 0) continue;
    const target = focal + (x - focal) * weight;
    left = Math.min(left, target);
    right = Math.max(right, target);
    const y = anchor.y + (f.y - anchor.y) * weight;
    low = Math.min(low, y);
    high = Math.max(high, y);
    crowd += weight;
  }
  const height = clamp(
    Math.max(
      7.85 + Math.min(crowd, 4) * 0.37,
      (right - left + 7) / (1.5 * ratio),
      (high - low + 6.8) / 1.52,
    ),
    7.85,
    alive.length <= 2 ? 13.5 : 14.4,
  );
  const limit = height * ratio * 0.49;
  return {
    x: clamp((left + right) / 2, anchor.x - limit, anchor.x + limit),
    y: Math.max(
      2.45,
      anchor.y +
        2.35 +
        clamp(anchor.vy * 0.055, -0.62, 0.85) +
        clamp((low + high) * 0.5 - anchor.y, -2.3, 3.7),
      height * 0.34,
    ),
    height,
  };
}

// Try both directions at every distance, including when a label hits a boundary.
export function labelY(
  placed: [number, number][],
  x: number,
  y: number,
  size: number,
  top: number,
  bottom: number,
) {
  const preferred = clamp(y, top, bottom);
  let best = preferred,
    clearance = -1;
  for (let n = 0; n <= 2 * Math.ceil((bottom - top) / (1.6 * size)) + 2; n++) {
    const candidate = clamp(
      preferred + (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 1.6 * size,
      top,
      bottom,
    );
    let gap = Infinity;
    for (const [u, v] of placed)
      if (Math.abs(x - u) < 3.5 * size)
        gap = Math.min(gap, Math.abs(candidate - v));
    if (gap >= 1.48 * size) return candidate;
    if (gap > clearance) {
      best = candidate;
      clearance = gap;
    }
  }
  return best;
}

// Reserve room for nameplates and the scoreboard even when players split.
export function frameParty(
  players: Fighter[],
  aspect: number,
  fallback: ReturnType<typeof frameBattle>,
) {
  if (players.length < 2) return fallback;
  let left = Infinity,
    right = -Infinity,
    low = Infinity,
    high = -Infinity;
  for (const f of players) {
    const x = f.x + clamp(f.vx * 0.13, -1.6, 1.6);
    left = Math.min(left, x, f.x);
    right = Math.max(right, x, f.x);
    low = Math.min(low, f.y);
    high = Math.max(high, f.y + 3.4);
  }
  return {
    x: (left + right) / 2,
    y: (low + high) / 2 + 0.4,
    height: Math.max(
      8.4,
      (right - left + 6) / (1.76 * aspect),
      (high - low + 3) / 1.42,
    ),
  };
}
