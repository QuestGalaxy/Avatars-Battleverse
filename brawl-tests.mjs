import { test } from "node:test";
import assert from "node:assert/strict";
import { Brawl } from "./src/brawl.ts";
import { bank } from "./src/baked.ts";
import { layer } from "./src/motion.ts";
function game(mode, count, arena = 0) {
  let seed = arena + 1;
  const b = new Brawl(
    { hero: arena, mode, count, level: 1, live: true, arena },
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  b.countdown = 0;
  return b;
}
test("Brawl rejects invalid team sizes and fighter counts", () => {
  for (const n of [1, 9, 3.5]) assert.throws(() => game(0, n));
  for (const n of [2, 3, 5, 7]) assert.throws(() => game(1, n));
});
test("Grapple stays on the original target as fighters cross", () => {
  const b = game(0, 8);
  const f = b.player,
    v = f.rival;
  f.x = 0;
  v.x = 2;
  f.grab();
  assert.ok(f.grapple > 0);
  b.fighters[1].x = -0.2;
  b.tick(0);
  assert.equal(f.rival, v);
  assert.equal(v.performance, "caught");
});
test("KO Rush gives credit, deducts falls and respawns", () => {
  const b = game(2, 3);
  b.lastHit.set(b.cpu, { by: 0, at: 0 });
  b.cpu.y = -5;
  b.tick(0);
  assert.equal(b.kos[0], 1);
  assert.equal(b.cpu.lives, 1);
  b.fighters[2].y = -5;
  b.tick(0);
  assert.equal(b.kos[2], -1);
  b.time = 0.001;
  b.tick(0);
  assert.equal(b.winner, 1);
});
test("Blue can win after the player is eliminated", () => {
  const b = game(1, 4);
  for (const i of [0, 1, 3]) {
    b.fighters[i].lives = 1;
    b.fighters[i].y = -6;
  }
  b.tick(0);
  assert.equal(b.winner, 1);
  assert.equal(b.top, 0);
});
for (let mode = 0; mode < 3; mode++)
  for (let n = 2; n <= 8; n++) {
    if (mode === 1 && (n < 4 || n % 2)) continue;
    test("Complete battle mode " + mode + " with " + n + " fighters", () => {
      const b = game(mode, n, (n + mode) % 5);
      for (let t = 0; t < 14500 && b.winner === null; t++) {
        b.tick(0);
        for (const f of b.visibleFighters) {
          const [name, time] = layer(f);
          assert.ok(
            bank[f.hero][name] && Number.isFinite(time + f.x + f.y + f.percent),
          );
          if (b.teams && b.winner === null)
            assert.notEqual(
              b.side(b.fighters.indexOf(f)),
              b.side(b.fighters.indexOf(f.rival)),
            );
        }
      }
      assert.notEqual(b.winner, null);
      assert.ok(b.fighters.some((f) => f.hits > 0));
    });
  }
test("KO Rush only counts a tie for first as a player draw", () => {
  for (const scores of [
    [1, 3, 3],
    [3, 3, 1],
  ]) {
    const q = game(2, 3);
    q.kos.splice(0, 3, ...scores);
    q.time = 0.001;
    q.tick(0);
    assert.equal(q.winner, scores[0] === 3 ? 0 : -1);
  }
});
test("VOLT contact stops the pair while an unrelated fighter advances", () => {
  const b = game(0, 4),
    [a, v, c, d] = b.fighters;
  a.x = 0;
  v.x = 2.5;
  c.x = -7;
  d.x = 7;
  b.brains.forEach((brain) => (brain.think = () => {}));
  b.tick(0);
  a.press();
  for (let i = 0; i < 24 && !a.hitPause; i++) b.tick(0);
  assert.ok(v.percent > 0 && v.hitPause > 0 && a.hitPause === v.hitPause);
  assert.equal(b.freeze, 0);
  const prior = [a.t, v.t, c.t];
  b.tick(0);
  assert.deepEqual([a.t, v.t], prior.slice(0, 2));
  assert.ok(c.t > prior[2]);
});
test("Simultaneous equal jabs clash in Battle regardless of slot", () => {
  const b = game(0, 2);
  b.brains[1].think = () => {};
  for (const f of b.fighters) {
    f.x = f === b.player ? -1.4 : 1.4;
    f.action = "jab";
    f.punch = bank[f.hero].jab[0] / 60;
  }
  b.tick(0);
  assert.equal(b.event, "CLASH!");
  for (const f of b.fighters) assert.ok(f.hitPause > 0 && !f.percent);
});
test("VOLT earns charge on a sustained run and resets on ring out", () => {
  const b = game(0, 2);
  b.cpu.x = 8;
  b.brains[1].think = () => {};
  for (let i = 0; i < 115; i++) b.tick(1);
  assert.equal(b.player.element, 1);
  b.player.y = -5;
  b.tick(0);
  assert.equal(b.player.runCharge, 0);
  assert.equal(b.player.element, 0);
});
test("Four roster sizes have distinct platform routes in each arena", () => {
  for (let i = 0; i < 5; i++)
    assert.equal(
      new Set(
        [2, 4, 6, 8].map((n) =>
          game(0, n, i)
            .stage.lifts.map((l) => l.homeY)
            .join(),
        ),
      ).size,
      4,
    );
});
test("Battle accepts late launch steering without changing knockback speed", () => {
  const b = game(0, 4),
    f = b.player;
  Object.assign(f, {
    hitPause: 0.005,
    launched: true,
    hurt: 0.3,
    vx: 12,
    vy: 8,
    deflect: 0,
  });
  b.lastHit.set(f, { by: 1, at: 0 });
  b.tick(-1);
  assert.ok(f.vy > 8);
  assert.ok(Math.abs(Math.hypot(f.vx, f.vy) - Math.hypot(12, 8)) < 1e-6);
});
test("A fresh edge catch displaces the opponent with a recovery window", () => {
  const b = game(0, 2),
    [a, v] = b.fighters;
  b.brains[1].think = () => {};
  Object.assign(v, {
    x: 8.67 * b.width + 1.19,
    y: -1.78,
    ground: false,
    hang: 0.7,
  });
  Object.assign(a, {
    x: 8.67 * b.width + 1.23,
    y: -0.85,
    ground: false,
    vy: -2,
  });
  b.tick(-1);
  assert.ok(a.hang && !v.hang && v.gripLock && v.vy > 0);
});
for (let mode = 3; mode <= 9; mode++)
  test("New rules finish cleanly " + mode, () => {
    const b = game(mode, mode === 8 ? 2 : 8, mode % 5);
    for (let tick = 0; tick < 14500 && b.winner === null; tick++) {
      b.tick(0);
      if (tick % 12 === 0)
        for (const f of b.fighters)
          assert.ok(Number.isFinite(f.x + f.y + f.vy + f.percent));
    }
    assert.notEqual(b.winner, null);
  });
test("Every eight-player layout has four elevated routes above the floor", () => {
  for (let id = 0; id < 5; id++) {
    const b = game(0, 8, id),
      stage = b.stage;
    assert.ok(b.width > 3);
    assert.ok(stage.lifts.length >= 9);
    for (const l of stage.lifts) {
      assert.ok(
        l.homeX - l.w >= -9.75 * b.width && l.homeX + l.w <= 8.67 * b.width,
      );
      if (l.homeY > 4.6)
        assert.ok(
          stage.lifts.some(
            (other) =>
              other.homeY < l.homeY - 1 &&
              l.homeY - other.homeY <= 4.6 &&
              Math.abs(l.homeX - other.homeX) - l.w - other.w < 9,
          ),
        );
    }
    assert.ok(Math.max(...stage.lifts.map((l) => l.homeY)) > 13);
  }
});
test("Moving hill awards time only to a sole occupant", () => {
  const b = game(5, 2);
  b.player.x = 0;
  b.cpu.x = 8;
  b.tick(0);
  assert.ok(b.control[0] > 0);
  const old = b.control[0];
  b.cpu.x = 1;
  b.tick(0);
  assert.equal(b.control[0], old);
  b.time = 0.001;
  b.tick(0);
  assert.equal(b.winner, 1);
});
test("Every relic can be collected, chaos resolves and Phoenix rescues once", () => {
  const b = game(3, 2);
  for (let kind = 0; kind < 10; kind++) {
    b.mayhem.drop = { x: b.player.x, y: 1, floor: 0, age: 2, kind };
    b.mayhem.step(b, 1 / 120);
    assert.ok(b.player.relic >= 0 && b.player.relic < 9);
  }
  b.player.relic = 8;
  b.player.y = -6;
  b.tick(0);
  assert.equal(b.player.lives, 2);
  assert.equal(b.player.relic, -1);
  b.player.y = -6;
  b.tick(0);
  assert.equal(b.player.lives, 1);
});
test("Classic competitive settings suppress both events and relics", () => {
  const b = new Brawl({
    mode: 0,
    count: 8,
    hero: 1,
    arena: 2,
    live: false,
    level: 1,
  });
  for (let i = 0; i < 2000; i++) b.tick(0);
  assert.equal(b.mayhem, undefined);
  assert.equal(b.stage.eventTime, 0);
});
test("Survival respawns a tougher second wave", () => {
  const b = game(9, 4);
  b.fighters.slice(1).forEach((f) => (f.y = -6));
  b.tick(0);
  assert.equal(b.wave, 2);
  assert.ok(b.cpu.baseSize > 1 && b.cpu.lives);
});
test("Tournament bracket advances once per round and keeps the chosen hero", () => {
  const b = game(8, 2);
  b.cpu.lives = 1;
  b.cpu.y = -10;
  b.tick(0);
  assert.ok(b.nextRound);
  assert.equal(b.advanceDraw().length, 4);
  assert.equal(b.advanceDraw(), b.advanceDraw());
});
for (let arena = 0; arena < 5; arena++)
  test("Arena sizes, AI and final platforms " + arena, () => {
    let last = 0;
    for (let size = 0; size < 4; size++) {
      const b = new Brawl(
        {
          hero: arena,
          mode: 0,
          count: 8,
          arena,
          size,
          level: 3 + (size % 2),
          live: true,
        },
        () => 0.4,
      );
      assert.ok(b.width > last);
      last = b.width;
      b.countdown = 0;
      for (let t = 0; t < 520; t++) b.tick(0);
      for (const f of b.fighters)
        assert.ok(Number.isFinite(f.x + f.y + f.percent));
      b.stage.step(0.1, b.fighters.slice(0, 2));
      assert.ok(b.stage.finale > 0);
    }
  });
test("Down to cross the gate, up to launch, events off disables both", () => {
  const b = game(0, 4),
    s = b.stage,
    f = b.player;
  f.x = s.center - s.gate;
  f.vertical = -1;
  s.step(1 / 120, [f]);
  assert.ok(f.x > 0 && f.gateLock > 0);
  f.ground = true;
  f.y = 0;
  f.gateLock = 0;
  f.vertical = 1;
  f.x = s.center + s.pad;
  s.step(1 / 120, [f]);
  assert.ok(f.vy > 20 && !f.ground);
  s.live = false;
  f.ground = true;
  f.vy = 0;
  s.step(1 / 120, [f]);
  assert.equal(f.vy, 0);
  f.x = s.center - s.gate;
  f.vertical = -1;
  s.step(1 / 120, [f]);
  assert.ok(f.x < 0);
});
test("Wall sprint spends stamina and kicks toward deck", () => {
  const f = game(0, 4).player;
  f.ground = false;
  f.x = 8.67 * f.arenaWidth + 0.4;
  f.y = -1;
  f.vertical = 1;
  const old = f.stamina;
  f.advance(0, 1 / 120);
  assert.ok(f.wallSprint > 0 && old > f.stamina);
  f.jump();
  assert.ok(f.vy > 12 && f.vx < 0 && !f.wallSprint);
});

import { frameBattle, labelY } from "./src/framing.ts";
import { tip } from "./src/motion.ts";
test("Giant Battle scales the authored glove in both axes", () => {
  const f = game(4, 2).player;
  f.action = "jab";
  f.punch = bank[f.hero].jab[0] / 60;
  const [x, y] = tip(f);
  f.baseSize = 1;
  const [u, v] = tip(f);
  assert.ok(Math.abs(x - f.x - (u - f.x) * 1.35) < 1e-6);
  assert.ok(Math.abs(y - f.y - (v - f.y) * 1.35) < 1e-6);
});
test("VOLT needs a spark and an active direct-hit cancel window", () => {
  const f = game(0, 2).player;
  Object.assign(f, {
    action: "finish",
    punch: 0.01,
    connected: true,
    sweet: true,
    combo: 3,
    pursuit: 0.36,
    element: 1,
  });
  f.defend(f.dir);
  assert.equal(f.element, 1);
  f.punch = f.cancelFrame;
  f.defend(f.dir);
  assert.equal(f.element, 0);
  assert.ok(f.dash > 0 && f.chaseSpent && f.vx * f.dir > 15);
});
test("FURY banks rage only on a planted perfect guard", () => {
  for (const age of [0.04, 0.19]) {
    const b = game(0, 2),
      f = b.cpu;
    f.guard = true;
    f.guardTime = age;
    f.skillLock = 1;
    b.contact(b.player, [f.x, 2]);
    assert.equal(f.element, age < 0.08 ? 0.19 : 0);
    assert.equal(f.riposte, age < 0.08 ? 0.32 : 0);
  }
});
test("Changing launch direction during hit pause does not compound corrections", () => {
  const f = game(0, 2).player;
  Object.assign(f, {
    launchPending: true,
    launchX: 18,
    launchY: 6,
    vertical: 1,
  });
  f.adjustLaunch(-1);
  const first = f.vy;
  for (let i = 0; i < 10; i++) f.adjustLaunch(-1);
  assert.equal(f.vy, first);
  f.vertical = 0;
  f.adjustLaunch(0);
  assert.equal(f.vx, 18);
  assert.equal(f.vy, 6);
});
test("A timed guard turns the wall bounce into a rising kick", () => {
  const f = game(0, 2).player;
  Object.assign(f, {
    x: 8.67 * f.arenaWidth + 0.11,
    y: -1,
    ground: false,
    launched: true,
    vx: -12,
    vy: -2,
    lock: 0.2,
  });
  f.defend(0);
  f.advance(0, 1 / 120);
  assert.equal(f.performance, "edgeKick");
  assert.ok(f.vx < 0 && f.vy > 10 && !f.techWindow);
});
test("Camera keeps the player out of the margins and includes immediate threats", () => {
  const b = game(0, 8);
  for (const [i, f] of b.fighters.entries())
    f.x = [0, 5, 11, 15, 19, 35, 39, 45][i];
  const a = b.player;
  a.rival = b.cpu;
  for (const aspect of [1.5, 2.2, 2.6]) {
    const view = frameBattle(a, b.fighters, aspect);
    assert.ok(Math.abs(a.x - view.x) < view.height * aspect * 0.5);
    assert.ok(Math.abs(view.x - b.cpu.x) < view.height * aspect * 0.8);
  }
});
test("Labels have clearance even when fighters overlap at the top", () => {
  const placed = [];
  for (let i = 0; i < 7; i++) {
    const y = labelY(placed, 40, 0, 10, 65, 175);
    assert.ok(placed.every(([, v]) => Math.abs(v - y) >= 14));
    placed.push([40, y]);
  }
});
test("Final platforms converge and carry riders when two fighters remain", () => {
  const b = game(0, 8),
    s = b.stage,
    l = s.lifts[0],
    f = b.player;
  f.x = l.x;
  f.y = l.y;
  for (let i = 0; i < 480; i++) s.step(1 / 120, [f, b.cpu]);
  assert.equal(s.finale, 1);
  assert.ok(Math.abs(l.x - s.center) < Math.abs(l.homeX - s.center));
  assert.ok(Math.abs(l.x - f.x) < 0.01);
});

test("Every arena starts fighters on distinct playable surfaces across all sizes", () => {
  for (let arena = 0; arena < 5; arena++)
    for (let count = 2; count <= 8; count++)
      for (let size = 0; size < 4; size++) {
        const { stage: s, fighters } = new Brawl(
          { arena, count, size, hero: 1, mode: 0, live: true, level: 1 },
          () => 0.5,
        );
        if (count === 8 && size === 3) {
          assert.ok(s.width * 18.42 > 100);
          assert.ok(s.lifts.length >= 22);
          const heights = s.lifts.map((l) => l.homeY).sort((a, b) => a - b);
          assert.equal(
            heights.filter((y, i) => !i || y - heights[i - 1] > 2).length,
            6,
          );
        }
        for (const [i, f] of fighters.entries()) {
          assert.deepEqual({ x: f.x, y: f.y }, s.spawn(i, count));
          assert.ok(
            f.y === 0
              ? Math.abs(f.x - s.center) < 9.21 * s.width
              : s.lifts.some(
                  (l) => !l.hidden && l.y === f.y && Math.abs(l.x - f.x) < l.w,
                ),
          );
          for (const other of fighters.slice(i + 1))
            assert.ok(Math.hypot(other.x - f.x, other.y - f.y) > 5);
        }
      }
});

test("Sky Temple telegraphs both outer ledges, withdraws them and restores collision", () => {
  for (const count of [2, 4, 6, 8])
    for (let size = 0; size < 4; size++)
      for (const live of [true, false]) {
        const { stage: s } = new Brawl(
          { hero: 0, arena: 0, count, size, live, mode: 0, level: 1 },
          () => 0.5,
        );
        const n = s.surfaces.length;
        s.step(12.9, []);
        assert.equal(
          s.lifts.filter((l) => l.stress > 0.8).length,
          live ? 2 : 0,
        );
        assert.equal(s.surfaces.length, n);
        s.step(2, []);
        assert.equal(s.lifts.filter((l) => l.hidden).length, live ? 2 : 0);
        assert.equal(s.surfaces.length, n - (live ? 2 : 0));
        assert.equal(s.sunlight, live ? 1 : 0);
        s.step(3.2, []);
        assert.equal(s.surfaces.length, n);
        assert.ok(s.lifts.every((l) => !l.hidden && !l.stress));
      }
});

test("Realm events reshape routes and carry riders over a full cycle", () => {
  for (const arena of [1, 2, 3, 4])
    for (const count of [2, 8])
      for (let size = 0; size < 4; size++) {
        const { stage: s, player: f } = new Brawl(
          { arena, count, size, live: true, hero: 0, mode: 0, level: 1 },
          () => 0.5,
        );
        const l = s.lifts[0];
        Object.assign(f, { x: l.x, y: l.y, ground: true });
        for (let i = 1; i <= 18 * 120; i++) {
          s.step(1 / 120, [f]);
          assert.ok(Math.abs(f.x - l.x) < 1e-4 && Math.abs(f.y - l.y) < 1e-4);
          if (i === 15 * 120) {
            assert.equal(s.intensity, 1);
            if (arena === 1) assert.ok(l.y > l.homeY + 0.6);
            if (arena === 2) assert.ok(s.lava > 2 && l.y > s.lava + 2);
            if (arena === 3) assert.ok(l.x > l.homeX);
            if (arena === 4) assert.equal(f.gravity, 19);
          }
        }
        assert.ok(s.intensity < 0.001);
        s.step(15.01, []);
        if (arena === 3) assert.ok(l.x < l.homeX);
      }
});
test("Disabling events keeps all outer realm terrain fixed", () => {
  for (const arena of [1, 2, 3, 4]) {
    const { stage: s } = new Brawl(
      { arena, count: 8, size: 3, live: false, hero: 0, mode: 0, level: 1 },
      () => 0.5,
    );
    const initial = s.surfaces;
    s.step(15, []);
    assert.deepEqual(s.surfaces, initial);
    assert.equal(s.intensity, 0);
  }
});

import { stickVector } from "./src/stick.ts";
test("Thumb hysteresis preserves cardinal direction until a deliberate diagonal", () => {
  assert.deepEqual(stickVector(0.04, 0.07, 1, 1, 0), [0, 0]);
  assert.deepEqual(stickVector(1, 0.37, 1, 1, 0), [1, 0]);
  const [x, y] = stickVector(1, 0.49, 1, 1, 0);
  assert.ok(y > 0.4 && x > 0.8);
  assert.ok(stickVector(1, 0.37, 1, x, y)[1] > 0);
  assert.deepEqual(stickVector(0.2, -1, 1, 0, -1), [0, -1]);
});
test("A short jump released in the last frames of stun stays short on takeoff", () => {
  for (const held of [false, true]) {
    const f = game(0, 2).player;
    f.lock = 0.067;
    f.jumpDown();
    if (!held) f.jumpUp();
    for (let i = 0; i < 12; i++) f.advance(0, 1 / 120);
    assert.ok(!f.ground && f.vy > 0);
    assert.equal(f.vy <= 9.3, !held);
  }
});
test("Forward guard buffers a spark dash or armored step only after a light hit", () => {
  for (const id of [0, 1])
    for (const hit of [true, false]) {
      const f = game(0, 2, id).player;
      Object.assign(f, {
        action: "jab",
        combo: 1,
        punch: bank[id].jab[0] / 60,
        connected: hit,
        flash: hit ? 0 : -1,
        element: 1,
      });
      f.defend(f.dir);
      assert.equal(f.advanceQueue > 0, hit);
      if (!hit) continue;
      f.punch = f.cancelFrame;
      f.advance(f.dir, 1 / 120);
      assert.ok(f.dash && f.advanceQueue === 0);
      assert.equal(f.element, id);
      if (!id) assert.ok(f.blink && f.vx * f.dir > 16);
      else assert.ok(f.armor && !f.safe);
    }
});
test("Active glove path stays continuous through both heavyweight and quick strikes", () => {
  for (const hero of [0, 1])
    for (const action of ["smash", "jab", "finish", "upper", "cross"]) {
      const [first, n, rows] = bank[hero][action];
      for (let i = first + 1; i < first + n; i++) {
        const a = rows[i - 1],
          b = rows[i];
        assert.ok(
          Math.hypot(a.at(-1) - b.at(-1), a.at(-2) - b.at(-2)) < 120,
          action,
        );
      }
    }
});

test("Direct finish carries approach speed and a late connection loses force", () => {
  for (const hero of [0, 1]) {
    const speed = (late, run) => {
      const d = game(0, 2, hero),
        a = d.player,
        b = d.cpu;
      const [start, duration] = bank[hero].finish;
      Object.assign(a, {
        action: "finish",
        combo: 3,
        punch: (start + (late ? duration - 1 : 0)) / 60,
        dir: 1,
        vx: run,
      });
      d.contact(a, [1, 2]);
      return Math.hypot(b.launchX, b.launchY);
    };
    assert.ok(speed(false, 14) > speed(false, 0));
    assert.ok(speed(false, 0) > speed(true, 0));
  }
});
for (const id of [2, 3, 4]) {
  test("Forward guard converts a confirmed light hit for hero " + id, () => {
    for (const hit of [true, false]) {
      const f = game(0, 2, id).player;
      Object.assign(f, {
        action: "jab",
        ground: id !== 2,
        combo: 1,
        punch: bank[id].jab[0] / 60,
        connected: hit,
        flash: hit ? 0 : -1,
        element: id === 4 ? 0.6 : 0,
      });
      f.defend(f.dir);
      assert.equal(f.advanceQueue > 0, hit);
      if (!hit) continue;
      f.punch = f.cancelFrame;
      f.defend(f.dir);
      assert.ok(f.chaseSpent && f.stamina < 0.7);
      if (id === 2) assert.ok(f.orbit && f.vy > 0 && f.element === 0.22);
      if (id === 3) assert.ok(f.shelf && f.element === 3);
      if (id === 4) assert.ok(f.lava && f.element === 0.25);
    }
  });
}
test("All five Battle casts use the authored Ultimate at contact", () => {
  for (let id = 0; id < 5; id++) {
    const f = game(0, 2, id).player;
    Object.assign(f, { storm: 0.68 });
    const [key, t] = layer(f);
    assert.equal(key, "ultimate");
    assert.ok(t > 0.5 && t < 0.65);
    assert.ok(bank[id][key][2].length > 100);
  }
});
test("An exhausted shield breaks immediately and cannot counter", () => {
  const q = game(0, 2),
    f = q.player;
  Object.assign(f, { guard: true, held: true, guardTime: 0.22, stamina: 0.18 });
  q.cpu.strike();
  q.contact(q.cpu, [0, 2]);
  assert.ok(!f.guard && !f.riposte && !f.counter && f.lock > 0.5);
  assert.equal(layer(f)[0], "shieldBreak");
});
test("Outward ledge push spends the vault, inward guard still rolls", () => {
  for (const axis of [-1, 1]) {
    const f = game(0, 2).player;
    Object.assign(f, { x: 26, hang: 1, ground: false });
    f.defend(axis);
    assert.equal(f.vaultUsed, axis === 1);
    assert.ok(axis === 1 ? f.vx > 0 && f.vy > 0 && f.gripLock > 0 : f.roll > 0);
  }
});
test("Escape height follows the stick without cancelling a launcher", () => {
  for (const vertical of [-1, 1]) {
    const f = game(0, 2).player;
    Object.assign(f, { vertical, lock: 0.04, hurt: 0.15, ground: false });
    f.rival.combo = 2;
    f.defend(1);
    assert.ok(f.escaped && f.vy * vertical > 5);
  }
});
import { division, ratingChange } from "./src/league.ts";
import { career, reward } from "./src/mastery.ts";
test("Rank tiers preserve existing ratings and reward upsets", () => {
  assert.deepEqual(
    [999, 1000, 1150, 1350, 1600].map((r) => division(r).name),
    ["Bronze", "Silver", "Gold", "Diamond", "Master"],
  );
  assert.equal(ratingChange(1000, 1000), 16);
  assert.ok(ratingChange(950, 1200) > 16);
  assert.equal(division(1350).remaining, 250);
});
test("Daily XP and tournament victory cannot be farmed by replay", () => {
  const q = game(8, 2);
  assert.equal(reward(q), "");
  q.settings.round = 2;
  q.winner = 1;
  q.kos[0] = 5;
  const text = reward(q),
    xp = career.xp;
  assert.equal(career.cups, 1);
  assert.equal(xp, 470);
  assert.equal(reward(q), text);
  assert.equal(career.xp, xp);
  for (let i = 0; i < 2; i++) {
    const d = game(0, 2);
    d.winner = -1;
    reward(d);
  }
  assert.equal(career.xp, xp + 230);
});
test("A room supports independent selections, including mirror fights", () => {
  const q = new Brawl({
    mode: 0,
    hero: 0,
    count: 4,
    humans: 4,
    picks: [3, 3, 4, 3],
    level: 1,
    live: false,
    arena: 0,
  });
  assert.deepEqual(
    q.fighters.map((f) => f.hero),
    [3, 3, 4, 3],
  );
  assert.notEqual(q.fighters[0], q.fighters[1]);
});
for (let id = 0; id < 5; id++) {
  test("Directional special resource " + id, () => {
    const f = game(0, 2, id).player;
    Object.assign(f, {
      element: [2, 0.8, 0.1, 0, 0.9][id],
      ground: id !== 2,
      overheat: id === 4 ? 0.8 : 0,
      shelf: id === 3 ? 1.2 : 0,
    });
    f.direction([f.dir, 0, 0, -f.dir, -f.dir][id], [0, -1, -1, 0, 0][id]);
    assert.ok(f.signatureTime > 0);
    assert.ok(
      [
        f.relay > 0 && f.element === 0,
        f.armor > 0 && f.rage > 0,
        f.orbit > 0 && f.vy < -20,
        f.ward > 0 && !f.shelf,
        !f.overheat && f.lava > 0,
      ][id],
    );
    f.advance(0, 1 / 120);
    assert.ok(f.signatureTime < 0.54);
  });
}

import { drive, releaseSeat, vector } from "./src/party.ts";
import { frameParty, frameBattle as singleFrame } from "./src/framing.ts";
test("Couch seats keep duplicate hero picks, independent controls and bot boundaries", () => {
  const seats = [3, 3, 1, 2].map((hero, i) => ({ hero, device: i - 1 }));
  const q = new Brawl({
    hero: 3,
    mode: 1,
    count: 8,
    arena: 0,
    level: 1,
    live: false,
    party: { seats, points: [0, 0, 0, 0], cup: false, round: 1 },
  });
  assert.deepEqual(
    q.fighters.slice(0, 4).map((f) => f.hero),
    [3, 3, 1, 2],
  );
  assert.equal(q.side(0), q.side(2));
  assert.notEqual(q.side(0), q.side(1));
  q.countdown = 0;
  q.brains[1].axis = -1;
  q.brains[2].axis = 0.7;
  q.brains[3].axis = -0.6;
  for (let i = 0; i < 24; i++) q.tick(1);
  assert.deepEqual(
    q.fighters.slice(0, 4).map((f) => f.stick),
    [1, -1, 0.7, -0.6],
  );
  drive(q.fighters[1], 0, true);
  assert.ok(q.fighters[1].jumpHeld);
  assert.ok(!q.player.jumpHeld);
  releaseSeat(q.fighters[1]);
  assert.ok(!q.fighters[1].jumpHeld);
  assert.equal(q.player.stick, 1);
});
test("Analog deadzone rescales and clamps diagonals", () => {
  assert.deepEqual(vector(0.05, 0.08, 0.18), [0, 0]);
  assert.deepEqual(vector(1, 0, 0.18), [1, 0]);
  assert.ok(Math.abs(Math.hypot(...vector(1, 1, 0.18)) - 1) < 1e-8);
});
test("Party framing keeps separated humans visible on all screen ratios", () => {
  const q = game(0, 8);
  const humans = q.fighters.slice(0, 4);
  humans[0].x = -43;
  humans[1].x = 46;
  humans[2].y = 24;
  for (const r of [4 / 3, 16 / 10, 16 / 9, 21 / 9]) {
    const f = frameParty(humans, r, singleFrame(q.player, q.fighters, r));
    for (const actor of humans) {
      assert.ok(Math.abs(f.x - actor.x) + 1.6 < f.height * r);
      assert.ok(Math.abs(f.y - actor.y - 1.7) + 1.7 < f.height);
    }
  }
});

import { keyboardDefaults, restoreKeys, keyLabel } from "./src/party.ts";
test("Keyboard defaults migrate old settings without restoring WASD movement", () => {
  const previous = [
    "Space",
    "KeyJ",
    "KeyK",
    "KeyL",
    "KeyT",
    "KeyA",
    "KeyD",
    "KeyW",
    "KeyS",
  ];
  assert.deepEqual(restoreKeys(previous), keyboardDefaults);
  assert.deepEqual(restoreKeys(previous).map(keyLabel), [
    "↑",
    "A",
    "S",
    "D",
    "E",
    "←",
    "→",
    "W",
    "↓",
    "Q",
  ]);
  previous[0] = "KeyH";
  previous[1] = "KeyQ";
  const custom = restoreKeys(previous);
  assert.equal(custom[0], "KeyH");
  assert.equal(custom[1], "KeyQ");
  assert.equal(custom[9], "KeyA");
  assert.equal(new Set(custom).size, 10);
  assert.deepEqual(restoreKeys(custom), custom);
  assert.deepEqual(restoreKeys(["bad"]), keyboardDefaults);
});
test("Dedicated grab works for a second local player without a shield macro", () => {
  const q = game(0, 2);
  const f = q.fighters[1];
  q.player.x = 0;
  f.x = 2;
  f.y = q.player.y = 0;
  f.ground = true;
  f.rival = q.player;
  q.player.safe = 0;
  drive(f, 9, true);
  assert.ok(f.grapple > 0);
  assert.equal(f.guard, false);
  assert.equal(q.player.grapple, 0);
});
import { stepCargo } from "./src/cargo.ts";
function rooftops(count = 4, mode = 0) {
  const q = new Brawl(
    { hero: 0, humans: count, mode, count, arena: 5, level: 1, live: false },
    () => 0.5,
  );
  q.countdown = 0;
  return q;
}
test("Neon District uses Brawl's double jump to land on a roof and walk off the front", () => {
  const q = rooftops(),
    f = q.player;
  const l = q.stage.lifts[0];
  f.x = l.x;
  f.z = l.z;
  f.y = 0;
  f.ground = true;
  f.jumpDown();
  for (let i = 0; i < 150; i++) {
    if (i === 26) {
      f.jumpUp();
      f.jumpDown();
    }
    q.tick(0);
    if (f.ground && f.y > 0) break;
  }
  assert.ok(f.y > 0 && f.ground);
  const y = f.y;
  f.vertical = -1;
  for (let i = 0; i < 104; i++) q.tick(0);
  assert.ok(f.y < y);
});
test("Guard + punch lifts a box. Punch launches and credits damage only once", () => {
  const q = rooftops(2),
    a = q.player,
    b = q.cpu,
    c = q.cargo[0];
  a.x = c.x;
  a.dir = 1;
  a.ground = true;
  b.x = a.x + 6;
  a.defend(0);
  a.press();
  assert.equal(c.carrier, 0);
  stepCargo(q, 0.016);
  assert.ok(c.y > 3);
  a.lock = 0;
  a.stick = 1;
  a.press();
  assert.equal(c.owner, 0);
  for (let t = 0; t < 50; t++) stepCargo(q, 1 / 60);
  assert.equal(q.dealt[0], 16);
  assert.equal(b.percent, 16);
  assert.equal(q.lastHit.get(b).by, 0);
  assert.ok(b.vx > 0 && b.vy > 0);
  assert.ok(c.reset > 0);
});
test("Thrown boxes respect teammates and frontal guard", () => {
  const q = rooftops(4, 1),
    [a, b, mate, other] = q.fighters,
    c = q.cargo[0];
  a.x = c.x;
  a.ground = true;
  a.grab();
  mate.x = a.x + 3;
  b.x = a.x + 6;
  other.x = a.x + 12;
  b.dir = -1;
  b.guard = true;
  a.lock = 0;
  a.stick = 1;
  a.press();
  for (let t = 0; t < 40; t++) stepCargo(q, 1 / 60);
  assert.equal(mate.percent, 0);
  assert.equal(b.percent, 0);
  assert.ok(c.reset > 0 && b.stamina < 1);
});
test("Neon stairs connect the plaza to the bridge in both directions", () => {
  const q = rooftops(),
    f = q.player;
  f.x = q.stage.center;
  f.vertical = 1;
  for (let i = 0; i < 132; i++) q.tick(0);
  assert.ok(f.ground && f.z < -9);
  assert.equal(f.y, 6);
  f.vertical = -1;
  for (let i = 0; i < 165; i++) q.tick(0);
  assert.ok(f.ground && f.z > 0);
  assert.equal(f.y, 0);
});
test("Neon attacks and grabs miss a fighter on another depth lane", () => {
  const q = rooftops(2),
    a = q.player,
    b = q.cpu;
  b.x = a.x + 2.6;
  b.z = 7;
  a.grab();
  assert.equal(a.grapple, 0);
  a.lock = 0;
  a.press();
  for (let i = 0; i < 48; i++) q.tick(0);
  assert.equal(b.percent, 0);
});
test("Crates travel along depth and apply knockback in the throw direction", () => {
  const q = rooftops(2),
    a = q.player,
    b = q.cpu,
    c = q.cargo[0];
  a.x = b.x = c.x;
  b.z = 6;
  a.grab();
  a.lock = 0;
  a.vertical = -1;
  a.press();
  for (let i = 0; i < 40; i++) stepCargo(q, 1 / 60);
  assert.equal(b.percent, 16);
  assert.ok(b.vz > 0);
  assert.equal(b.vx, 0);
});
test("All district spawns have a matching footprint in every size", () => {
  for (let count = 2; count <= 8; count++)
    for (let size = 0; size < 4; size++) {
      const q = new Brawl({
        hero: 0,
        mode: 0,
        count,
        size,
        arena: 5,
        level: 1,
        live: true,
      });
      for (const f of q.fighters)
        assert.ok(
          f.terrain.some(([x, r, y]) => f.x >= x && f.x <= r && f.y === y),
        );
    }
});
test("Side stairs meet both elevated roofs without jumping", () => {
  for (const side of [0, 1]) {
    const q = rooftops(),
      f = q.player,
      roof = q.stage.plan[side];
    f.x = roof.x + (side ? -2.5 : 2.5);
    f.z = 2;
    f.vertical = 1;
    for (let i = 0; i < 97; i++) q.tick(0);
    assert.ok(f.ground && Math.abs(f.y - roof.y) < 0.01);
  }
});
test("Barrels can be lifted, thrown and respawn at the same socket", () => {
  const q = rooftops(2),
    a = q.player,
    b = q.cpu,
    c = q.cargo.find((c) => c.kind === "barrel");
  a.x = c.x;
  a.y = c.y;
  a.z = c.z;
  a.ground = true;
  b.x = a.x + 4;
  b.y = a.y;
  b.z = a.z;
  a.grab();
  assert.equal(c.carrier, 0);
  a.lock = 0;
  a.stick = 1;
  a.press();
  for (let i = 0; i < 60; i++) stepCargo(q, 1 / 60);
  assert.equal(b.percent, 12);
  assert.ok(c.reset > 0);
  for (let i = 0; i < 425; i++) stepCargo(q, 1 / 60);
  assert.equal(c.kind, "barrel");
  assert.equal(c.reset, 0);
  assert.deepEqual([c.x, c.y, c.z], [c.homeX, c.homeY, c.homeZ]);
});
test("District facade rebounds a launched fighter but blocks ordinary walking", () => {
  const q = rooftops(2),
    f = q.player,
    l = q.stage.plan[0];
  f.x = l.x;
  f.z = l.z + l.w + 0.025;
  f.y = 0.7;
  f.ground = false;
  f.launched = true;
  f.lock = 0.5;
  f.vz = -18;
  q.tick(0);
  assert.ok(f.vz > 0);
  assert.equal(f.performance, "wallHit");
  f.vz = -10;
  f.launched = false;
  f.z = l.z + l.w + 0.025;
  q.tick(0);
  assert.equal(f.vz, 0);
});
test("Street kit contains indexed, complete geometry for the district and every throwable", async () => {
  const { readFile } = await import("node:fs/promises");
  const { throwables } = await import("./src/cargo.ts");
  const index = JSON.parse(
    await readFile(new URL("./src/streetkit.json", import.meta.url)),
  );
  const bytes = await readFile(
    new URL("./public/streetkit.bin", import.meta.url),
  );
  for (const name of [
    "deck",
    "ramen",
    "rail",
    "arcade",
    "sign",
    "vent",
    "vending",
    "louver",
    "conduit",
    "truss",
    "arcadeRose",
    ...Object.keys(throwables),
  ])
    assert.ok(index[name]);
  let cursor = 0;
  for (const [offset, n, m] of Object.values(index)) {
    assert.equal(offset, cursor);
    assert.ok(n > 0 && m > 0 && m % 3 === 0);
    cursor += n * 10;
    for (let i = 0; i < m; i++, cursor += 2)
      assert.ok(bytes.readUInt16LE(cursor) < n);
  }
  assert.equal(cursor, bytes.length);
});
test("A high facade stops a thrown box before it reaches a fighter behind it", () => {
  const q = rooftops(2),
    c = q.cargo[0],
    roof = q.stage.plan[0];
  Object.assign(c, {
    owner: 0,
    x: roof.x,
    z: roof.z + roof.w + 1,
    y: 1.1,
    vz: -24,
    vy: 5,
  });
  const b = q.cpu;
  b.x = roof.x;
  b.z = roof.z;
  for (let i = 0; i < 45; i++) stepCargo(q, 1 / 60);
  assert.ok(c.reset > 0);
  assert.equal(b.percent, 0);
});

import {
  burst,
  hazard,
  stepScenery,
  behindCover,
  sockets,
} from "./src/scenery.ts";
import { section } from "./src/neon.ts";
import { districts, firstDistrict } from "./src/worlds.ts";
function worldMatch(arena, count = 4, mode = 0, size = 2) {
  const q = new Brawl(
    { hero: 0, humans: count, mode, count, arena, level: 1, size, live: true },
    () => 0.5,
  );
  q.countdown = 0;
  return q;
}
for (const [i, w] of districts.entries()) {
  test(
    w.name + " has playable spawns and solid rendered decks at every size",
    () => {
      for (let count = 2; count <= 8; count++)
        for (let size = 0; size < 4; size++) {
          const q = worldMatch(i + firstDistrict, count, 0, size),
            s = q.stage;
          const supports = (o) =>
            section(s.center, s.width * 9.21, s.plan, o.z).some(
              ([a, b, h]) => o.x >= a && o.x <= b && Math.abs(o.y - h) < 0.0001,
            );
          for (const p of [...s.plan, ...q.fighters])
            assert.ok(
              supports(p),
              JSON.stringify([count, size, p.x, p.y, p.z]),
            );
          for (let j = 0; j < 10; j++) q.tick(0);
          for (const f of q.fighters)
            assert.ok(Number.isFinite(f.x + f.y + f.z) && f.lives > 0);
        }
    },
  );
}
test("Glass fractures, drops its collision and regenerates with the visual bridge", () => {
  for (const id of [5, 9]) {
    const q = worldMatch(id),
      s = q.stage,
      l = s.plan[4],
      f = q.player;
    Object.assign(f, { x: l.x, z: l.z, y: l.y, punch: 0.09 });
    const frames = q.scenery;
    for (let i = 0; i < (id === 9 ? 2 : 3); i++) stepScenery(q, 0.46, [f]);
    assert.equal(frames.cracks, 0);
    assert.equal(l.hidden, true);
    assert.equal(s.lifts[4].hidden, true);
    assert.ok(
      !section(s.center, s.width * 9.21, s.plan, l.z).some(
        (line) => line[2] === 6,
      ),
    );
    stepScenery(q, 5.2, []);
    assert.equal(l.hidden, false);
    assert.equal(s.lifts[4].hidden, false);
  }
});
test("Relay stuns opponents only and the vending cell restores stamina and charge once", () => {
  const q = worldMatch(5, 4, 1),
    { relay, vending } = sockets(q.stage),
    [f, rival, ally] = q.fighters;
  for (const v of q.fighters) Object.assign(v, { ...relay, y: 0, safe: 0 });
  f.punch = 0.08;
  stepScenery(q, 0.01, [f]);
  assert.ok(rival.ice > 0);
  assert.equal(ally.ice, 0);
  Object.assign(f, { ...vending, punch: 0.08, stamina: 0.3, cd: f.style.cd });
  stepScenery(q, 0.01, [f]);
  assert.ok(q.scenery.cell);
  f.punch = -1;
  f.z += 1.6;
  stepScenery(q, 0.5, [f]);
  assert.equal(f.stamina, 1);
  assert.ok(f.cd < f.style.cd);
  assert.equal(q.scenery.cell, 0);
});
test("Elevator carries a grounded fighter and the Sky Temple fan launches higher", () => {
  for (const id of [5, 7]) {
    const q = worldMatch(id),
      f = q.player,
      l = q.stage.plan[7];
    Object.assign(f, { x: l.x, z: l.z, y: l.y, ground: true });
    q.elapsed = 2;
    stepScenery(q, 0.01, [f]);
    assert.equal(f.y, l.y);
    assert.ok(f.y > 2);
    Object.assign(f, {
      ...sockets(q.stage).fan,
      y: 0,
      ground: true,
      gateLock: 0,
    });
    stepScenery(q, 0.01, [f]);
    assert.equal(f.vy, id === 7 ? 22 : 19);
    assert.ok(!f.ground);
  }
});
test("Lane telegraph matches damage and does not catch airborne or guarded fighters", () => {
  for (const id of [6, 8, 10]) {
    const q = worldMatch(id),
      [f, b, c, d] = q.fighters;
    const { z, warning } = hazard(q.stage, 9);
    assert.ok(warning);
    for (const v of q.fighters) Object.assign(v, { z, y: 0, safe: 0 });
    b.guard = true;
    c.y = 2;
    d.z = z + 2;
    q.elapsed = 10.001;
    stepScenery(q, 0.01, q.fighters);
    assert.equal(f.percent, id === 8 ? 15 : 10);
    for (const v of [b, c, d]) assert.equal(v.percent, 0);
    if (id === 10) assert.ok(f.ice > 0);
    q.stage.live = false;
    assert.equal(hazard(q.stage, 9).warning, false);
  }
});
test("Barrel splash respects cover, guard, team and direct-hit exclusions", () => {
  const q = worldMatch(8, 6, 1),
    [a, b, ally, c, , d] = q.fighters;
  const l = q.stage.plan[6];
  const impact = { x: l.x, z: l.z - l.depth - 0.3, y: 0, owner: 0 };
  for (const f of q.fighters)
    Object.assign(f, { x: impact.x, y: 0, z: impact.z, safe: 0 });
  c.z = l.z + l.depth + 0.3;
  d.guard = true;
  assert.ok(behindCover(q.stage, impact, c));
  burst(q, impact, b);
  assert.equal(q.dealt[0], 0);
  burst(q, impact);
  assert.equal(q.dealt[0], 8);
  assert.equal(b.percent, 8);
  for (const v of [a, ally, c, d]) assert.equal(v.percent, 0);
});
test("A direct strike breaks a loose crate, which respawns at its socket", () => {
  const q = worldMatch(6),
    c = q.cargo[0];
  Object.assign(q.player, { x: c.x - 1, y: c.y, z: c.z, punch: 0.08, dir: 1 });
  stepCargo(q, 0.01);
  assert.equal(c.reset, 7);
  stepCargo(q, 7);
  assert.equal(c.reset, 0);
  assert.equal(c.x, c.homeX);
});
test("All human slots can aim in depth and commit to the selected rival for a strike", () => {
  const q = worldMatch(5, 3),
    [a, b, c] = q.fighters;
  for (const [i, f] of q.fighters.entries())
    Object.assign(f, { x: 0, y: 0, z: [-2, 0, 2][i], ground: true, safe: 0 });
  b.vertical = -1;
  q.tick(0);
  assert.equal(b.rival, c);
  b.punch = 0.01;
  b.vertical = 1;
  q.tick(0);
  assert.equal(b.rival, c);
});
test("A confirmed aerial follow closes depth once without consuming an extra jump", () => {
  const q = worldMatch(5, 2),
    [a, b] = q.fighters;
  Object.assign(a, {
    x: 0,
    y: 4,
    z: 0,
    ground: false,
    airChase: 0.4,
    punch: 0.01,
    connected: false,
  });
  Object.assign(b, { x: 0, y: 5, z: 4, ground: false });
  const jumps = a.jumps;
  q.tick(0);
  assert.equal(a.airChase, 0);
  assert.ok(a.vz > 0 && a.z > 0);
  assert.equal(a.jumps, jumps);
});

import { trajectory, launchCargo } from "./src/cargo.ts";
import { steer } from "./src/districtAI.ts";
test("Aimed cargo and its guide hit the same opponent on a diagonal across levels", () => {
  const q = rooftops(2),
    [a, b] = q.fighters,
    c = q.cargo[0];
  Object.assign(a, { x: 0, y: 0, z: 0, ground: true, stick: 0, vertical: 0 });
  Object.assign(b, { x: 5, y: 1.8, z: 4, safe: 0 });
  c.carrier = 0;
  const { path, target } = trajectory(q, c);
  assert.equal(target, 1);
  a.press();
  for (let j = 0; j < 100 && !c.reset; j++) stepCargo(q, 1 / 120);
  assert.equal(b.percent, 16);
  assert.equal(c.x, path.at(-1).x);
  assert.equal(c.z, path.at(-1).z);
  a.vertical = 1;
  assert.ok(launchCargo(a, c.kind).vz < 0);
});
for (const kind of ["freight", "barrel"]) {
  test(
    kind + " perfect block catches, transfers ownership and can be returned",
    () => {
      const q = rooftops(2),
        [a, b] = q.fighters,
        c = q.cargo.find((v) => v.kind === kind);
      Object.assign(a, { x: -3, y: 0, z: 0, ground: true, safe: 0 });
      Object.assign(b, { x: 3, y: 0, z: 0, ground: true, safe: 0 });
      Object.assign(c, { owner: 0, carrier: -1, x: 1.91, y: 1, z: 0, vx: 24 });
      b.defend(0);
      b.guardTime = 0.15;
      stepCargo(q, 1 / 120);
      assert.equal(c.carrier, 1);
      assert.equal(c.owner, -1);
      assert.equal(c.reset, 0);
      assert.equal(b.percent, 0);
      assert.equal(q.scenery.burst, 0);
      b.press();
      for (let i = 0; i < 60 && !c.reset; i++) stepCargo(q, 1 / 120);
      assert.equal(q.lastHit.get(a).by, 1);
      assert.ok(a.percent > 0);
      assert.equal(q.dealt[0], 0);
      assert.equal(q.dealt[1], a.percent);
    },
  );
}
test("Holding guard beyond the catch window still blocks a crate", () => {
  const q = rooftops(2),
    [a, b] = q.fighters,
    c = q.cargo[0];
  Object.assign(c, { owner: 0, x: b.x - 1, y: 1, z: b.z, vx: 24 });
  b.defend(0);
  b.guardTime = 0.17;
  stepCargo(q, 1 / 120);
  assert.ok(c.reset);
  assert.equal(c.carrier, -1);
  assert.equal(b.percent, 0);
});
test("A depth roll moves away on the chosen axis and uses the existing evade cooldown", () => {
  const q = rooftops(2),
    f = q.player;
  Object.assign(f, { x: 0, y: 0, z: 0, ground: true, vertical: -1 });
  f.defend(0);
  for (let i = 0; i < 18; i++) q.tick(0);
  assert.ok(f.z > 1.5 && f.roll > 0 && f.evade > 0);
  assert.ok(Math.abs(f.x) < 0.01);
});
test("Shoulder contact transfers momentum in depth without pushing a fighter sideways", () => {
  const q = rooftops(2),
    [a, b] = q.fighters;
  Object.assign(a, { x: 0, y: 0, z: 0, vz: 8 });
  Object.assign(b, { x: 0, y: 0, z: 1.9, vz: 0 });
  q.separate(a, b, 1 / 120);
  assert.ok(a.z < 0 && b.z > 1.9);
  assert.equal(a.x, b.x);
  assert.ok(b.vz > 0);
});
test("A string of confirmed hits resets on retaliation, switching opponent, or timeout", () => {
  const q = rooftops(),
    [a, b, c] = q.fighters;
  q.credit(0, b, 6);
  q.elapsed = 0.4;
  q.credit(0, b, 10);
  assert.equal(a.runHits, 2);
  assert.equal(a.runDamage, 16);
  q.credit(0, c, 7);
  assert.equal(a.runHits, 1);
  q.elapsed += 1;
  q.credit(0, c, 9);
  assert.equal(a.runDamage, 9);
  q.credit(2, a, 3);
  assert.equal(a.runHits, 0);
  assert.equal(q.dealt[0], 32);
});
test("Bot paths handle capture points, telegraphed volleys and cargo", () => {
  const q = worldMatch(6, 2),
    f = q.cpu;
  Object.assign(f, { x: 0, y: 0, z: hazard(q.stage, 9).z, ground: true });
  q.elapsed = 9.76;
  steer(q, f, 1, 0);
  // Jump input goes through the shared buffer, then gravity advances at 120 Hz.
  for (let tick = 0; tick < 32; tick++) q.tick(0);
  assert.ok(f.y > 1.5 && !f.ground);
  assert.equal(f.percent, 0);
  const k = worldMatch(8, 2, 5);
  k.hill = 1;
  Object.assign(k.cpu, { x: -4, z: 4 });
  assert.deepEqual(steer(k, k.cpu, 1, 0), [1, 1]);
  const b = rooftops(2),
    v = b.cpu,
    c = b.cargo[0];
  Object.assign(v, { x: c.x, z: c.z, y: 0, ground: true });
  b.player.x = c.x + 7;
  b.elapsed = 2;
  steer(b, v, 1, 0);
  assert.equal(c.carrier, 1);
  v.lock = 0;
  steer(b, v, 1, 0);
  assert.equal(c.owner, 1);
  assert.ok(c.vx > 0);
});
test("Recovery at either depth edge returns toward the plaza without lateral drift", () => {
  for (const side of [-1, 1]) {
    const q = rooftops(2),
      f = q.player;
    Object.assign(f, {
      x: q.stage.center,
      z: side * (9.21 * q.width + 0.88),
      ground: false,
      jumps: 2,
      y: -0.46,
    });
    f.recover();
    assert.ok(f.vz * side < 0 && f.vy > 0);
    for (let i = 0; i < 20; i++) q.tick(0);
    assert.equal(f.outside, false);
    assert.ok(Math.abs(f.x - q.stage.center) < 0.01);
  }
});

import { Fractures, integrate, surface } from "./src/fracture.ts";
import { strikePose } from "./src/strikePose.ts";
import { attacks } from "./src/motion.ts";

test("All five rigs accent their own contact frames without changing hit detection", () => {
  for (let hero = 0; hero < 5; hero++) {
    const f = worldMatch(5).player;
    f.hero = hero;
    for (const action of attacks) {
      f.action = action;
      const [start, length, rows] = bank[hero][action];
      f.punch = (start + length * 0.5) / 60;
      const before = tip(f),
        pose = strikePose(f);
      assert.ok(
        before && pose.snap > 0.8 && pose.load < 0.001 && pose.recoil < 0.001,
        action,
      );
      assert.deepEqual(tip(f), before);
      f.punch = (rows.length - 1) / 60;
      assert.ok(strikePose(f).snap < 0.001);
    }
  }
});
for (const [i, w] of districts.entries()) {
  test(
    w.name + " fragments respect decks, hidden bridges and solid walls",
    () => {
      const q = worldMatch(firstDistrict + i),
        stage = q.stage;
      const [l, , , , bridge] = stage.plan;
      assert.equal(surface(stage, l.x, 10, l.z), l.y);
      const z = bridge.z + bridge.depth * 0.7,
        x = bridge.x + bridge.w * 0.65;
      assert.equal(surface(stage, x, 7, z), 6);
      stage.plan[4].hidden = true;
      assert.ok(surface(stage, x, 7, z) < 6);
      assert.equal(
        surface(stage, stage.center + stage.width * 10, 7, 0),
        -Infinity,
      );
      const fx = new Fractures();
      fx.step(q, 1, false);
      q.scenery.broken = 5;
      q.elapsed += 1 / 60;
      fx.step(q, 1, false);
      assert.equal(fx.pieces.length, 32);
      const p = fx.pieces[0];
      Object.assign(p, {
        x: l.x + l.w - 0.16,
        z: l.z + 0.21,
        y: 1,
        vx: -10,
        vz: -3,
        vy: 0,
      });
      integrate(p, stage, 1 / 90);
      assert.ok(p.vx + p.vz > 0);
    },
  );
}
test("Break events fire once, remain bounded, expire and honor reduced motion", () => {
  const q = worldMatch(5),
    fx = new Fractures();
  const advance = (reduced = false) => {
    q.elapsed += 1 / 60;
    fx.step(q, 0, reduced);
  };
  advance();
  q.cargo[0].reset = 7;
  advance();
  advance();
  assert.equal(fx.pieces.length, 8);
  q.scenery.vending = 10;
  q.scenery.relay = 8;
  q.scenery.broken = 5;
  advance();
  assert.equal(fx.pieces.length, 32);
  for (let i = 0; i < 150; i++) advance();
  assert.equal(fx.pieces.length, 0);
  q.cargo[0].reset = 0;
  advance();
  q.cargo[0].reset = 7;
  advance(true);
  advance();
  assert.equal(fx.pieces.length, 0);
});
test("Ice retains more horizontal energy and rebounds higher than timber", () => {
  const q = worldMatch(5),
    stage = q.stage;
  const fx = new Fractures();
  for (const kind of ["ice", "timber"]) fx.emit(kind, 0, 0, 0, 1, 0);
  for (const p of fx.pieces) {
    Object.assign(p, {
      x: stage.center,
      y: 0.11,
      z: 0,
      roll: 0,
      h: 0.1,
      vx: 3,
      vy: -10,
      vz: 0,
      spin: 0,
    });
    integrate(p, stage, 1 / 90);
    assert.equal(p.y, 0.1);
  }
  const [ice, wood] = fx.pieces;
  assert.ok(ice.vy > wood.vy && ice.vx > wood.vx);
});
test("Classic factory and ice platform falls also emit fragments", () => {
  for (const id of [1, 3]) {
    const q = worldMatch(id),
      fx = new Fractures();
    fx.step(q, 0, false);
    q.elapsed += 1 / 60;
    q.stage.lifts[1].fall = 3.4;
    fx.step(q, 0, false);
    assert.equal(fx.pieces[0].kind, id === 3 ? "ice" : "alloy");
  }
});

import { nearby } from "./src/cargo.ts";
for (let id = 0; id <= 10; id++) {
  test("Interactive kit pickup, supply and steam cycle on arena " + id, () => {
    const q = new Brawl(
      {
        arena: id,
        count: 4,
        mode: 0,
        level: 1,
        hero: 0,
        live: true,
        items: true,
      },
      () => 0.5,
    );
    q.countdown = 0;
    const f = q.player,
      c = q.cargo[0],
      p = sockets(q.stage);
    Object.assign(f, {
      x: c.x,
      y: c.y,
      z: c.z,
      ground: true,
      safe: 0,
      stamina: 0,
      punch: 0.08,
    });
    stepCargo(q, 1 / 120);
    assert.ok(c.reset > 0 && c.supply);
    f.punch = -1;
    for (let i = 0; i < 62; i++) stepCargo(q, 1 / 120);
    assert.equal(c.supply, false);
    assert.equal(f.stamina, 0.38);
    const initial = q.scenery;
    Object.assign(f, { ...p.sign, punch: 0.08 });
    stepScenery(q, 0.01, [f]);
    assert.equal(q.scenery.sign, 9);
    assert.equal(initial.sign, 0);
    Object.assign(f, { ...p.pipe, gateLock: 0, punch: 0.08, ground: true });
    stepScenery(q, 0.01, [f]);
    assert.equal(q.scenery.pipe, 8);
    assert.equal(f.vy, 18);
    assert.equal(f.ground, false);
    stepScenery(q, 10, []);
    assert.equal(q.scenery.pipe, 0);
    assert.equal(q.scenery.sign, 0);
  });
}
test("Ignition propagates once to a nearby free barrel, never to a carried barrel", () => {
  const q = worldMatch(5);
  const [a, b] = q.cargo.filter((c) => c.kind === "barrel");
  const f = q.player;
  Object.assign(b, { x: a.x + 1, y: a.y, z: a.z });
  Object.assign(f, { x: a.x, y: a.y, z: a.z, punch: 0.08 });
  stepCargo(q, 1 / 120);
  assert.ok(a.reset && b.fuse && !b.reset);
  assert.notEqual(nearby(q, f), b);
  f.punch = -1;
  for (let i = 0; i < 48; i++) stepCargo(q, 1 / 120);
  assert.ok(b.reset && !b.fuse);
  assert.equal(q.scenery.blastX, b.x);
  const q2 = worldMatch(5);
  const [c, d] = q2.cargo.filter((c) => c.kind === "barrel");
  Object.assign(q2.player, { x: c.x, y: c.y, z: c.z, punch: 0.08 });
  Object.assign(d, { x: c.x + 1, y: c.y, z: c.z, carrier: 1 });
  stepCargo(q2, 1 / 120);
  assert.equal(d.fuse, 0);
});
test("Floe warns, disappears, restores and derives its state from rollback data", () => {
  const q = worldMatch(9),
    l = q.stage.plan.at(-2),
    f = q.player;
  Object.assign(f, { x: l.x, y: l.y, z: l.z, ground: true });
  stepScenery(q, 1 / 120, [f]);
  const intact = q.scenery;
  assert.ok(intact.iceLeft > 4 && !l.hidden);
  stepScenery(q, 1.7, []);
  const broken = q.scenery;
  assert.ok(l.hidden);
  assert.equal(broken.iceRight, 0);
  q.stage.updateDistrict(q.elapsed, false, [], intact);
  assert.equal(l.hidden, false);
  q.stage.updateDistrict(q.elapsed, false, [], broken);
  assert.equal(l.hidden, true);
  stepScenery(q, 4, []);
  assert.equal(l.hidden, false);
});
test("Shuttle displacement transfers once, only to grounded riders", () => {
  const q = worldMatch(8),
    l = q.stage.plan[7],
    f = q.player;
  Object.assign(f, { x: l.x + 0.32, y: l.y, z: l.z, ground: true });
  const start = l.x;
  q.stage.updateDistrict(0.5, false, [f]);
  assert.ok(l.x > start);
  assert.equal(f.x, l.x + 0.32);
  const before = f.x;
  q.stage.updateDistrict(0.5, false, [f]);
  assert.equal(f.x, before);
  f.ground = false;
  q.stage.updateDistrict(0.8, false, [f]);
  assert.equal(f.x, before);
});
