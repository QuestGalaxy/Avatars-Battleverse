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
