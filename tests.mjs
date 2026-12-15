import { Sim } from "./src/sim.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
const advance = (g, n, a = 0) => {
  for (let i = 0; i < n; i++) g.tick(a);
};
test("4 frame windup, freeze, one hit, recovery", () => {
  const g = new Sim();
  g.strike();
  advance(g, 7);
  assert.equal(g.hits, 0);
  advance(g, 1);
  assert.equal(g.hits, 1);
  assert.ok(g.freeze > 0);
  advance(g, 65);
  assert.equal(g.damage, 12);
  assert.equal(g.punch, -1);
});
test("miss", () => {
  let g = new Sim();
  g.dir = -1;
  g.strike();
  advance(g, 40);
  assert.equal(g.hits, 0);
  assert.equal(g.flash, -1);
});
test("jump, upper landing, double jump limit", () => {
  let g = new Sim();
  g.x = -6;
  g.jump();
  advance(g, 100);
  assert.equal(g.y, 3.52);
  g.jump();
  advance(g, 40);
  g.jump();
  advance(g, 10);
  let v = g.vy;
  g.jump();
  advance(g, 1);
  assert.ok(g.vy < v);
  assert.equal(g.jumps, 2);
});
test("coyote time, fall and respawn", () => {
  let g = new Sim();
  g.x = 8.665;
  advance(g, 9, 1);
  assert.ok(!g.ground);
  g.jump();
  advance(g, 1);
  assert.equal(g.jumps, 1);
  advance(g, 240, 1);
  assert.ok(g.falls > 0);
});
test("buffered jump before landing", () => {
  let g = new Sim();
  g.y = 0.3;
  g.ground = false;
  g.vy = -5;
  g.jumps = 2;
  g.coyote = 0;
  g.jump();
  advance(g, 11);
  assert.ok(g.vy > 0);
});
test("heartstorm cooldown, airborne edge and reset", () => {
  let g = new Sim();
  g.special();
  advance(g, 200);
  assert.equal(g.hits, 1);
  g.special();
  assert.equal(g.storm, -1);
  advance(g, 440);
  g.x = 8.6;
  g.dir = -1;
  g.jump();
  advance(g, 15);
  g.special();
  advance(g, 54);
  assert.equal(g.zoom, 1);
  advance(g, 180);
  assert.equal(g.storm, -1);
});
test("knockback scales and drone returns after ring out", () => {
  let g = new Sim();
  g.strike();
  advance(g, 8);
  const speed = g.dx;
  let heavy = new Sim();
  heavy.damage = 150;
  heavy.strike();
  advance(heavy, 8);
  assert.ok(heavy.dx > speed);
  heavy.tx = 12.1;
  advance(heavy, 12);
  assert.equal(heavy.damage, 0);
});
test("airborne punch connects only once", () => {
  let g = new Sim();
  g.jump();
  advance(g, 3);
  g.strike();
  advance(g, 20);
  assert.equal(g.ground, false);
  assert.equal(g.hits, 1);
});
import { Duel, styles } from "./src/duel.ts";
function bout(id = 0) {
  const d = new Duel(id, id === 1 ? 0 : 1, 1, () => 0.94);
  d.decision = 100;
  return d;
}
for (let id = 0; id < 5; id++) {
  test(styles[id].title + " hit, cooldown, no duplicate", () => {
    const d = bout(id);
    d.player.cd = 0;
    d.player.special();
    advance(d, 91);
    assert.equal(d.cpu.percent, styles[id].damage);
    assert.ok(d.ultimate === d.player);
    assert.equal(d.player.hits, 1);
    if (id === 1) assert.ok(d.player.rage > 0);
    if (id === 2) assert.ok(d.player.safe > 0);
    if (id === 3) assert.ok(d.cpu.ice > 0);
    if (id === 4) assert.ok(d.player.x > -1.8);
    advance(d, 120);
    d.player.special();
    assert.equal(d.player.storm, -1);
  });
  test("3-hit chain for " + id, () => {
    const d = bout(id);
    for (let i = 0; i < 130; i++) {
      if (!(i % 17)) d.player.strike();
      d.tick(0);
    }
    assert.equal(d.player.hits, 3);
    assert.ok(d.cpu.percent >= 30);
  });
}
test("held shield blocks then opens counter window", () => {
  const d = bout();
  d.player.defend(0);
  d.cpu.strike();
  advance(d, 15);
  assert.equal(d.player.percent, 0);
  assert.ok(d.player.counter > 0);
  d.player.strike();
  advance(d, 22);
  assert.ok(d.player.revenge);
  assert.ok(d.cpu.percent > 16);
});
test("dodge avoids contact and respects recovery", () => {
  let d = bout();
  d.cpu.strike();
  d.player.defend(1);
  advance(d, 40);
  assert.equal(d.player.percent, 0);
  assert.ok(d.player.x > 1);
  d.player.defend(1);
  assert.equal(d.player.roll, 0);
});
test("ring outs, recovery, loss, win, timeout and tie", () => {
  for (const side of [1, -1]) {
    const d = bout();
    for (let i = 1; i <= 3; i++) {
      let f = side === 1 ? d.cpu : d.player;
      f.y = -4;
      d.tick(0);
      assert.equal(f.lives, 3 - i);
    }
    assert.equal(d.winner, side);
    const timed = bout();
    timed.time = 0.001;
    timed.cpu.percent = 10 + side;
    timed.player.percent = 10;
    timed.tick(0);
    assert.equal(timed.winner, side);
  }
  let d = bout();
  d.time = 0.001;
  d.tick(0);
  assert.equal(d.winner, 0);
});
test("last stock finisher triggers slowdown and victory", () => {
  const d = bout();
  d.cpu.lives = 1;
  d.cpu.x = 7.8;
  d.player.x = 4.1;
  d.player.cd = 0;
  d.player.special();
  advance(d, 86);
  assert.ok(d.slow > 0);
  advance(d, 260);
  assert.equal(d.winner, 1);
});
test("AI can finish games at every difficulty", () => {
  for (let i = 0; i < 3; i++) {
    let d = new Duel(0, 1, i, () => 0.56);
    advance(d, 16000);
    assert.equal(d.winner, -1);
    assert.ok(d.cpu.hits > 0);
  }
});
test("double flick and dash lockout", () => {
  const d = bout(),
    p = d.player;
  d.tick(1);
  advance(d, 3);
  d.tick(1);
  assert.ok(p.dash > 0 && p.vx > 15);
  advance(d, 20);
  d.tick(1);
  d.tick(0);
  d.tick(1);
  assert.equal(p.dash, 0);
});
test("charge after instant jab and interruption", () => {
  const d = bout(),
    p = d.player;
  p.press();
  advance(d, 129);
  assert.equal(p.hits, 1);
  assert.equal(p.windup, 1);
  p.unpress();
  advance(d, 16);
  assert.equal(p.hits, 2);
  assert.ok(d.cpu.percent >= 35);
  const other = bout();
  other.player.press();
  advance(other, 70);
  other.player.cancel();
  other.player.unpress();
  assert.equal(other.player.punch, -1);
});
test("perfect evade requires contact and gives counter and meter", () => {
  for (const near of [false, true]) {
    const d = bout();
    d.player.cd = 7;
    if (!near) d.cpu.x = 9;
    d.cpu.strike();
    d.player.defend(1);
    advance(d, 14);
    assert.equal(d.player.perfect > 0, near);
    assert.equal(d.player.cd < 7, near);
    if (near) {
      advance(d, 28);
      d.player.strike();
      assert.equal(d.player.revenge, true);
    }
  }
});
test("air combo keeps both players up", () => {
  const d = bout();
  for (const p of [d.player, d.cpu]) {
    p.ground = false;
    p.y = 2;
  }
  d.player.strike();
  advance(d, 16);
  d.player.strike();
  advance(d, 34);
  assert.equal(d.player.hits, 2);
  assert.ok(d.cpu.y > 1 && d.player.y > 1);
});
test("meter earned not timed, stays through respawn", () => {
  const d = bout();
  d.player.cd = 7;
  advance(d, 960);
  assert.equal(d.player.cd, 7);
  d.player.strike();
  advance(d, 16);
  const cost = d.player.cd;
  assert.ok(cost < 7 && cost > 0);
  d.ringOut(d.player);
  assert.equal(d.player.cd, cost);
});
import { progress, bracket } from "./src/arcade.ts";
test("five wins per hero, persistent best and unlock", () => {
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) },
  });
  for (let i = 0; i < 5; i++) {
    assert.ok(!bracket(i).includes(i));
    assert.equal(new Set(bracket(i)).size, 4);
    for (let j = 0; j < 5; j++) {
      const save = progress(i);
      assert.equal(save.round, j);
      assert.equal(save.unlocked, false);
      save.win(3);
    }
    assert.equal(progress(i).unlocked, true);
    progress(i).win(1);
    assert.equal(progress(i).best[0], 3);
  }
  delete globalThis.localStorage;
});
test("up launcher, air spike and platform drop", () => {
  const d = bout(),
    a = d.player,
    b = d.cpu;
  a.vertical = 1;
  a.strike();
  advance(d, 12);
  assert.ok(a.vy > 6 && b.vy > 9);
  advance(d, 24);
  a.vertical = -1;
  a.strike();
  advance(d, 12);
  assert.ok(b.vy < -12);
  const p = bout().player;
  p.x = -6;
  p.y = 3.52;
  p.vertical = -1;
  p.advance(0, 1 / 120);
  assert.ok(!p.ground && p.y < 3.5);
});
import { bank } from "./src/baked.ts";
import { tip } from "./src/motion.ts";
test("Blender timelines and mirrored collision samples", () => {
  for (const id of [0, 1, 2, 3, 4]) {
    const a = bout(id).player;
    assert.equal(Object.keys(bank[id]).length, 120);
    for (const [action, [frame, len, rows]] of Object.entries(bank[id])) {
      assert.ok(
        rows.every((row) => row.length === 93 && row.every(Number.isFinite)),
      );
      if (!frame) continue;
      a.action = action;
      a.x = 0;
      a.punch = (frame - 1) / 60;
      assert.equal(tip(a), null);
      a.punch = frame / 60;
      a.dir = 1;
      const point = tip(a);
      assert.ok(
        point[0] > 2 &&
          point[0] <
            (["surge", "vault", "quake", "reversal"].includes(action)
              ? 3.75
              : 3.4),
      );
      a.dir = -1;
      assert.deepEqual(tip(a), [-point[0], point[1]]);
      a.punch = (frame + len + 1) / 60;
      assert.equal(tip(a), null);
    }
  }
});
test("equal active strikes clash on either side and heavy wins a trade", () => {
  for (const id of [0, 1]) {
    const d = bout(id);
    for (const a of [d.player, d.cpu]) {
      a.strike();
      a.punch = 5 / 60;
    }
    d.resolve();
    assert.equal(d.event, "CLASH!");
    assert.equal(d.player.percent + d.cpu.percent, 0);
    const r = bout(id);
    for (const a of [r.player, r.cpu]) {
      a.strike();
      a.punch = 5 / 60;
    }
    r.cpu.combo = 3;
    r.resolve();
    assert.ok(r.player.percent >= 16);
    assert.equal(r.cpu.percent, 0);
  }
});
test("both final stocks crossing the boundary draw", () => {
  const d = bout();
  for (const a of [d.player, d.cpu]) {
    a.lives = 1;
    a.y = -4;
  }
  d.tick(0);
  assert.equal(d.winner, 0);
});
test("short tap, full jump, air dodge, recovery once and directional influence", () => {
  const a = bout().player,
    b = bout().player;
  a.jumpDown();
  a.jumpUp();
  b.jumpDown();
  a.advance(0, 1 / 120);
  b.advance(0, 1 / 120);
  assert.ok(a.vy < b.vy);
  a.vertical = 1;
  a.defend(-1);
  a.advance(0, 1 / 120);
  assert.ok(a.vy > 0 && a.vx < 0 && a.dodged);
  b.jumps = 2;
  b.jump();
  assert.ok(b.recovered && b.recovery);
  b.recovery = 0;
  b.jump();
  assert.equal(b.recovery, 0);
  const x = bout().player;
  x.lock = 0.3;
  x.ground = false;
  x.y = 2;
  x.vx = 17;
  x.advance(-1, 1 / 120);
  assert.ok(x.vx < 17);
});
test("edge catch, climb, wall jump and tech", () => {
  for (const edge of [-9.75, 8.67]) {
    const f = bout().player;
    f.ground = false;
    f.x = edge + Math.sign(edge) * 0.43;
    f.y = -0.16;
    f.vy = -3;
    f.advance(0, 1 / 120);
    assert.ok(f.hang);
    f.jump();
    assert.ok(!f.hang && f.vy > 0 && !f.outside);
    f.x = edge + Math.sign(edge) * 0.41;
    f.y = -0.32;
    f.jump();
    assert.ok(f.wallUsed && f.kickoff);
  }
  const p = bout().player;
  p.ground = false;
  p.lock = 0.22;
  p.y = 0.045;
  p.vy = -10;
  p.launched = true;
  p.defend(0);
  p.advance(1, 1 / 120);
  assert.ok(p.tech > 0 && !p.lock && p.vx > 0);
});
test("VOLT stores electricity, FURY enrages, finisher consumes both", () => {
  const d = bout(),
    v = d.player,
    f = d.cpu;
  for (let i = 0; i < 3; i++) {
    v.strike();
    v.punch = 4 / 60;
    d.resolve();
    v.cancel();
  }
  assert.equal(v.element, 3);
  assert.ok(f.element > 0);
  v.strike();
  v.combo = 3;
  v.punch = 4 / 60;
  d.resolve();
  assert.equal(v.element, 0);
  assert.ok(v.impact > 1.5);
  f.lock = 0;
  f.element = 1;
  v.safe = 0;
  f.strike();
  f.combo = 3;
  f.punch = bank[f.hero][f.action][0] / 60;
  d.resolve();
  assert.equal(f.element, 0);
});
test("Perfect guard and roll prevent cinematics", () => {
  for (const move of [0, 1]) {
    const d = bout();
    d.player.cd = 0;
    d.player.special();
    if (move) d.cpu.roll = 0.29;
    else d.cpu.defend(0);
    d.contact(d.player, [1, 1]);
    assert.equal(d.ultimate, undefined);
    assert.equal(d.cpu.percent, 0);
  }
});
test("VOLT passes the opponent once for one charge", () => {
  const { player: a, cpu: b } = bout();
  a.element = 1;
  a.flick(1);
  a.flick(0);
  a.flick(1);
  assert.ok(a.blink > 0 && a.x > b.x);
  assert.equal(a.element, 0);
});
test("AERO uses stamina only while gliding", () => {
  const d = bout(2),
    a = d.player;
  a.y = 3;
  a.ground = false;
  a.vy = -7;
  a.jumpHeld = true;
  advance(d, 4);
  assert.ok(a.gliding && a.vy > -3 && a.gauge < 1);
  a.jumpUp();
  advance(d, 2);
  assert(!a.gliding);
});
test("ION wall intercepts one incoming super and goes on cooldown", () => {
  const d = bout(3),
    a = d.player;
  a.vertical = -1;
  a.defend(0);
  assert(a.ward);
  d.cpu.cd = 0;
  d.cpu.special();
  advance(d, 95);
  assert.equal(a.percent, 0);
  assert.equal(a.ward, 0);
  assert.equal(d.ultimate, undefined);
  assert(a.gauge < 1);
});
test("BLAZE sweep leaves a short lived damaging pool", () => {
  const d = bout(4),
    a = d.player;
  a.vertical = -1;
  a.strike();
  advance(d, 45);
  assert(a.lava > 0);
  d.cpu.x = a.lavaX;
  d.cpu.y = a.lavaY;
  d.cpu.ground = true;
  d.cpu.safe = 0;
  a.burnCD = 0;
  const before = d.cpu.percent;
  advance(d, 1);
  assert.equal(d.cpu.percent, before + 4);
  advance(d, 355);
  assert(!a.lava);
});
for (let id = 0; id < 5; id++) {
  test("Earn Ultimate and spend once / " + id, () => {
    const d = bout(id),
      a = d.player;
    a.special();
    assert.equal(a.storm, -1);
    assert.equal(a.cd, a.style.cd);
    a.earn(51);
    a.special();
    assert.equal(a.storm, -1);
    a.earn(49.1);
    a.special();
    assert.equal(a.storm, 0);
    assert.equal(a.cd, a.style.cd);
  });
  for (const [x, y, label] of [
    [1, 0, "surge"],
    [-1, 0, "reversal"],
    [0, 1, "vault"],
    [0, -1, "quake"],
  ]) {
    test("Blender contact / " + label + " / " + id, () => {
      const d = bout(id),
        a = d.player;
      a.direction(x, y);
      assert.equal(a.action, label);
      advance(d, 55, x);
      assert.equal(a.hits, 1);
      assert.ok(a.cd < a.style.cd);
      assert.ok(!d.ultimate);
    });
  }
}
for (const [x, y] of [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
])
  test("Throw " + x + " " + y, () => {
    const d = bout(),
      a = d.player,
      b = d.cpu;
    b.x = 1.4;
    b.defend(0);
    a.defend(0);
    a.press();
    a.vertical = y;
    advance(d, 30, x);
    assert.ok(a.grapple && b.y > 0.5 && !b.guard);
    advance(d, 27, x);
    assert.equal(a.hits, 1);
    if (x) assert.equal(Math.sign(b.vx), x);
    else assert.equal(Math.sign(b.vy), y);
    advance(d, 50, x);
    assert.equal(a.hits, 1);
  });
