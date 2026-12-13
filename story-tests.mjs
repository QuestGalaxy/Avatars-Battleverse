import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  Journey,
  restore,
  upgrade,
  level,
  points,
  plus,
  chooseHero,
} from "./src/saga.ts";
for (let n = 0; n < 10; n++) {
  test("region " + n + " landmarks and return from caves", () => {
    const s = fresh();
    s.chapter = s.done = n;
    s.seen = true;
    const q = new Journey(s);
    for (let z = 0; z < 3; z++) {
      q.zone = z;
      q.build();
      assert.equal(q.items.filter((a) => a.kind === "seal").length, 3);
      const gate = q.items.find((a) => a.kind === "gate");

      const portal = q.items.find((a) => a.kind === "portal");
      q.g.x = portal.x;
      q.g.y = portal.y - 1;
      q.g.guard = true;
      const old = q.items;
      q.grab(portal);
      assert.equal(q.cave, true);
      const chest = q.items.find((a) => a.kind === "vault");

      for (const a of q.items.filter((a) => a.kind === "crystal")) q.grab(a);
      q.grab(chest);
      assert.ok(!q.cave);
      assert.equal(q.items, old);
      assert.equal(portal.hp, 0);
      assert.equal(q.seal, 0);
      assert.ok(q.items.some((a) => a.kind === "bot" && a.hp > 0));
      q.g.x = q.end + 2;
      q.g.y = 10;
      q.tick(1 / 120);
      assert.equal(q.zone, z + 1);
      assert.equal(q.mode, z === 2 ? "challenge" : "field");
      assert.equal(s.done, n);
      q.grab(gate);
      assert.equal(q.zone, z + 1);
      assert.equal(s.checks[n], z + 1);
      const reload = new Journey(restore(JSON.stringify(s)));
      assert.equal(reload.zone, z + 1);
    }
  });
  test("phase barriers " + n, () => {
    const s = fresh();
    s.seen = true;
    s.chapter = s.done = n;
    s.checks[n] = 3;
    const q = new Journey(s);
    q.skip();
    for (let k = 0; k < 3; k++) {
      assert.equal(q.phase, k);
      const hp = q.boss;
      q.hit(100, 1e5);
      assert.equal(hp, q.boss);
      q.barrier = false;
      q.hit(100, 1e5);
    }
    assert.equal(q.mode, "fall");
    q.skip();
    assert.equal(q.mode, "reward");
    const xp = s.xp;
    assert.ok(!q.reward(n + ".boss", 240, 60));
    assert.equal(s.xp, xp);
  });
}
test("traits survive changes and NG+", () => {
  let s = fresh();
  assert.equal(chooseHero(s, 1), false);
  s.done = 10;
  s.coins = 1000;
  s.xp = 20000;
  assert.equal(level(s), 50);
  assert.ok(upgrade(s, 0));
  assert.equal(points(s), 48);
  chooseHero(s, 3);
  assert.equal(points(s), 49);
  for (let i = 0; i < 4; i++) assert.ok(upgrade(s, 3));
  assert.ok(!upgrade(s, 3));
  s = restore(JSON.stringify(s));
  assert.ok(!plus(s));
  s.ending = "many";
  assert.ok(plus(s));
  assert.equal(s.levels[0], 1);
  assert.equal(s.gear[3], 4);
  assert.equal(s.checks[0], 0);
});
test("bad saves fall back safely", () => {
  for (const value of [
    null,
    "{",
    "123",
    JSON.stringify({ ...fresh(), chapter: 40 }),
  ])
    assert.deepEqual(restore(value), fresh());
});
test("all eight boosts in the 30 zones", () => {
  const found = new Set();
  for (let n = 0; n < 10; n++)
    for (let z = 0; z < 3; z++) {
      const s = fresh();
      s.seen = true;
      s.chapter = s.done = n;
      s.checks[n] = z;
      const q = new Journey(s);
      for (let a of q.items.filter((x) => x.kind === "buff")) {
        q.hp = 1;
        q.grab(a);
        if (q.mode === "transform") q.skip();
        if (q.hp > 1) found.add(4);
        q.buff.forEach((b, i) => {
          if (b) found.add(i);
        });
      }
    }
  assert.equal(found.size, 8);
});

function skyfall(hero = 0) {
  return new Journey({ ...fresh(), hero, seen: true });
}
test("Expedition distinguishes a short hop from a held jump", () => {
  function height(tap) {
    const j = skyfall();
    j.tick(0.01);
    j.jump();
    if (tap) j.g.jumpUp();
    for (let i = 0; i < 32; i++) j.tick(0.01);
    return j.g.y;
  }
  assert.ok(height(true) + 1 < height(false));
});
test("Joystick changes the strike and guard actions", () => {
  const j = skyfall();
  j.tick(0.01, 0, false, false, 1);
  j.strike();
  assert.equal(j.g.action, "upper");
  const roll = skyfall();
  roll.tick(0.01, 1, true);
  assert.ok(roll.g.roll > 0);
  const block = skyfall(),
    hp = block.hp;
  block.tick(0.01, 0, true);
  block.hurt(10);
  assert.equal(block.hp, hp);
  assert.ok(block.g.counter > 0);
});
test("Wall kick sends the hero away and disables immediate reattachment", () => {
  const j = skyfall();
  j.g.ground = false;
  j.wall = 1;
  j.jump();
  assert.ok(j.g.vx < 0 && j.g.vy > 0 && j.wallTime > 0);
});
test("Skyfall routes introduce six enemy types", () => {
  const types = new Set();
  for (let zone = 0; zone < 3; zone++) {
    const s = fresh();
    s.checks[0] = zone;
    s.seen = true;
    for (const a of new Journey(s).items)
      if (a.kind === "bot") types.add(a.species);
  }
  assert.deepEqual([...types].sort(), [0, 1, 2, 3, 4, 5]);
});

test("A cave can be left with no crystals and the treasure remains available", () => {
  const q = skyfall();
  q.enterCave();
  q.g.x = q.end;
  q.tick(1 / 120);
  assert.equal(q.cave, false);
  assert.ok(!q.s.flags[q.prefix + "cavern"]);
  assert.equal(q.zone, 0);
});
test("Gates persist once, including on older saves, and never skip a living boss", () => {
  const s = fresh();
  s.seen = true;
  s.flags["0.0.door"] = true;
  const q = new Journey(s);
  for (let z = 0; z < 3; z++) {
    const g = q.items.find((o) => o.kind === "gate");
    q.g.x = g.x - 1;
    q.g.y = g.y - 1;
    q.tick(1 / 120);
    assert.equal(q.zone, z + 1);
    assert.equal(s.coins, z * 8);
  }
  q.skip();
  q.g.x = 18;
  q.tick(1 / 120);
  q.skip();
  assert.equal(q.mode, "battle");
  assert.equal(s.done, 0);
  assert.equal(s.checks[0], 3);
});
test("A retry preserves the last platform and the current field", () => {
  const q = skyfall();
  const f = q.floors.find((l) => l.x === 24 && l.w >= 4);
  q.g.x = f.x;
  q.g.y = f.y;
  q.tick(1 / 120);
  const items = q.items;
  q.hurt(999);
  assert.equal(q.mode, "lost");
  q.retry();
  assert.equal(q.mode, "field");
  assert.equal(q.hp, q.max);
  assert.equal(q.g.x, 24);
  assert.equal(q.items, items);
  assert.equal(q.s.done, 0);
});
