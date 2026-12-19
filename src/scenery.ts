import type { Brawl } from "./brawl.ts";
import type { Fighter } from "./duel.ts";
import type { Stage } from "./stage.ts";

// Immutable between ticks so rollback can restore a prior frame by reference.
export const initialScenery = () => ({
  broken: 0,
  cracks: 0,
  bridgeLock: 0,
  iceLeft: 0,
  iceRight: 0,
  sign: 0,
  pipe: 0,
  relay: 0,
  vending: 0,
  cell: 0,
  burst: 0,
  blastX: 0,
  blastY: 0,
  blastZ: 0,
});
export function sockets(stage: Stage) {
  const r = stage.width * 9.21;
  if (!stage.plan) {
    const slot = (k: number) => ({ x: stage.center + k * r, z: 0 });
    return {
      sign: slot(-0.83),
      pipe: slot(0.83),
      relay: slot(-0.42),
      vending: slot(0.42),
      fan: slot(0),
    };
  }
  return {
    sign: { x: stage.center - r * 0.17, z: -r * 0.19 },
    pipe: { x: stage.center + r * 0.17, z: -r * 0.19 },
    relay: { x: stage.center - r * 0.265, z: r * 0.185 },
    vending: { x: stage.center + r * 0.265, z: r * 0.185 },
    fan: { x: stage.center, z: r * 0.58 },
  };
}
export function behindCover(
  stage: Stage,
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
) {
  const l = stage.plan?.[6];
  if (!l || Math.min(a.y, b.y) >= l.y - 0.2) return false;
  let low = 0,
    high = 1;
  for (const axis of ["x", "z"] as const) {
    const offset = l[axis] - a[axis],
      d = b[axis] - a[axis],
      extent = axis === "x" ? l.w : l.depth;
    if (Math.abs(d) < 0.00001) {
      if (Math.abs(offset) >= extent) return false;
      continue;
    }
    const first = (offset - extent) / d,
      last = (offset + extent) / d;
    low = Math.max(low, Math.min(first, last));
    high = Math.min(high, Math.max(first, last));
  }
  return low < high && a.y + (b.y - a.y) * ((low + high) / 2) < l.y - 0.2;
}
export function impulse(
  f: Fighter,
  x: number,
  z: number,
  damage: number,
  speed: number,
) {
  const dx = f.x - x,
    dz = f.z - z,
    r = Math.hypot(dx, dz) || 1;
  f.cancel();
  f.percent += damage;
  f.vx = (dx / r) * speed;
  f.vz = (dz / r) * speed;
  f.vy = 8;
  f.ground = false;
  f.hurt = 0.32;
  f.lock = 0.3;
  f.launched = true;
  f.sound("heavy");
}
export function burst(
  q: Brawl,
  c: { x: number; y: number; z: number; owner: number },
  direct?: Fighter,
) {
  if (c.owner < 0) return;
  q.scenery = {
    ...q.scenery,
    burst: 0.54,
    blastX: c.x,
    blastY: c.y,
    blastZ: c.z,
  };
  for (const [i, f] of q.fighters.entries()) {
    if (
      !f.lives ||
      f === direct ||
      f.guard ||
      f.safe ||
      f.roll ||
      f.storm >= 0 ||
      q.side(i) === q.side(c.owner) ||
      Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z) > 4.6 ||
      behindCover(q.stage!, c, f)
    )
      continue;
    impulse(f, c.x, c.z, 8, 14);
    q.credit(c.owner, f, 8);
  }
}
export function hazard(stage: Stage, t: number) {
  const phase = t % 11;
  const z = (Math.floor(t / 11) % 2 ? -0.1 : 0.115) * 9.21 * stage.width;
  return {
    phase,
    z,
    warning:
      stage.live && [6, 8, 10].includes(stage.id) && phase >= 8 && phase < 10,
  };
}
export function stepScenery(q: Brawl, d: number, players: Fighter[]) {
  const stage = q.stage!,
    p = stage.plan,
    bridge = p?.[4],
    { vending, relay, fan, sign, pipe } = sockets(stage);
  const s = (q.scenery = { ...q.scenery });
  for (const k of [
    "broken",
    "bridgeLock",
    "iceLeft",
    "iceRight",
    "sign",
    "pipe",
    "relay",
    "vending",
    "cell",
    "burst",
  ] as const)
    s[k] = Math.max(0, s[k] - d);
  const danger = hazard(stage, q.elapsed);
  if (danger.warning && danger.phase - d < 8)
    q.announce(
      stage.id === 6
        ? "CANNON VOLLEY"
        : stage.id === 8
          ? "MOLTEN STEEL"
          : "ROOT TRAP",
      1.2,
    );
  for (const f of players) {
    if (f.hitPause || f.hang) continue;
    const near = (o: { x: number; z: number }, r: number) =>
      Math.hypot(f.x - o.x, f.z - o.z) < r;
    const hit = f.punch >= 0.055 && f.punch < 0.145;
    if (
      bridge &&
      !s.broken &&
      !s.bridgeLock &&
      Math.abs(f.x - bridge.x) < bridge.w &&
      Math.abs(f.z - bridge.z) < bridge.depth &&
      Math.abs(f.y - bridge.y) < 0.22 &&
      (hit || f.land > 0.15)
    ) {
      s.bridgeLock = 0.45;
      if (++s.cracks >= (stage.id === 9 ? 2 : 3)) {
        s.cracks = 0;
        s.broken = 5;
        f.sound("heavy");
        q.announce("BRIDGE DOWN", 0.8);
      } else f.sound("block");
    }
    if (p && stage.id === 9 && f.ground) {
      const key = f.x < stage.center ? "iceLeft" : "iceRight";
      const l = p[key === "iceLeft" ? p.length - 2 : p.length - 1];
      if (
        !s[key] &&
        Math.abs(f.y - l.y) < 0.05 &&
        Math.abs(f.x - l.x) < l.w &&
        Math.abs(f.z - l.z) < l.depth
      ) {
        s[key] = 5.6;
        f.sound("block");
      }
    }
    if (f.y < 1.5 && f.y >= 0) {
      if (hit && !s.sign && near(sign, 2.32)) {
        s.sign = 9;
        f.sound("block");
        f.earn(15);
      }
      if (hit && !s.pipe && near(pipe, 2.32)) {
        s.pipe = 8;
        f.sound("charge");
      }
      if (hit && !s.relay && near(relay, 2.65)) {
        s.relay = 8;
        f.sound("charge");
        for (const [i, v] of q.fighters.entries()) {
          if (
            !v.lives ||
            q.side(i) === q.side(q.fighters.indexOf(f)) ||
            v.guard ||
            v.safe ||
            v.storm >= 0 ||
            Math.hypot(v.x - relay.x, v.y, v.z - relay.z) > 5.4
          )
            continue;
          v.cancel();
          v.ice = 0.74;
          v.lock = 0.74;
          v.sound("block");
        }
      }
      if (hit && !s.vending && near(vending, 2.65)) {
        s.vending = 10;
        s.cell = 6;
        f.sound("pickup");
      }
      if (
        s.cell > 0 &&
        s.cell < 5.6 &&
        near({ x: vending.x, z: vending.z + (stage.plan ? 1.6 : 0) }, 1.6)
      ) {
        f.earn(32);
        f.stamina = 1;
        f.sound("pickup");
        s.cell = 0;
      }
      if (stage.plan && f.ground && f.free && !f.gateLock && near(fan, 1.42)) {
        f.gateLock = 1;
        f.vy = stage.id === 7 ? 22 : 19;
        f.ground = false;
        f.perform("takeoff", 0.23);
        f.sound("jump");
      }
      if (
        stage.live &&
        [6, 8, 10].includes(stage.id) &&
        danger.phase >= 10 &&
        danger.phase - d < 10 &&
        Math.abs(f.z - danger.z) < 1.6 &&
        !f.safe &&
        !f.guard &&
        !f.roll &&
        f.storm < 0
      ) {
        impulse(f, stage.center, danger.z, stage.id === 8 ? 15 : 10, 11);
        if (stage.id === 10) {
          f.ice = 0.65;
          f.lock = 0.65;
        }
      }
    }
  }
  // Resolve after all strikes so the jet treats each seat identically.
  if (s.pipe > 5.5)
    for (const f of players) {
      if (
        f.ground &&
        f.y >= 0 &&
        f.y < 0.5 &&
        !f.hitPause &&
        !f.hang &&
        !f.guard &&
        !f.safe &&
        !f.gateLock &&
        Math.hypot(f.x - pipe.x, f.z - pipe.z) < 1.58
      ) {
        f.vy = 18;
        f.ground = false;
        f.gateLock = 0.7;
        f.perform("takeoff", 0.23);
        f.sound("jump");
      }
    }
  stage.updateDistrict(q.elapsed, s.broken > 0, players, s);
}
