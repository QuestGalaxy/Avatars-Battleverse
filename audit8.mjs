import { Brawl } from "./src/brawl.ts";
import { bank } from "./src/baked.ts";
import { layer } from "./src/motion.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
const report = [];
for (const [count, mode, hero, duel] of [
  [2, 0, 0],
  [2, 0, 1],
  [4, 1, 2],
  [6, 2, 3],
  [8, 0, 4],
  [8, 1, 0],
  [2, 0, 0, 1],
  [2, 0, 0, 2],
  [2, 0, 0, 3],
  [2, 0, 0, 4],
]) {
  let seed = 178 + count;
  const b = new Brawl(
    {
      count,
      mode,
      hero,
      level: duel || 2,
      arena: hero,
      live: !duel,
      ...(duel ? { size: 0 } : {}),
    },
    () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  );
  b.countdown = 0;
  const events = [];
  const histogram = {},
    steps = [];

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
      const [clip, t] = f.punch >= 0 ? [f.action, f.punch * 60] : layer(f);
      histogram[clip] = (histogram[clip] ?? 0) + 1;
      if (duel)
        steps.push([
          frames,
          i,
          clip,
          +t.toFixed(3),
          +f.x.toFixed(3),
          +f.y.toFixed(3),
          +f.vx.toFixed(2),
          +f.vy.toFixed(2),
          f.percent,
          f.lives,
          +f.hitPause.toFixed(4),
        ]);
      assert.ok(f.lives >= 0 && f.percent >= 0 && f.hitPause <= 0.120001);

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
  if (duel) {
    fs.mkdirSync("proof/v8", { recursive: true });
    fs.writeFileSync(
      "proof/v8/duel-" + duel + ".csv",
      "tick,slot,clip,phaseOrAttackFrame,x,y,vx,vy,damage,stocks,hitPauseSeconds\n" +
        steps.map((row) => row.join(",")).join("\n"),
    );
  }
  report.push({
    duel,
    histogram,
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
fs.mkdirSync("proof/v8", { recursive: true });
fs.writeFileSync("proof/v8/frames.json", JSON.stringify(report));
console.table(report.map(({ events, histogram, ...r }) => r));
const names = ["VOLT", "FURY", "AERO", "ION", "BLAZE"];
const modes = ["Last Standing", "Team Battle", "KO Rush"];
const summary = [
  "# Battleverse combat verification",
  "",
  "Ten seeded matches using bot input for every slot. The simulation runs at 120 Hz. Each step checks that the motion clip exists, that time, velocity, position and damage are finite and that no global hit stop interrupts Battle.",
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
  "The last four rows use Small, no arena events or relics, and bot levels Normal through Legendary. The first six use the previous regression fixtures.",
  "",
  "## VOLT vs FURY",
  "",
  "| Step | Recipient | Damage | Reaction | Pause (ms) |",
  "|---:|---|---:|---|---:|",
  ...report[0].events.map(
    ([t, i, h, c, d]) => "| " + [t, names[i], h, c, d].join(" | ") + " |",
  ),
];
fs.writeFileSync("proof/v8/analysis.md", summary.join("\n") + "\n");
