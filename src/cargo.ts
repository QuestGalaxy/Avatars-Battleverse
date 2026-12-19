import { burst, behindCover } from "./scenery.ts";

import type { Brawl } from "./brawl.ts";
import type { Fighter } from "./duel.ts";

export const throwables = {
  freight: { speed: 24, damage: 16, radius: 1.36, scale: 1 },
  barrel: { speed: 28, damage: 12, radius: 1.23, scale: 1.28 },
};
export function cargoAt(
  x: number,
  y: number,
  z = 0,
  kind: keyof typeof throwables = "freight",
) {
  return {
    kind,
    homeZ: z,
    z,
    vz: 0,
    homeX: x,
    homeY: y,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: 0,
    carrier: -1,
    owner: -1,
    reset: 0,
    fuse: 0,
    igniter: -1,
    supply: false,
  };
}
export type Cargo = ReturnType<typeof cargoAt>;
export function spawnCargo(q: Brawl) {
  const stage = q.stage!;
  if (!stage.plan)
    return [-1, 1].flatMap((s) => [
      cargoAt(stage.center + s * stage.width * 1.86, 0),
      cargoAt(stage.center + s * stage.width * 5.85, 0, 0, "barrel"),
    ]);
  const boxes = [-1, 1].map((sign) =>
    cargoAt(stage.center + sign * Math.min(12.46, q.width * 7.2), 0),
  );
  for (const l of stage.lifts
    .filter((l) => l.homeY === 3.6 && Math.abs(l.x - stage.center) > 4)
    .slice(0, 2))
    boxes.push(cargoAt(l.x + Math.sign(l.x - stage.center) * 1.83, l.y, l.z));
  for (const l of stage.lifts.filter((l) => l.homeY === 1.8))
    boxes.push(cargoAt(l.x, l.y, l.z, "barrel"));
  return boxes;
}
export function nearby(q: Brawl, f: Fighter) {
  return q.cargo.find(
    (c) =>
      !c.reset &&
      !c.fuse &&
      c.owner < 0 &&
      c.carrier < 0 &&
      Math.hypot(c.x - f.x, c.z - f.z) < 2.15 &&
      Math.abs(c.y - f.y) < 0.65,
  );
}
// Use the same launch, collision and gravity rules for aiming and flight.
export function launchCargo(f: Fighter, kind: Cargo["kind"]) {
  const norm = Math.hypot(f.stick, f.neon ? f.vertical : 0);
  const dx = f.rival.x - f.x,
    dz = f.rival.z - f.z,
    distance = Math.hypot(dx, dz);
  const auto =
    norm <= 0.32 && f.rival.lives > 0 && distance > 0.1 && distance < 19;
  const aim = norm > 0.32 ? f.stick / norm : auto ? dx / distance : f.dir;
  const depth = !f.neon
    ? 0
    : norm > 0.32
      ? -f.vertical / norm
      : auto
        ? dz / distance
        : 0;
  const speed = throwables[kind].speed;
  // Neutral throws adapt to a higher or lower target. A moved stick always wins.
  const flight = Math.max(0.12, (distance - 0.92) / speed);
  const vy = auto
    ? Math.max(
        -4,
        Math.min(15, (f.rival.y - f.y + 0.38) / flight + 15 * flight),
      )
    : 8.1;
  return {
    x: f.x + aim * 0.92,
    y: f.y + 1.3,
    z: f.z + depth * 0.92,
    vx: aim * speed,
    vz: depth * speed,
    vy,
  };
}
type Flight = ReturnType<typeof launchCargo>;
function fly(q: Brawl, p: Flight, d: number) {
  p.x += p.vx * d;
  p.z += p.vz * d;
  const decks = q.stage!.plan;
  if (decks) {
    for (let i = 0; i < 4; i++) {
      const l = decks[i];
      if (p.y < l.y - 0.08 && Math.abs(p.x - l.x) + Math.abs(p.z - l.z) < l.w)
        return false;
    }
    const cover = decks[6];
    if (
      p.y < cover.y &&
      Math.abs(p.x - cover.x) < cover.w &&
      Math.abs(p.z - cover.z) < cover.depth
    )
      return false;
  }
  p.vy -= 30 * d;
  p.y += p.vy * d;
  return true;
}
function intercept(q: Brawl, p: Flight, radius: number, owner: number) {
  for (let i = 0; i < q.fighters.length; i++) {
    const b = q.fighters[i];
    if (
      b.lives &&
      q.side(i) !== q.side(owner) &&
      !b.safe &&
      !b.roll &&
      b.storm < 0 &&
      Math.hypot(p.x - b.x, p.z - b.z) <= radius * b.size &&
      p.y <= b.y + 3.2 * b.size &&
      p.y + 1.4 >= b.y
    )
      return i;
  }
  return -1;
}
function landing(q: Brawl, p: Flight, prev: number) {
  if (p.vy >= 0) return;
  const stage = q.stage!;
  let floor =
    Math.abs(p.x - stage.center) + Math.abs(p.z) <= 9.21 * q.width &&
    prev >= 0 &&
    p.y <= 0
      ? 0
      : undefined;
  if (!stage.plan) {
    for (const [left, right, y] of stage.surfaces)
      if (p.x >= left && p.x <= right && prev >= y && p.y <= y)
        floor = Math.max(floor ?? 0, y);
    return floor;
  }
  for (const l of stage.plan) {
    if (l.hidden || prev < l.y - 0.001 || p.y > l.y) continue;
    const dx = Math.abs(l.x - p.x),
      dz = Math.abs(l.z - p.z);
    if (l.depth ? dx <= l.w && dz <= l.depth + 0.0001 : dx + dz <= l.w)
      floor = Math.max(floor ?? 0, l.y);
  }
  return floor;
}
export function trajectory(q: Brawl, c: Cargo) {
  const p = launchCargo(q.fighters[c.carrier], c.kind);
  const path = [{ ...p }];
  for (let tick = 1; tick <= 144; tick++) {
    const old = p.y;
    const clear = fly(q, p, 1 / 120);
    const target = clear
      ? intercept(q, p, throwables[c.kind].radius, c.carrier)
      : -1;
    const stop =
      !clear ||
      target >= 0 ||
      landing(q, p, old) !== undefined ||
      p.y < -4 ||
      Math.abs(p.x - q.stage!.center) > 9.21 * q.width + 4;
    if (stop || tick % 6 === 0) path.push({ ...p });
    if (stop) return { path, target };
  }
  return { path, target: -1 };
}

