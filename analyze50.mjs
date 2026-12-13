import { Brawl } from "./src/brawl.ts";
import { bank } from "./src/baked.ts";
import { layer } from "./src/motion.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
const report = [];
for (const [count, mode, hero] of [
  [2, 0, 0],
  [2, 0, 1],
  [4, 1, 2],
  [6, 2, 3],
  [8, 0, 4],
  [8, 1, 0],
]) {
  let seed = 178 + count;
  const b = new Brawl(
    { count, mode, hero, level: 2, arena: hero, live: true },
    () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  );
  b.countdown = 0;
  const events = [];
  let frames = 0,
    held = 0,
    maxStop = 0;
  const actors = b.fighters,
    prev = actors.map(() => 0);
  // Both sides use the built-in decision system for reproducibility.
  for (; frames < 14500 && b.winner === null; frames++) {
    const brain = b.brains[0];
    brain.elapsed = b.elapsed;
    brain.feintLock -= 1 / 120;
    if (b.player.lives && !b.player.hitPause) brain.think(1 / 120);
    b.tick(brain.axis);
    assert.equal(b.freeze, 0);
    const paused = actors.filter((f) => f.lives && f.hitPause > 0);
    if (paused.length) held++;
    for (const [i, f] of actors.entries()) {
      const [clip, t] = layer(f);
      assert.ok(
        bank[f.hero][clip] &&
          Number.isFinite(t + f.x + f.y + f.percent + f.vx + f.vy),
      );
      maxStop = Math.max(maxStop, f.hitPause);
      if (f.percent > prev[i])
        events.push([
          frames,
          i,
          Math.round(f.percent - prev[i]),
          clip,
          Math.round(f.hitPause * 1000),
        ]);
      prev[i] = f.percent;
    }
  }
  assert.notEqual(b.winner, null);
  report.push({
    count,
    mode,
    hero,
    frames,
    held,
    maxStopMs: Math.round(maxStop * 1000),
    hits: events.length,
    winner: b.top,
    events,
  });
}
fs.mkdirSync("proof/v50", { recursive: true });
fs.writeFileSync("proof/v50/frames.json", JSON.stringify(report));
console.table(report.map(({ events, ...r }) => r));
const names = ["VOLT", "FURY", "AERO", "ION", "BLAZE"];
const modes = ["Last Standing", "Team Battle", "KO Rush"];
const summary = [
  "# Battleverse combat verification",
  "",
  "Six seeded matches using bot input for every slot. The simulation runs at 120 Hz. Each step checks that the motion clip exists, that time, velocity, position and damage are finite and that no global hit stop interrupts Battle.",
  "",
  "| Lead | Fighters | Rules | Steps | Damage increases | Maximum pair stop (ms) |",
  "|---|---:|---|---:|---:|---:|",
  ...report.map(
    (m) =>
      "| " +
      [
        names[m.hero],
        m.count,
        modes[m.mode],
        m.frames,
        m.hits,
        m.maxStopMs,
      ].join(" | ") +
      " |",
  ),
  "",
  "Damage increases include stage hazards and can combine multiple contacts within one simulation step. The event rows in frames.json contain the zero-based step, fighter slot, damage increase, reaction clip and remaining hit stop in milliseconds.",
  "",
  "## VOLT vs FURY",
  "",
  "| Step | Recipient | Damage | Reaction | Pause (ms) |",
  "|---:|---|---:|---|---:|",
  ...report[0].events.map(
    ([t, i, h, c, d]) => "| " + [t, names[i], h, c, d].join(" | ") + " |",
  ),
];
fs.writeFileSync("proof/v50/analysis.md", summary.join("\n") + "\n");
