import { fresh, Journey, plus, restore, upgrade, level } from "./src/saga.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
let s = fresh(),
  runs = [];
for (let c = 0; c < 10; c++) {
  s.chapter = c;
  s.hero = Math.min(4, Math.floor(c / 2));
  let q = new Journey(s);
  q.skip();
  let phases = new Set(),
    tick = 0;
  while (tick++ < 120 * 300) {
    const g = q.g;
    if (q.mode === "fall") {
      q.skip();
      break;
    }
    if (q.mode === "lost") break;
    if (q.mode === "challenge" || q.mode === "transform") {
      q.skip();
      continue;
    }
    let vertical = 0,
      axis = 0,
      shield = false;
    if (q.mode === "battle") {
      phases.add(q.phase);
      axis =
        Math.abs(q.bx - g.x) > 3
          ? Math.sign(q.bx - g.x)
          : g.dir !== Math.sign(q.bx - g.x)
            ? Math.sign(q.bx - g.x)
            : 0;
      if (q.attack < 0.32 && q.attack > -0.58) shield = true;
      else if (Math.abs(q.bx - g.x) < 5.2 && tick % 20 === 1) q.strike();
      if (tick % 40 === 0 && Math.abs(q.bx - g.x) < 5.5) q.special();
    } else {
      const a = q.items.find((o) => o.kind === "gate");
      const delta = a.x - g.x;
      if (g.ground && g.y > 5) vertical = -1;
      if (q.wall) {
        vertical = 1;
        if (g.jumps > 1 && g.y < -2) q.jump();
      }
      axis = Math.sign(delta);
      const ground = q.floors.find(
        (f) => f.y === g.y && Math.abs(g.x - f.x) <= f.w + 0.2,
      );
      if (
        ground &&
        axis &&
        g.ground &&
        ground.w > 4 &&
        (ground.x - g.x) * axis + ground.w < 2.55 &&
        Math.abs(delta) > 2
      )
        q.jump();
      const next = q.floors.find(
        (l) => l.w >= 4 && l.x + l.w >= g.x && l.x - l.w <= g.x + 6,
      );
      if (!g.ground && g.y < (next?.y ?? 0) + 0.5 && g.vy < -2 && g.jumps < 2)
        q.jump();
    }
    q.tick(1 / 120, axis, shield, false, vertical);
  }
  console.log(
    c,
    q.mode,
    q.zone,
    q.g.x.toFixed(1),
    q.g.y.toFixed(1),
    q.hp,
    q.boss,
    q.objective,
    level(s),
    tick,
  );
  assert.equal(q.mode, "reward");
  assert.equal(phases.size, 3);
  assert.equal(s.done, c + 1);
  runs.push({
    chapter: c + 1,
    hero: s.hero,
    hp: q.hp,
    ticks: tick,
    phases: [...phases],
    xp: s.xp,
  });
  s = restore(JSON.stringify(s));
}
s.ending = "one";
assert.ok(plus(s));
assert.equal(s.done, 0);
assert.equal(s.cycle, 1);
fs.writeFileSync("proof/v41/routes.json", JSON.stringify(runs, null, 2));
