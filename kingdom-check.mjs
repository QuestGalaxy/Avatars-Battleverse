import { Chapter, fresh, blank, last, roads } from "./src/kingdom/journey.ts";
import assert from "node:assert/strict";
function drive(fight) {
  let j = new Chapter(fresh()),
    cur = 0,
    ts = 0,
    fails = 0,
    hits = 0,
    lastJump = -200,
    chron = 0;
  for (let frame = 0; frame < 150000 && !j.done; frame++) {
    const g = j.g,
      p = blank();
    if (j.part !== cur) {
      console.log(
        cur,
        roads[cur][0],
        (frame - ts) / 100,
        "s",
        fails,
        "falls",
        hits,
        "hits",
      );
      ts = frame;
      cur = j.part;
      fails = hits = 0;
    }
    if (frame - ts > 13500)
      throw new Error(
        JSON.stringify([
          cur,
          g.x,
          g.y,
          g.vx,
          j.phase,
          j.hp,
          j.checkpoint,
          j.bossHP,
        ]),
      );
    if (!j.film) {
      p.x = 1;
      const enemy = j.foes.find(
        (e) =>
          e.hp > 0 &&
          Math.abs(e.x - g.x) < 4 &&
          Math.abs(e.y - g.y) < 2.8 &&
          Math.abs(e.z - j.z) < 2.5,
      );
      if ((fight || j.showdown) && enemy && !j.chase && g.ground) {
        p.hit = true;
        p.x = 0;
      }
      const b = j.map.find((b) => b.type !== "loft" && b.x > g.x + 4.9);
      if (b && !j.boss) {
        if (
          (g.ground && b.x - g.x > 14.85 && b.x - g.x < 16.95) ||
          (g.ground && b.x - g.x < 8.8 && b.y > g.y + 0.15) ||
          (!g.ground && g.jumps === 1 && g.vy < -3 && frame - lastJump > 25)
        ) {
          p.jump = true;
          lastJump = frame;
        }
      }
      if (j.boss) {
        p.x = g.x < 31 ? 1 : 0;
        if (j.phase === 1 && g.ground && g.y < 4 && g.x > 17) p.jump = true;
        if (g.x >= 30) {
          p.hit = true;
          if (j.clock < 0.41 && j.clock > 0.25 && g.ground) p.jump = true;
        }
      }
    }
    const r = j.respawn,
      before = j.hits;
    j.step(0.01, p);
    if (!r && j.respawn) fails++;
    hits += Math.max(0, j.hits - before);
    chron = frame;
  }
  console.log(
    "Complete",
    j.done,
    chron / 100,
    "seconds",
    j.save.beacons.length,
    "echoes",
  );
  assert(j.done);
}
drive(true);
drive(false);
// Above and below the active frames a strike must do no damage.
const j = new Chapter(fresh());
j.skip();
const enemy = j.foes[0];
j.g.x = enemy.x - 3;
j.strike("jab");
j.connect();
assert.equal(enemy.hp, enemy.max);
j.g.punch = 4 / 60;
j.connect();
assert.ok(enemy.hp < enemy.max);
const hp = enemy.hp;
j.connect();
assert.equal(enemy.hp, hp);
assert(j.freeze > 0);
j.freeze = 0;
j.g.guard = true;
j.hurt(15, -1);
assert.equal(j.hp, 100);
assert.ok(j.energy > 40);
const falling = new Chapter(fresh());
falling.skip();
falling.g.y = -20;
for (let i = 0; i < 100; i++) falling.step(0.01, blank());
assert.ok(falling.g.y >= 0);
const boss = new Chapter({ ...fresh(), part: last });
boss.skip();
boss.bossHit(101);
assert.equal(boss.phase, 1);
boss.skip();
assert.equal(boss.map.filter((row) => row.type === "arm").length, 2);
boss.bossHit(101);
boss.skip();
boss.bossHit(101);
assert(boss.finishing && !boss.done);
boss.step(0.01, { ...blank(), hit: true });
assert.equal(boss.film, "heart");
for (let f = 0; f < 910; f++) boss.step(0.01, blank());
assert.equal(boss.save.wins, 1);
assert(boss.done);
console.log(
  "Contact timing, invulnerability, ledge recovery, three phase transitions and finish passed.",
);
for (const [part, checkpoint] of [
  [0, 50],
  [4, 144],
  [8, 50],
]) {
  const save = { ...fresh(), part };
  const trip = new Chapter(save);
  trip.skip();
  trip.g.x = checkpoint;
  trip.step(0.01, blank());
  assert.equal(save.checkpoint, checkpoint);
  const restored = new Chapter(structuredClone(save));
  assert.equal(restored.film, "");
  assert.equal(restored.g.x, checkpoint);
  trip.g.x = trip.end;
  trip.step(0.01, blank());
  assert.equal(save.part, part + 1);
  assert.equal(save.checkpoint, undefined);
}
const invalid = new Chapter({ ...fresh(), checkpoint: 60 });
assert.equal(invalid.film, "wake");
const bridge = new Chapter({ ...fresh(), checkpoint: 50 });
const right = { ...blank(), x: 1 };
const cues = new Set();
for (let tick = 0; tick < 360; tick++) {
  const cue = bridge.jumpCue;
  const jump =
    cue.startsWith("Jump ") &&
    !cues.has(cue) &&
    ["Jump now", "Jump again"].includes(cue);
  if (jump) cues.add(cue);
  bridge.step(0.01, { ...right, jump });
}
assert.equal(cues.size, 2);
assert(bridge.g.x > 73 && bridge.g.ground);
console.log(
  "Ground and flight resume, invalid checkpoints, checkpoint clearing and guided jump passed.",
);

