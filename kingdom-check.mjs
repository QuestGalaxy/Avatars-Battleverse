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
      if (fight && enemy && !j.chase && g.ground) {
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
    const r = j.respawn;
    j.step(0.01, p);
    if (!r && j.respawn) fails++;
    if (j.freeze > 0.04 && j.g.connected && j.freeze > 0.044 && j.freeze < 0.05)
      hits++;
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