test("Missed grab can be punished", () => {
  const d = bout();
  d.cpu.x = 5;
  d.player.grab();
  assert(!d.player.free && !d.player.grapple);
  advance(d, 60);
  assert.equal(d.player.hits, 0);
});
test("Heavier fighter travels less after the same finisher", () => {
  const launch = (id) => {
    const d = new Duel(0, id, 1);
    d.player.combo = 3;
    d.contact(d.player, [1, 1]);
    return d.cpu.vx;
  };
  assert.ok(launch(1) < launch(2));
});
test("Ground impact bounces and wall impact reverses motion", () => {
  const d = bout(),
    a = d.player;
  a.y = 0.1;
  a.ground = false;
  a.vy = -20;
  a.launched = true;
  a.lock = 0.3;
  advance(d, 1);
  assert.ok(a.vy > 0 && a.performance === "floorHit");
  a.y = -1;
  a.x = 8.78;
  a.vx = -12;
  a.launched = true;
  advance(d, 1);
  assert.ok(a.vx > 0 && a.performance === "wallHit");
});
test("ledge attack and invulnerable inward roll", () => {
  for (const edge of [-9.75, 8.67])
    for (const roll of [false, true]) {
      const a = bout().player;
      a.x = edge + Math.sign(edge) * 0.45;
      a.y = -0.17;
      a.vy = -2;
      a.ground = false;
      a.advance(0, 1 / 120);
      assert(a.hang);
      if (roll) a.defend(0);
      else a.press();
      assert(!a.hang && !a.outside);
      if (roll) assert(a.roll > 0 && a.safe);
      else assert.equal(a.action, "ledgeHit");
    }
});
test("jump cancels a landed opening strike, never a stun", () => {
  const a = bout().player;
  a.lock = 0.082;
  a.jump();
  assert.equal(a.buffer, 0);
  for (let i = 0; i < 11; i++) a.advance(0, 1 / 120);
  assert(a.vy > 0);
  const d = bout();
  d.player.strike();
  advance(d, 26);
  assert(d.player.connected);
  d.player.jump();
  assert.equal(d.player.punch, -1);
  assert(d.player.chain);
});
test("FURY carries the rival and gets extra throw damage", () => {
  const d = bout(1),
    a = d.player;
  a.grab();
  advance(d, 70, 1);
  assert(a.grapple > 0 && a.x > -0.9);
  advance(d, 30, 1);
  assert.equal(d.cpu.percent, 14);
});
test("ION creates a temporary platform both players can land on and drop through", () => {
  const d = bout(3),
    a = d.player,
    b = d.cpu;
  b.x = 8;
  a.direction(0, 1);
  advance(d, 30);
  assert(a.shelf > 1);
  b.x = a.shelfX;
  b.y = a.shelfY + 0.07;
  b.ground = false;
  b.vy = -5;
  b.advance(0, 0.02);
  assert(b.ground && b.y === a.shelfY);
  b.vertical = -1;
  b.advance(0, 0.02);
  assert(!b.ground && b.y < a.shelfY);
  advance(d, 340);
  assert.equal(a.shelf, 0);
});
for (const [id, x, y, gap] of [
  [0, 0, -1, 7],
  [1, 0, -1, 7],
  [2, 1, 0, 8],
  [3, 1, 0, 9],
  [4, 1, 0, 9],
]) {
  test("ranged technique hits once and respects guard / " + id, () => {
    for (const block of [false, true]) {
      const d = bout(id),
        a = d.player,
        b = d.cpu;
      b.x = a.x + gap;
      if (block) {
        b.defend(0);
        d.guardDelay = 2;
      }
      a.direction(x, y);
      advance(d, 112);
      assert.equal(a.hits, block ? 0 : 1);
      assert.equal(b.percent > 0, !block);
    }
  });
}
test("repeated hits lose damage, other attacks restore it", () => {
  const d = bout(),
    a = d.player,
    b = d.cpu;
  a.combo = 1;
  a.action = "jab";
  function hit() {
    let p = b.percent;
    d.contact(a, [1, 1]);
    return b.percent - p;
  }
  const base = hit();
  hit();
  assert(hit() < base);
  a.action = "cross";
  for (let i = 0; i < 5; i++) hit();
  a.action = "jab";
  assert.equal(hit(), base);
});
test("attack height selects recoil and heavy impacts have longer hit stop", () => {
  const d = bout(),
    a = d.player,
    b = d.cpu;
  a.combo = 1;
  d.contact(a, [1, 0.6]);
  const freeze = d.freeze;
  assert.equal(b.performance, "ankle");
  a.combo = 3;
  d.contact(a, [1, 2]);
  assert.equal(b.performance, "reelHeavy");
  assert(d.freeze > freeze);
});
test("ECHO only lasts for the cast, AERO can glide after an updraft", () => {
  const v = bout();
  v.player.direction(-1, 0);
  advance(v, 25);
  assert.equal(v.player.field.slot, 3);
  advance(v, 110);
  assert(!v.player.field);
  const d = bout(2);
  d.cpu.x = 8;
  d.player.direction(0, 1);
  advance(d, 73);
  assert(d.player.gliding);
});
import { Stage, models as arenas } from "./src/stage.ts";
import { layouts } from "./src/platformData.ts";
import { readFileSync } from "node:fs";
for (const [i, name] of arenas.entries()) {
  test(name + " exported deck & lifts match collision coordinates", () => {
    const glb = readFileSync("public/" + name + ".glb");
    const data = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
    for (const [j, [x, y]] of [[-0.54, 0], ...layouts[i]].entries()) {
      const node = data.nodes.find(
        (n) => n.name === (j ? "Lift" + (j - 1) : "Deck"),
      );
      assert(
        Math.hypot(node.translation[0] - x, node.translation[1] - y) < 0.001,
      );
    }
  });
  test(name + " competitive layout stays stationary", () => {
    const d = bout(),
      s = (d.stage = new Stage(i, false)),
      initial = JSON.stringify(s.surfaces);
    advance(d, 1660);
    assert.equal(JSON.stringify(s.surfaces), initial);
    assert.equal(d.player.percent, 0);
    assert.equal(d.player.slip, 0);
  });
}
test("riders follow lifts, but broken platforms drop riders and return", () => {
  for (const i of [0, 1, 4]) {
    const d = bout(),
      s = (d.stage = new Stage(i, true)),
      p = d.player,
      k = s.lifts[0];
    p.x = k.x;
    p.y = k.y;
    advance(d, 90);
    assert(Math.abs(p.x - k.x) < 0.01 && p.y === k.y);
  }
  for (const i of [1, 3]) {
    const d = bout(),
      s = (d.stage = new Stage(i, true)),
      p = d.player,
      k = s.lifts[1];
    p.x = k.x;
    p.y = k.y;
    advance(d, 210);
    assert(k.hidden && p.y < k.y);
    advance(d, 430);
    assert(!k.hidden);
  }
});
test("warning precedes lightning and magma; only one hit per pulse", () => {
  for (const i of [2, 4]) {
    const d = bout(),
      s = (d.stage = new Stage(i, true)),
      p = d.player;
    p.x = -4.7;
    s.time = i === 2 ? 7 : 5;
    advance(d, 12);
    assert(s.warning > 0 && s.danger(p.x, 0) && !p.percent);
    advance(d, 130);
    assert.equal(p.percent, i === 2 ? 7 : 9);
  }
});
test("CPU signatures choose distance, direction and opponent velocity", () => {
  for (const [h, dist, v, expected] of [
    [0, 5, 0, "surge"],
    [1, 5, 0, "quake"],
    [2, 2.5, 0, "vault"],
    [3, 4, 5, "quake"],
    [4, 7, 0, "surge"],
  ]) {
    const d = new Duel(h === 0 ? 1 : 0, h, 2, () => 0.48);
    d.cpu.x = 3;
    d.player.x = 3 - dist;
    d.player.vx = v;
    if (h === 2) d.player.y = 2;
    d.decision = 0;
    d.think(0.01);
    assert.equal(d.cpu.action, expected);
  }
});
test("CPU learns a repeating move, then forgets the last six observations", () => {
  const d = bout();
  for (const a of ["jab", "cross", "jab", "jab", "jab", "jab", "jab"]) {
    d.player.action = a;
    d.player.hitsStarted++;
    d.think(0.01);
  }
  assert(d.pattern >= 3);
  for (const a of ["air", "cross", "upper", "dive", "heel", "drive"]) {
    d.player.action = a;
    d.player.hitsStarted++;
    d.think(0.01);
  }
  assert.equal(d.pattern, 0);
  assert.equal(d.history.length, 6);
});
test("directional branch buffers on contact, never on whiff", () => {
  for (let id = 0; id < 5; id++) {
    const d = bout(id),
      f = d.player;
    f.strike();
    f.branch(0, 1);
    assert.equal(f.queuedPower, 0);
    for (let k = 0; k < 22 && !f.hits; k++) d.tick(0);
    assert(f.hits);
    f.branch(0, 1);
    advance(d, 23);
    assert.equal(f.action, "vault");
    assert(f.skillLock > 0);
    assert(f.vy > 0);
  }
});
test("ice does not spend launch time before thaw", () => {
  const d = bout(3),
    a = d.player,
    b = d.cpu;
  a.combo = 3;
  d.contact(a, [1, 1.8]);
  const lock = b.lock;
  assert(b.ice > 0);
  advance(d, 25);
  assert.equal(b.x, 2.01);
  assert.equal(b.lock, lock);
  advance(d, 34);
  assert(b.x > 2.01 && b.lock > 0);
});
test("each rescue has a different flight path and cannot be chained", () => {
  const paths = new Set();
  for (let h = 0; h < 5; h++) {
    const f = bout(h).player;
    f.ground = false;
    f.y = -1;
    f.x = -10.2;
    f.recover();
    assert(f.vx > 0 && f.vy > 0);
    paths.add([f.vx, f.vy].join("/"));
    f.recovery = 0;
    f.recover();
    assert.equal(f.recovery, 0);
  }
  assert.equal(paths.size, 5);
});
test("sweet spot depends on time and distance", () => {
  const d = bout(),
    p = d.player,
    b = d.cpu;
  p.action = "finish";
  p.combo = 3;
  p.punch = bank[0].finish[0] / 60;
  b.x = p.x + 3.55;
  d.contact(p, tip(p));
  assert(p.sweet);
  assert(p.impact > 1.7);
  const m = bout(),
    f = m.player;
  f.action = "finish";
  f.combo = 3;
  f.punch = (bank[0].finish[0] + 3) / 60;
  m.cpu.x = f.x + 3.55;
  m.contact(f, tip(f));
  assert(!f.sweet);
  assert(m.cpu.percent < b.percent);
});
test("direction changed during impact pause modifies trajectory", () => {
  const d = bout();
  d.cpu.combo = 3;
  d.contact(d.cpu, [-0.2, 1.7]);
  const y = d.player.vy;
  d.player.vertical = 1;
  while (d.freeze > 0) d.tick(0);
  assert(d.player.vy > y);
});
test("second-hit escape costs stamina and is not a finisher cancel", () => {
  const d = bout(),
    a = d.player,
    b = d.cpu;
  a.ground = false;
  a.lock = 0.07;
  a.hurt = 0.1;
  b.combo = 2;
  a.defend(-1);
  assert(a.escaped && a.stamina < 0.5 && a.safe > 0 && a.vx < 0);
  const f = bout().player;
  f.ground = false;
  f.lock = 0.07;
  f.hurt = 0.1;
  f.launched = true;
  f.rival.combo = 3;
  f.defend(-1);
  assert(!f.escaped);
});
test("close contact separates softly and proportionally to mass", () => {
  const d = bout();
  d.player.x = -0.7;
  d.cpu.x = 0.7;
  d.tick(0);
  assert(d.cpu.x - d.player.x < 1.6);
  assert(Math.abs(d.player.x) > d.cpu.x);
});
test("VOLT can relay only with another cell and renewed direction", () => {
  const { player: f, cpu: v } = bout();
  f.element = 2;
  for (const dir of [1, 0, 1]) f.flick(dir);
  assert(f.relay && f.x > v.x);
  f.flick(-1);
  assert.equal(f.element, 1);
  f.flick(0);
  f.flick(-1);
  assert(f.x < v.x);
  assert.equal(f.element, 0);
});
test("FURY spends armor on a light interruption", () => {
  const d = bout(1),
    f = d.player;
  f.element = 0.82;
  f.direction(1, 0);
  d.cpu.strike();
  advance(d, 12);
  assert.equal(f.percent, 4);
  assert.equal(f.armor, 0);
  assert.equal(f.action, "surge");
});
test("AERO gets one funded third jump and resets on landing", () => {
  const d = bout(2),
    f = d.player;
  f.y = 2;
  f.ground = false;
  f.jumps = 2;
  f.element = 0.18;
  f.jump();
  assert(f.third && f.orbit && f.vy > 10);
  assert.equal(f.element, 0.5);
  f.y = 0.01;
  f.vy = -1;
  advance(d, 8);
  assert(!f.third && f.ground);
});
test("ION converts its wall to a faster lance", () => {
  const d = bout(3),
    f = d.player;
  d.cpu.x = 8;
  f.x = -3;
  f.vertical = -1;
  f.defend(0);
  f.vertical = 0;
  f.direction(1, 0);
  advance(d, 19);
  assert(f.shard && f.field?.ricochet);
  assert.equal(f.ward, 0);
  assert.equal(f.field.vx, 24);
});
test("ION shatters an iced opponent on follow-up", () => {
  const d = bout(3);
  d.cpu.ice = 0.5;
  d.player.strike();
  advance(d, 19);
  assert(d.cpu.breakIce > 0);
  assert.equal(d.cpu.ice, 0);
});
test("BLAZE holds ignition and shoots once on release", () => {
  const d = bout(4),
    f = d.player;
  f.x = -3;
  d.cpu.x = 8;
  f.chargeHeld = true;
  f.direction(1, 0);
  advance(d, 50);
  assert(f.plasma > 0.5 && !f.field);
  f.chargeHeld = false;
  advance(d, 9);
  assert(f.field?.charge > 0.5 && f.field.vx > 17);
});
test("BLAZE mine respects invulnerability then triggers once", () => {
  const d = bout(4),
    f = d.player;
  d.cpu.x = 8;
  f.direction(0, -1);
  advance(d, 72);
  assert(f.mine > 0);
  d.cpu.x = f.mineX;
  d.cpu.y = f.mineY;
  d.cpu.safe = 0.1;
  advance(d, 2);
  assert(f.mine > 0);
  advance(d, 16);
  assert(f.burstTime);
  assert.equal(f.mine, 0);
});
test("Blender additive facial curves include eleven distinct clips per hero", async () => {
  const { expressions, channels } = await import("./src/expressions.ts");
  assert.equal(expressions.length, 5);
  for (const set of expressions) {
    assert.equal(set.length, 11);
    assert.equal(new Set(set.map((x) => JSON.stringify(x))).size, 11);
    for (const frames of set) {
      assert(frames.length >= 10);
      assert(
        frames.every(
          (row) =>
            row.length === channels.length * 5 && row.every(Number.isFinite),
        ),
      );
      assert.notDeepEqual(frames[0], frames[4]);
    }
  }
});
test("FURY rage wave starts at the authored glove and reaches the rival", async () => {
  const { tip, clip } = await import("./src/motion.ts");
  const d = bout(1),
    f = d.player;
  f.element = 1;
  f.action = "counter";
  f.combo = 3;
  f.punch = clip(f)[0] / 60;
  d.cpu.x = f.x + 5.2;
  const origin = tip(f),
    target = d.target(f);
  assert(target && origin);
  d.contact(f, target);
  assert.deepEqual([f.ix, f.iy], origin);
  assert(Math.abs(f.ix + f.waveX - target[0]) < 1e-6);
});
import { closes, middle } from "./src/links.ts";
for (let id = 0; id < 5; id++)
  for (let index = 0; index < 4; index++) {
    test(
      "School " +
        id +
        " " +
        closes[index] +
        " from confirmed input during hit stop",
      () => {
        const d = bout(id),
          f = d.player;
        f.strike();
        for (let count = 1; count <= 3; count++) {
          for (let n = 0; n < 80 && f.hits < count; n++) d.tick(0);
          assert.equal(f.hits, count);
          assert.equal(f.confirmed, count);
          assert(d.freeze > 0);
          if (count === 2) assert.equal(f.action, middle[index]);
          if (count === 3) break;
          f.vertical = count === 1 ? [0, 1, -1, 0][index] : 0;
          f.stick = count === 1 && index === 3 ? 1 : 0;
          f.strike();
          f.vertical = f.stick = 0;
        }
        assert(f.precision);
        assert.equal(f.completed, index);
        assert.equal(f.completions, 1);
        assert.equal(f.action, closes[index]);
      },
    );
  }