const opening = [0, 1, 2, 3].map((part) => new Chapter({ ...fresh(), part }));
assert.deepEqual(
  opening.map((j) => j.g.hero),
  [0, 0, 1, 0],
);
assert.deepEqual(
  [...new Set(opening.flatMap((j) => j.foes.map((e) => e.kind)))].sort(),
  [
    "Guard",
    "Hound",
    "Kite",
    "Lynx",
    "Oracle",
    "Phantom",
    "Regent",
    "Scarab",
    "Wisp",
  ],
);
const bell = opening[1];
bell.skip();
for (let i = 0; i < 560; i++) bell.step(0.01, { ...blank(), x: 1 });
assert(bell.g.x > 40 && bell.g.y >= 4.7 && bell.bell === 3);
for (const part of [0, 2]) {
  const fight = new Chapter({ ...fresh(), part });
  fight.skip();
  const enemy = fight.foes[0];
  Object.assign(enemy, { x: 3, kind: "Hound", hp: 100 });
  for (let i = 0; i < 52; i++)
    fight.step(0.01, { ...blank(), lift: i === 0, hit: i > 8 });
  assert(fight.hits >= 2 && fight.g.y > 1 && enemy.y > 1);
  assert(fight.contact.x > fight.g.x);
  const duel = new Chapter({ ...fresh(), part });
  duel.skip();
  const foe = duel.foes[0];
  Object.assign(foe, { x: 2.4, kind: "Hound", hp: 100, mode: "rush", t: 0.24 });
  duel.step(0.01, { ...blank(), guard: true });
  assert(duel.counter > 0 && duel.hp === 100 && foe.mode === "stun");
  for (let i = 0; i < 28; i++) duel.step(0.01, { ...blank(), hit: true });
  assert(duel.g.action === "riposte" && foe.hp < 50 && duel.counter === 0);
}
console.log(
  "Opening cast, tower traversal, cinematic bells, aerial chains and ripostes passed.",
);
for (const part of [0, 2]) {
  const j = new Chapter({ ...fresh(), part });
  j.skip();
  Object.assign(j.foes[0], { x: 3, hp: 200, kind: "Hound" });
  for (let frame = 0; frame < 61; frame++)
    j.step(0.01, { ...blank(), hit: true, skill: frame === 22 });
  assert.equal(j.g.action, part === 0 ? "linkPulse" : "linkFloor");
  assert(j.hits >= 2);
  const score = j.style;
  j.rank(j.g.action, 20, "Repeat");
  assert.equal(j.style, score + 3);
}
const gate = new Chapter({ ...fresh(), part: 3, checkpoint: 210 });
assert.equal(gate.g.x, 180);
gate.g.x = 187;
gate.step(0.01, blank());
assert.equal(gate.film, "gate");
gate.skip();
let warning = false;
for (let i = 0; i < 2200 && gate.showdown; i++) {
  gate.step(0.01, { ...right, hit: i > 210, skill: i % 245 === 211 });
  warning ||= gate.regent.mode === "wind";
  assert.equal(gate.part, 3);
}
assert(warning && !gate.showdown && gate.finishTime > 0);
console.log(
  "Both hero links, style repetition, old save recovery, Regent lock-on and finisher passed.",
);
for (const part of [0, 2])
  for (const lift of [false, true]) {
    const j = new Chapter({ ...fresh(), part });
    j.skip();
    const enemy = j.foes[0];
    Object.assign(enemy, { kind: "Hound", x: 3, hp: 260 });
    j.skillCD = 2;
    j.energy = 80;
    for (let i = 0; i < 59; i++)
      j.step(0.01, {
        ...blank(),
        hit: !lift && i === 0,
        lift: lift && i === 0,
        tag: i === 16 || i === 35,
      });
    assert.equal(j.g.hero, part === 0 ? 1 : 0);
    assert.equal(j.hits, 2);
    assert.equal(
      j.g.action,
      lift ? (part === 0 ? "diveIn" : "linkSky") : "entry",
    );
    assert(j.duetReady && j.reserveCD > 0 && !j.skillCD);
    for (let i = 0; i < 110 && !j.duo; i++)
      j.step(0.01, { ...blank(), ult: true });
    assert(j.duo > 0 && !j.energy && !j.contributors);
    assert(enemy.hp > 0);
    for (let i = 0; i < 50; i++) j.step(0.01, blank());
    assert.equal(enemy.hp, 0);
    assert.equal(j.moveName, "Twin Heartstorm");
  }
for (const part of [4, 8, last]) {
  const j = new Chapter({ ...fresh(), part });
  j.skip();
  assert(!j.canTag);
}
const cells = new Chapter(fresh());
cells.skip();
for (let i = 0; i < 3; i++) cells.impact(1, 1, 0, false);
assert.equal(cells.sparksHeld, 3);
cells.strike("surge");
assert(cells.chargedStrike && cells.sparksHeld === 0);
cells.strike("jab");
assert(!cells.chargedStrike);
console.log(
  "Ground and air swaps both ways, cooldowns, shared energy, dual impact, solo beats and overcharge passed.",
);
