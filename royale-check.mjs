import { Royale, rules } from "./src/royale/game.ts";
import assert from "node:assert/strict";
for (const size of [4, 8]) {
  const rows = [];
  for (let seed = 1; seed <= 20; seed++) {
    const q = new Royale({ size, seed, hero: seed % 5 });
    const tiers = {};
    for (let i = 0; i < q.limit * 60 + 1 && !q.done; i++) {
      q.tick();
      for (const a of q.alive) tiers[a.tile.y] = (tiers[a.tile.y] || 0) + 1;
    }
    assert.ok(q.done);
    assert.ok(q.fighters.every((a) => isFinite(a.hp) && a.hp >= 0));
    rows.push({
      seed,
      time: q.elapsed,
      stuck: q.stuck,
      replans: q.replans,
      crowd: q.crowd,
      winner: q.draw ? "draw" : q.ranking[0].name,
      tiers,
    });
  }
  const mean = (k) =>
    +(rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2);
  console.log({
    size,
    runs: rows.length,
    seconds: mean("time"),
    timeouts: rows.filter((r) => r.time >= rules[size]).length,
    stuck: rows.reduce((s, r) => s + r.stuck, 0),
    replans: mean("replans"),
    crowd: mean("crowd"),
    levels: Object.fromEntries(
      [...new Set(rows.flatMap((r) => Object.keys(r.tiers)))].map((y) => [
        y,
        Math.round(rows.reduce((s, r) => s + (r.tiers[y] || 0), 0) / 60),
      ]),
    ),
    wins: rows.map((r) => r.winner),
  });
  assert.equal(rows.filter((r) => r.stuck).length, 0);
  if (process.env.DETAIL) console.table(rows);
}
