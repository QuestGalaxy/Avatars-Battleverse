import type { Brawl } from "./brawl.ts";
import type { Fighter } from "./duel.ts";
import { hazard, behindCover } from "./scenery.ts";
import { nearby, interact } from "./cargo.ts";

// Feed movement into the same terrain and fighter code as a human stick.
export function steer(q: Brawl, f: Fighter, i: number, input: number) {
  const stage = q.stage!,
    enemy = f.rival;
  const dx = enemy.x - f.x,
    dz = enemy.z - f.z,
    range = Math.hypot(dx, dz);
  const towards = (x: number, z: number) => [
    Math.max(-1, Math.min(1, x)),
    Math.max(-1, Math.min(1, -z)),
  ];
  const home = stage.center - f.x;
  if (f.outside && !f.ground) {
    if (f.free && f.vy < 0 && f.y < 0.6 && !f.hang) f.jump();
    return towards(home, -f.z);
  }
  const ready = f.free && f.punch < 0 && !f.guard && !f.grapple;
  if (ready && f.ground && f.y < 1.5 && q.settings.level > 0) {
    const fuse = q.cargo.find(
      (c) => c.fuse > 0 && Math.hypot(c.x - f.x, c.z - f.z, c.y - f.y) < 5,
    );
    if (fuse) {
      if (f.free) f.jump();
      return towards(f.x - fuse.x || home, f.z - fuse.z);
    }
    const lane = hazard(stage, q.elapsed);
    if (lane.warning && lane.phase > 9.58 && Math.abs(lane.z - f.z) < 1.9)
      f.jump();
  }
  if (q.cargo.some((c) => c.carrier === i)) {
    if (ready) {
      f.vertical = f.stick = 0;
      interact(q, f, false);
    }
    return [0, 0];
  }
  if (q.king) return towards(q.hill - f.x, -f.z);
  if (ready && f.stamina < 0.45 && range > 4 && q.settings.level > 0) {
    const cell = q.cargo.find(
      (c) =>
        c.supply && c.reset > 1.5 && Math.hypot(c.x - f.x, c.z - f.z, f.y) < 6,
    );
    if (cell) return towards(cell.x - f.x, cell.z - f.z);
  }
  const drop = q.mayhem?.drop;
  if (
    drop &&
    f.relic < 0 &&
    Math.hypot(drop.x - f.x, (drop.z ?? 0) - f.z) < 8 + q.settings.level * 2
  )
    return towards(drop.x - f.x, (drop.z ?? 0) - f.z);
  if (
    ready &&
    f.ground &&
    q.settings.level > 0 &&
    q.elapsed > 1.2 &&
    range > 5 &&
    range < 14 &&
    !behindCover(stage, f, enemy)
  ) {
    if (nearby(q, f) && interact(q, f, true)) {
      // Leave a readable windup before the neutral throw.
      f.lock = 0.54 - 0.045 * q.settings.level;
      return [0, 0];
    }
  }
  // Vault nearby cover and roof lips before walking into them.
  if (ready && f.ground && range > 2) {
    const step = Math.min(1, 1.4 / range);
    const x = f.x + dx * step,
      z = f.z + dz * step;
    const obstacle = stage.plan!.some(
      (l, j) =>
        (j < 4 || j === 6) &&
        l.y > f.y + 0.41 &&
        (l.depth
          ? Math.abs(x - l.x) < l.w && Math.abs(z - l.z) < l.depth
          : Math.abs(x - l.x) + Math.abs(z - l.z) < l.w),
    );
    if (obstacle) f.jump();
  }
  if (range > 3.35 && Math.abs(dz) > 1.25) {
    const pace = Math.min(1, range - 2.6);
    return [(dx / range) * pace, (-dz / range) * pace];
  }
  // Preserve the duel brain's retreat and footwork relative to the rival.
  if (Math.abs(dz) > 1.2 && range > 0) {
    const dir = input * Math.sign(dx || 1);
    const pace = dir < 0 ? dir : Math.max(dir, Math.min(1, (range - 2.45) * 2));
    return [(dx / range) * pace, (-dz / range) * pace];
  }
  return [input, -dz * 0.72];
}
