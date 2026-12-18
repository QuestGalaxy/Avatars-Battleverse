import test from "node:test";
import assert from "node:assert/strict";
import { Royale, rules, dt } from "./src/royale/game.ts";
import { District, flight, dist } from "./src/royale/map.ts";
import { styles } from "./src/duel.ts";
const match = (size = 8) => new Royale({ size, hero: 0, seed: 123 });
function place(a, t) {
  a.tile = t;
  a.x = t.x;
  a.z = t.z;
  a.y = t.y;
}
test("Bridge has separate traversable street and deck. Attacks cannot pass through.", () => {
  const q = match(),
    [a, b] = q.fighters,
    [under, above] = q.map.at(0, -15);
  assert.equal(under.y, 0);
  assert.equal(above.y, 12);
  const path = q.map.route(q.map.at(-2, -15)[0], q.map.at(4, -15)[0]);
  assert.ok(path.length >= 6 && path.every((e) => e.to.y === 0));
  place(a, above);
  place(b, under);
  a.storm = 1;
  q.attack(a, b);
  assert.equal(b.hp, rules.hp);
  place(b, q.map.at(1, -15)[1]);
  q.attack(a, b);
  assert.ok(b.hp < rules.hp);
});
for (const size of [4, 8])
  test(size + "P reachable layers, jumps and independent approaches", () => {
    const m = new District(size),
      blocked = new Set(m.crates.map((c) => c.tile));
    const seen = new Set([m.spawns[0]]);
    for (const t of seen)
      for (const e of t.links) {
        if (!blocked.has(e.to)) seen.add(e.to);
        if (flight(e.kind))
          for (const s of styles)
            assert.ok(dist(t, e.to) <= s.speed * flight(e.kind));
      }
    assert.equal(seen.size, m.tiles.length - blocked.size);
    for (const d of m.decks) {
      assert.ok(m.route(d.tiles[0], m.at(0, 0)[0]).length);
      const entrances = new Set();
      for (const t of seen)
        for (const { to } of t.links)
          if (t.y !== d.y && d.tiles.includes(to)) entrances.add(t);
      assert.ok(entrances.size >= 2);
    }
  });
test("Healing moves to its second site after cooldown", () => {
  const q = match(),
    item = q.items[0],
    a = q.fighters[0],
    old = item.tile;
  place(a, old);
  a.hp = 12;
  q.tick();
  assert.ok(a.hp > 12);
  assert.ok(item.next > 0);
  q.elapsed = item.next;
  q.tick();
  assert.notEqual(item.tile, old);
});
test("Simultaneous final eliminations tie even with unequal damage", () => {
  const q = match(4);
  q.fighters[0].dealt = 123;
  for (const a of q.fighters) q.damage(a, rules.hp);
  q.settle();
  assert.ok(q.draw && q.done);
});
test("Remaining health, then damage, then draw at the time limit", () => {
  for (const [hp, dealt, winner] of [
    [1, 0, 0],
    [0, 4, 1],
    [0, 0, -1],
  ]) {
    const q = match(4);
    q.elapsed = q.limit;
    const [a, b] = q.fighters;
    q.fighters.slice(2).forEach((v) => (v.hp = 0));
    b.hp -= hp;
    b.dealt = dealt;
    q.settle();
    assert.equal(q.done, true);
    assert.equal(q.draw, winner === -1);
    if (winner >= 0) assert.equal(q.ranking[0].id, winner);
  }
});
test("A fall costs HP and restores the last safe tile", () => {
  const q = match(4),
    a = q.fighters[0];
  a.x = 90;
  q.fall(a);
  assert.equal(a.x, a.tile.x);
  assert.equal(a.hp, rules.hp - rules.fall);
});
test("Zone gives warning and deals increasing damage outside", () => {
  const q = match(),
    a = q.fighters[0];
  q.elapsed = q.limit - 20;
  q.tick();
  assert.ok(Number.isFinite(q.zone));
  assert.equal(a.hp, rules.hp);
  q.elapsed = q.limit - 1;
  place(a, q.map.at(0, 19)[0]);
  q.tick();
  assert.ok(a.hp < rules.hp);
  assert.ok(q.radius < 4);
});
test("Cover absorbs hits before breaking", () => {
  const q = match(),
    [a, b] = q.fighters;
  place(a, q.map.at(-2, 7)[0]);
  place(b, q.map.at(0, 7)[0]);
  q.attack(a, b);
  q.attack(a, b);
  assert.equal(b.hp, rules.hp);
  q.attack(a, b);
  assert.ok(b.hp < rules.hp);
});
test("Every avatar lands on each kind of traversal link", () => {
  for (const size of [4, 8]) {
    const q = match(size),
      a = q.fighters[0];
    const arcs = new Set();
    for (const t of q.map.tiles)
      for (const e of t.links) {
        if (e.kind === "walk") continue;
        const key = [e.kind, e.to.y - t.y, dist(e.to, t)].join();
        if (arcs.has(key)) continue;
        arcs.add(key);
        for (let hero = 0; hero < styles.length; hero++) {
          a.hero = hero;
          place(a, t);
          a.plan = [e];
          for (let i = 0; i < 2 / dt && a.tile !== e.to; i++) q.move(a);
          assert.equal(a.tile, e.to);
          assert.equal(a.y, e.to.y);
          assert.ok(a.ground && a.vx <= styles[hero].speed);
        }
      }
  }
});
test("Seed 16 never stalls at opposite corners of the final zone", () => {
  const q = new Royale({ size: 8, hero: 1, seed: 16 });
  for (let i = 0; i < 90 / dt && !q.done; i++) q.tick();
  assert.ok(q.done);
  assert.equal(q.stuck, 0);
});