test("a disappearing bridge clears support during Ultimate hover", () => {
  const d = bout(3),
    f = d.player;
  d.stage = new Stage(3, true);
  const lift = d.stage.lifts[1];
  lift.stress = 0.999;
  f.x = lift.x;
  f.y = lift.y;
  f.cd = 0;
  f.special();
  d.tick(0);
  assert(lift.hidden);
  assert(!f.ground);
  assert.equal(f.coyote, 0);
  assert(f.storm >= 0);
});
test("ledge drop accepts a delayed touch attack without free regrab", () => {
  const d = bout(),
    f = d.player;
  f.hang = 1;
  f.x = 9;
  f.ground = false;
  f.vertical = -1;
  f.y = -0.61;
  advance(d, 5);
  f.press();
  assert.equal(f.action, "backAir");
  assert(f.vy > 0 && f.gripLock > 0 && !f.hang);
});
test("a blocked opener and a whiff cannot grant a route", () => {
  for (const guard of [false, true]) {
    const d = bout(1),
      f = d.player;
    d.guardDelay = 2;
    if (guard) d.cpu.defend(0);
    else d.cpu.x = 7;
    f.strike();
    advance(d, 20);
    f.strike();
    advance(d, 45);
    assert.equal(f.confirmed, 0);
    assert.equal(f.completions, 0);
  }
});
test("five-frame delay after contact loses precision, not the route", () => {
  const d = bout(),
    f = d.player;
  f.strike();
  for (let n = 0; n < 150 && f.hits < 3; n++) {
    d.tick(0);
    if (f.flash > 0.078 && f.flash < 0.087) f.strike();
  }
  assert.equal(f.completions, 1);
  assert(!f.precision);
});
for (let id = 0; id < 5; id++) {
  test("perfect block to riposte " + id, () => {
    const d = bout(id),
      a = d.player;
    d.cpu.strike();
    advance(d, 5);
    a.defend(0);
    advance(d, 9);
    assert.ok(a.riposte > 0);
    a.press();
    assert.equal(a.action, "riposte");
    assert.equal(a.riposte, 0);
    advance(d, 36);
    assert.ok(d.cpu.percent > 0);
  });
  test("light confirm retreats only on hit " + id, () => {
    const d = bout(id),
      a = d.player;
    a.strike();
    a.punch = a.cancelFrame + 0.001;
    a.defend(-a.dir);
    assert.ok(a.punch >= 0);
    a.connected = true;
    a.flash = 0;
    a.defend(-a.dir);
    assert.ok(
      a.vx * a.dir < 0 && a.punch < 0 && a.stamina < 0.67 && a.lock > 0,
    );
  });
  test("aerial follow consumes jump and guard " + id, () => {
    const d = bout(id),
      a = d.player;
    a.jump();
    advance(d, 12);
    assert.equal(a.ground, false);
    a.strike();
    a.punch = a.cancelFrame + 0.001;
    a.connected = true;
    a.flash = 0;
    a.jump();
    assert.ok(a.chaseSpent && a.jumps === 2 && a.stamina < 0.8 && a.vy > 0);
    const stamina = a.stamina;
    a.jump();
    assert.equal(a.stamina, stamina);
  });
}
test("late shield counter uses standard attack", () => {
  const d = bout();
  d.player.defend(0);
  advance(d, 22);
  d.cpu.strike();
  advance(d, 14);
  assert.equal(d.player.riposte, 0);
  d.player.strike();
  assert.equal(d.player.action, "counter");
});
test("ledge vault is spent until landing", () => {
  const a = bout().player;
  a.x = -9.75;
  a.vertical = 1;
  a.climb(true);
  assert.ok(a.vaultUsed && a.vx > 9);
  a.x = -9.75;
  a.climb(true);
  assert.ok(a.safe < 0.1 && a.vx === 4);
});

for (const id of [0, 1]) {
  test("Confirmed return finisher trades knockback for position " + id, () => {
    const finish = (axis, stamina) => {
      const d = bout(id),
        f = d.player;
      f.strike();
      for (let beat = 1; beat <= 3; beat++) {
        for (let n = 0; n < 90 && f.hits < beat; n++) d.tick(0);
        assert.equal(f.hits, beat);
        if (beat === 3) break;
        if (beat === 2) {
          f.stick = axis * f.dir;
          f.stamina = stamina;
        }
        f.strike();
        f.stick = 0;
      }
      return d;
    };
    const drive = finish(-1, 1),
      normal = finish(0, 1),
      tired = finish(-1, 0);
    assert(drive.player.returnHit);
    assert(Math.abs(drive.cpu.vx) < Math.abs(normal.cpu.vx));
    assert.equal(tired.cpu.vx, normal.cpu.vx);
    assert(drive.player.stamina < normal.player.stamina);
    assert(id === 0 ? drive.player.pursuit >= 0.5 : drive.cpu.vy >= 10);
  });
}
