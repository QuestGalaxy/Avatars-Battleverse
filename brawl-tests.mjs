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