import { Director } from "./src/royale/camera.ts";
import { project, inside } from "./src/royale/layout.ts";
import { clip } from "./src/motion.ts";
test("Every rooftop landing projects into its painted playable polygon", () => {
  for (const size of [4, 8]) {
    const m = new District(size);
    const { origin, width, scale, roofs } = m.layout;
    for (const [i, d] of m.decks.entries()) {
      assert.ok(d.tiles.length > 5);
      for (const t of d.tiles)
        assert.ok(
          inside(
            width / 2 + scale * t.x,
            origin + scale * project(t.z, t.y),
            roofs[i].hull,
          ),
        );
    }
  }
});
test("Automatic framing protects full fighter silhouettes through elevation changes and final duel", () => {
  for (const size of [4, 8]) {
    const q = match(size),
      cameras = [0.54, 0.95, 2.6].map((aspect) => ({
        aspect,
        d: new Director(),
      }));
    while (!q.done) {
      q.tick();
      for (const { aspect, d } of cameras) {
        const { view, x, y } = d.frame(q, aspect, false, dt, false, 0);
        for (const a of q.alive) {
          if (q.done && !q.draw && !a.result) continue;
          const p = project(a.z, a.y);
          assert.ok(Math.abs(a.x - x) + 2 <= view / 2 + 0.001);
          assert.ok(p - 4.6 >= y - view / (2 * aspect) - 0.001);
          assert.ok(p + 0.7 <= y + view / (2 * aspect) + 0.001);
        }
      }
    }
  }
});
test("Switching from follow to wide interpolates. Reduced motion immediately fits the arena", () => {
  const q = match(),
    camera = new Director();
  const tight = camera.frame(q, 0.6, true, dt, false, 0);
  const wider = camera.frame(q, 0.6, false, dt, false, 0);
  const full = camera.frame(q, 0.6, false, dt, true, 0);
  assert.ok(wider.view > tight.view && wider.view - tight.view < 1);
  assert.ok(full.view > wider.view);
});
test("Authored melee contact frames and continuous recoil", () => {
  const q = match(4),
    [a, b] = q.fighters;
  place(a, q.map.at(-3, 8)[0]);
  place(b, q.map.at(0, 8)[0]);
  for (const v of q.fighters.slice(2)) v.hp = 0;
  b.lockout = 2;
  b.think = 2;
  b.target = a;
  q.tick();
  const [first, length] = clip(a);
  assert.ok(
    a.hitAt - q.elapsed >= first / 60 &&
      a.hitAt - q.elapsed <= (first + length) / 60,
  );
  while (q.elapsed < a.hitAt) q.tick();
  assert.ok(b.hp < rules.hp);
  assert.ok(b.recoil);
  const from = b.x;
  q.tick();
  assert.ok(b.x > from && b.x < b.tile.x);
});

import { Cinema, Highlight } from "./src/royale/cinema.ts";
import { strike } from "./src/royale/fighting.ts";

