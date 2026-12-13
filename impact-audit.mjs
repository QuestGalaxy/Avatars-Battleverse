import fs from "node:fs";
import assert from "node:assert/strict";
import { Brawl } from "./src/brawl.ts";
import { layer, clip, tip } from "./src/motion.ts";
import { bank } from "./src/baked.ts";
const matches = [];
const league = process.env.LEAGUE === "1";
const dir = league
  ? ((process.env.RUN || "").startsWith("seven/") ? "proof/" : "proof/six/") +
    (process.env.RUN || "final") +
    "/"
  : "proof/impact/";
fs.mkdirSync(dir, { recursive: true });
const batch = Number(process.env.BATCH || 0);
for (let n = 0; n < (league ? 200 : 50); n++) {
  const alternate = league && process.env.HOLDOUT === "1";
  let seed = (alternate ? 9629 : 1457) + 173 * n + batch * 13759;
  const arena = n % 5,
    level = 1 + ((n + batch) % 4),
    size =
      (Math.floor(n / 5) + (alternate ? (n % 5) + 2 * Number(n >= 100) : 0)) %
      4,
    live = league ? n >= 100 : n >= 25;
  // Every ordered pairing on each stage, with and without events.
  const lead = league ? Math.floor(n / 20) % 5 : 0,
    opponent = (lead + 1 + (Math.floor(n / 5) % 4)) % 5;
  const q = new Brawl(
    {
      mode: league ? 8 : 0,
      hero: lead,
      count: 2,
      arena,
      level,
      size,
      live,
      ...(league ? { draw: [lead, opponent] } : {}),
    },
    () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  );
  q.countdown = 0;
  assert.deepEqual(
    q.fighters.map((f) => f.hero),
    [lead, opponent],
  );
  let ticks = 0;
  const hits = [],
    stops = Array(5).fill(0),
    previous = Array(5).fill(0);
  const log = [];
  while (q.winner === null && ticks < 14500) {
    const brain = q.brains[0];
    brain.elapsed = q.elapsed;
    brain.feintLock -= 1 / 120;
    if (!q.player.hitPause && q.player.lives) brain.think(1 / 120);
    q.tick(brain.axis);
    ticks++;
    assert.equal(q.freeze, 0);
    for (const f of q.fighters) {
      const h = f.hero;
      const [key, phase] = f.punch >= 0 ? [f.action, f.punch * 60] : layer(f);
      assert.ok(
        bank[h][key] &&
          Number.isFinite(phase + f.x + f.y + f.vx + f.vy + f.percent),
      );
      if (f.punch >= 0) {
        const [start, duration] = clip(f);
        const at = tip(f);
        if (at)
          assert.ok(
            phase >= start - 1e-5 &&
              phase < start + duration &&
              Number.isFinite(at[0] + at[1]),
          );
      }
      if (f.hitPause > 0) stops[h]++;
      if (f.percent > previous[h])
        hits.push([
          ticks,
          h,
          key,
          f.percent - previous[h],
          Math.round(f.hitPause * 1000),
        ]);
      previous[h] = f.percent;
      if (n === 0 || n === 25)
        log.push(
          [
            ticks,
            h,
            key,
            phase.toFixed(3),
            f.x.toFixed(3),
            f.y.toFixed(3),
            f.vx.toFixed(2),
            f.vy.toFixed(2),
            f.percent,
            f.hitPause.toFixed(4),
          ].join(","),
        );
    }
  }
  if (log.length)
    fs.writeFileSync(
      dir + "match-" + n + ".csv",
      "tick,hero,animation,frameOrPhase,x,y,vx,vy,damage,stopSeconds\n" +
        log.join("\n"),
    );
  assert.notEqual(q.winner, null);
  matches.push({
    lead,
    opponent,
    arena,
    level,
    size,
    live,
    ticks,
    winner: q.top,
    stops,
    hits,
  });
}
const sum = (k) => matches.reduce((s, m) => s + k(m), 0);
const report = {
  ticks: sum((m) => m.ticks),
  damageEvents: sum((m) => m.hits.length),
  wins: Array.from({ length: 5 }, (_, i) =>
    sum((m) => +([m.lead, m.opponent][m.winner] === i)),
  ),
  matches,
};
fs.writeFileSync(dir + "matches.json", JSON.stringify(report, null, 2));
console.log({ ...report, matches: matches.length });