export function interact(q: Brawl, f: Fighter, grab: boolean) {
  if (q.countdown || q.winner !== null || !f.free || f.punch >= 0 || f.grapple)
    return false;
  const id = q.fighters.indexOf(f);
  const held = q.cargo.find((c) => c.carrier === id);
  if (held) {
    const launch = launchCargo(f, held.kind);
    f.release();
    f.dir = Math.sign(launch.vx) || f.dir;
    Object.assign(held, { carrier: -1, owner: id, ...launch });
    f.perform(f.vertical > 0.6 ? "tossUp" : "toss", 0.32);
    f.lock = 0.24;
    f.sound("swing");
    return true;
  }
  if (!grab || !f.ground) return false;
  const box = nearby(q, f);
  if (!box) return false;
  f.release();
  box.carrier = id;
  f.perform("liftGrab", 0.24);
  f.lock = 0.19;
  f.sound("pickup");
  return true;
}
function shatter(q: Brawl, c: Cargo, direct?: Fighter) {
  if (c.reset) return;
  if (c.kind === "barrel" && c.owner >= 0) {
    burst(q, c, direct);
    for (const b of q.cargo) {
      if (
        b === c ||
        b.kind !== "barrel" ||
        b.reset ||
        b.fuse ||
        b.carrier >= 0 ||
        b.owner >= 0
      )
        continue;
      if (
        Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z) <= 5.1 &&
        !behindCover(q.stage!, c, b)
      ) {
        b.fuse = 0.38;
        b.igniter = c.owner;
      }
    }
  } else if (
    c.kind === "freight" &&
    c.owner >= 0 &&
    c.y >= 0 &&
    c.y < 1.1 &&
    Math.abs(c.x - q.stage!.center) + Math.abs(c.z) < 9.21 * q.width
  ) {
    c.supply = true;
  }
  c.fuse = 0;
  c.owner = c.carrier = -1;
  c.reset = 7;
  c.vz = c.vx = c.vy = 0;
}
export function stepCargo(q: Brawl, dt: number) {
  const stage = q.stage!;
  for (const c of q.cargo) {
    const item = throwables[c.kind];
    if (c.reset) {
      c.reset = Math.max(0, c.reset - dt);
      if (c.supply && c.reset < 6.5 && c.reset > 1.5) {
        const f = q.fighters.find(
          (f) =>
            f.lives && !f.hang && Math.hypot(c.x - f.x, f.y, c.z - f.z) < 1.35,
        );
        if (f) {
          c.supply = false;
          f.stamina = Math.min(1, f.stamina + 0.38);
          f.earn(14);
          f.sound("pickup");
        }
      }
      if (!c.reset) {
        Object.assign(c, cargoAt(c.homeX, c.homeY, c.homeZ, c.kind));
        const lift = stage.lifts.find(
          (l) => l.homeX === c.homeX && l.homeY === c.homeY,
        );
        if (lift && !lift.hidden) {
          c.x = lift.x;
          c.y = lift.y;
        }
      }
      continue;
    }
    if (c.fuse > 0) {
      c.fuse = Math.max(0, c.fuse - dt);
      if (!c.fuse) {
        c.owner = c.igniter;
        shatter(q, c);
      }
      continue;
    }
    if (c.carrier >= 0) {
      const f = q.fighters[c.carrier];
      if (!f.lives || f.hurt > 0 || f.hang || f.y < -2) {
        shatter(q, c);
        continue;
      }
      c.z = f.z;
      c.x = f.x + f.dir * 0.42;
      c.y = f.y + 4.22 * f.size;
      c.angle = f.dir * -7;
      continue;
    }
    if (c.owner < 0) {
      const who = q.fighters.findIndex(
        (f) =>
          f.lives > 0 &&
          !f.hitPause &&
          f.punch >= 0.065 &&
          f.punch < 0.14 &&
          Math.abs(f.y - c.y) < 1.4 &&
          (c.x - f.x) * f.dir > -0.48 &&
          Math.hypot(f.x - c.x, f.z - c.z) < 2.75,
      );
      if (who >= 0) {
        c.owner = who;
        q.fighters[who].sound("heavy");
        shatter(q, c);
        continue;
      }
    }
    // Resting crates ride moving roofs. A broken lift releases its load.
    if (c.owner < 0 && !c.vy && c.y > 0) {
      const lift = stage.lifts.find(
        (l) => l.homeX === c.homeX && l.homeY === c.homeY,
      );
      if (lift && !lift.hidden && Math.abs(c.y - lift.y) < 0.65) {
        c.x = lift.x;
        c.y = lift.y;
        continue;
      }
    }
    const prev = c.y;
    if (c.owner >= 0) {
      c.angle -= (c.vx || c.vz) * dt * 21;
      if (!fly(q, c, dt)) {
        shatter(q, c);
        continue;
      }
      const i = intercept(q, c, item.radius, c.owner);
      if (i >= 0) {
        const b = q.fighters[i];
        const a = q.fighters[c.owner];
        if (b.guard && b.dir * c.vx <= 0) {
          if (
            b.held &&
            b.guardTime <= 0.16 &&
            b.stamina >= 0.15 &&
            !q.cargo.some((other) => other.carrier === i)
          ) {
            b.release();
            b.stamina -= 0.15;
            b.earn(14);
            b.blockSpark = 0.2;
            b.sound("block");
            b.perform("liftGrab", 0.18);
            Object.assign(c, {
              carrier: i,
              owner: -1,
              vx: 0,
              vy: 0,
              vz: 0,
              x: b.x + b.dir * 0.42,
              y: b.y + 4.22 * b.size,
              z: b.z,
              angle: -7 * b.dir,
            });
            q.announce("PERFECT CATCH!", 0.72);
            continue;
          }
          b.sound("block");
          b.stamina = Math.max(0, b.stamina - 0.15);
        } else {
          b.cancel();
          b.percent += item.damage;
          b.vz = ((c.vz / item.speed) * (12 + b.percent * 0.073)) / b.mass;
          b.vx = ((c.vx / item.speed) * (12 + b.percent * 0.073)) / b.mass;
          b.vy = 9 / Math.sqrt(b.mass);
          b.ground = false;
          b.hurt = 0.38;
          b.lock = 0.31;
          b.launched = true;
          b.sound("heavy");
          a.earn(12);
          a.hits++;
          q.credit(c.owner, b, item.damage);
          q.announce(c.kind === "barrel" ? "BARREL HIT!" : "CRATE HIT!", 0.55);
        }
        shatter(q, c, b);
        continue;
      }
    } else {
      c.vy -= 30 * dt;
      c.y += c.vy * dt;
    }
    const floor = landing(q, c, prev);
    if (floor !== undefined && c.vy < 0) {
      if (c.owner >= 0) {
        c.y = floor;
        shatter(q, c);
      } else {
        c.y = floor;
        c.vy = 0;
      }
    }
    if (c.y < -4 || Math.abs(c.x - stage.center) > 9.21 * q.width + 4)
      shatter(q, c);
  }
}