function pair() {
  const q = match(4),
    [a, b] = q.fighters;
  place(a, q.map.at(-3, 8)[0]);
  place(b, q.map.at(0, 8)[0]);
  a.target = b;
  b.target = a;
  return { q, a, b };
}
test("A front guard counters a strike but not an ultimate. A dodge has a finite window", () => {
  const { q, a, b } = pair();
  b.guard = true;
  b.heading = -Math.PI / 2;
  q.attack(a, b);
  assert.equal(b.hp, rules.hp);
  assert.equal(b.action, "counter");
  assert.equal(b.victim, a);
  assert.ok(b.hitAt > q.elapsed);
  b.guard = true;
  a.storm = 0;
  q.attack(a, b);
  assert.ok(b.hp < rules.hp && b.hp > rules.hp - 20);
  const hp = b.hp;
  b.roll = 0.25;
  q.attack(a, b);
  assert.equal(b.hp, hp);
  b.roll = 0.01;
  q.attack(a, b);
  assert.ok(b.hp < hp);
});
test("Combo advances only on confirmed contact with the same fighter", () => {
  const { q, a, b } = pair();
  q.random = () => 0.9;
  strike(q, a, b);
  assert.equal(a.action, "jab");
  q.attack(a, b);
  q.elapsed += 0.65;
  strike(q, a, b);
  assert.equal(a.action, "rush");
  b.roll = 0.3;
  q.attack(a, b);
  q.elapsed += 0.65;
  strike(q, a, b);
  assert.equal(a.action, "jab");
});
test("Heavy attacks throw across a real drop link and finish on the lower layer", () => {
  const q = match(8),
    [a, b] = q.fighters;
  const ledge = q.map.tiles.find(
    (t) =>
      t.y === 6 &&
      t.links.some(
        (e) =>
          e.kind === "drop" &&
          e.to.y === 0 &&
          q.map.at(2 * t.x - e.to.x, 2 * t.z - e.to.z).some((v) => v.y === 6),
      ),
  );
  const exit = ledge.links.find(
    (e) =>
      e.kind === "drop" &&
      e.to.y === 0 &&
      q.map
        .at(2 * ledge.x - e.to.x, 2 * ledge.z - e.to.z)
        .some((v) => v.y === 6),
  ).to;
  place(b, ledge);
  place(
    a,
    q.map.at(2 * ledge.x - exit.x, 2 * ledge.z - exit.z).find((v) => v.y === 6),
  );
  a.cadence = 2;
  q.attack(a, b);
  assert.equal(b.tile, exit);
  assert.equal(b.ground, false);
  for (let n = 0; n < 45 && b.recoil; n++) q.tick();
  assert.equal(b.y, 0);
  assert.equal(b.ground, true);
});
test("The automatic highlight reproduces its scored event without changing the live match", () => {
  for (const size of [4, 8]) {
    const q = match(size);
    while (!q.done) q.tick();
    const before = q.ranking.map((a) => [a.id, a.kills, a.dealt, a.hp]);
    const h = new Highlight(q);
    while (!h.ready) h.seek();
    let done = false;
    for (let i = 0; i < 360 && !done; i++) done = h.advance(dt);
    assert.ok(done);
    assert.ok(
      h.game.beats.some(
        (e) =>
          e.by === h.beat.by && e.at === h.beat.at && e.label === h.beat.label,
      ),
    );
    assert.deepEqual(
      q.ranking.map((a) => [a.id, a.kills, a.dealt, a.hp]),
      before,
    );
  }
});
test("Presentation clock respects reduced motion, never freezes match state indefinitely", () => {
  const { q, a, b } = pair(),
    c = new Cinema();
  a.energy = 100;
  strike(q, a, b);
  c.observe(q, false, false);
  assert.equal(c.shot.by, a.id);
  q.attack(a, b);
  c.observe(q, false, false);
  assert.equal(c.advance(dt, false), 0);
  assert.equal(c.advance(dt, true), 1);
  for (let i = 0; i < 120; i++) c.advance(dt, false);
  assert.equal(c.advance(dt, false), 1);
  assert.equal(c.shot, undefined);
});
test("Only the final pair get slow motion before a potential finishing hit", () => {
  const { q, a, b } = pair(),
    c = new Cinema();
  a.victim = b;
  a.hitAt = q.elapsed + 0.15;
  b.hp = 5;
  c.observe(q, false, false);
  assert.equal(c.advance(dt, false), 1);
  for (const actor of q.fighters.slice(2)) actor.hp = 0;
  c.observe(q, false, false);
  assert.ok(c.advance(dt, false) < 1);
  assert.equal(c.advance(dt, true), 1);
});
import { idle } from "./src/royale/player.ts";
test("Manual fighter waits for input, follows the stick and stops on release", () => {
  const { q, a } = pair();
  // Isolate walking from opponent knockback.
  for (const foe of q.fighters.slice(1)) foe.lockout = 2;
  q.tick(idle);
  assert.equal(a.x, -3);
  assert.equal(a.hitAt, -1);
  q.tick({ ...idle, x: -1 });
  assert.ok(a.x < -3);
  for (let n = 0; n < 20; n++) q.tick(idle);
  assert.equal(a.x, -4);
  assert.equal(a.vx, 0);
});
test("A normal punch saves full energy until the player requests an ultimate", () => {
  for (const ultimate of [false, true]) {
    const { q, a, b } = pair();
    a.energy = 100;
    q.tick({ ...idle, attack: !ultimate, ultimate });
    assert.equal(a.victim, b);
    assert.equal(a.energy, ultimate ? 0 : 100);
    assert.equal(a.storm, ultimate ? 0 : -1);
    assert.ok(a.hitAt > q.elapsed);
  }
});
test("Guard releases, then jump supports a manual airborne strike", () => {
  const { q, a } = pair();
  q.tick({ ...idle, guard: true });
  assert.ok(a.guard);
  q.tick({ ...idle, jump: true });
  assert.ok(!a.guard && !a.ground);
  q.tick({ ...idle, attack: true });
  assert.equal(a.action, "air");
});
test("Manual input and automatic opponents replay to the identical finish", () => {
  const q = match(8);
  while (!q.done)
    q.tick({
      ...idle,
      x: Math.sin(q.elapsed),
      z: Math.cos(q.elapsed),
      attack: true,
      ultimate: q.elapsed > 10,
    });
  const replay = new Highlight(q).game;
  while (!replay.done) replay.tick();
  assert.deepEqual(replay.beats, q.beats);
  assert.deepEqual(
    replay.ranking.map((a) => [a.id, a.hp]),
    q.ranking.map((a) => [a.id, a.hp]),
  );
});
