import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import assert from "node:assert/strict";
const path = "proof/seven/league";
fs.mkdirSync(path, { recursive: true });
const all = [];
for (let pair = 0; pair < 5; pair += 2) {
  const batches = await Promise.all(
    [pair, pair + 1]
      .filter((n) => n < 5)
      .map(async (n) => {
        const run = "seven/league/" + n;
        await promisify(execFile)(process.execPath, ["impact-audit.mjs"], {
          env: {
            ...process.env,
            BATCH: String(n),
            HOLDOUT: String(n % 2),
            LEAGUE: "1",
            RUN: run,
          },
        });
        const r = JSON.parse(fs.readFileSync(path + "/" + n + "/matches.json"));
        assert.equal(
          new Set(
            r.matches.map((m) =>
              [m.lead, m.opponent, m.arena, m.live].join("/"),
            ),
          ).size,
          200,
        );
        console.log(n, r.ticks, r.wins);
        return r.matches;
      }),
  );
  all.push(...batches.flat());
}
const heroes = ["VOLT", "FURY", "AERO", "ION", "BLAZE"];
const wins = heroes.map(
  (_, i) => all.filter((m) => [m.lead, m.opponent][m.winner] === i).length,
);
const draws = all.filter((m) => m.winner === -1).length;
assert.equal(draws + wins.reduce((a, b) => a + b), 1000);
const result = {
  heroes,
  wins,
  draws,
  ticks: all.reduce((a, m) => a + m.ticks, 0),
  damage: all.reduce((a, m) => a + m.hits.length, 0),
};
console.log(result);
fs.writeFileSync(path + "/summary.json", JSON.stringify(result, null, 2));
fs.writeFileSync(
  path + "/matches.csv",
  [
    "batch,match,left,right,winner,arena,level,size,events,ticks,hits",
    ...all.map((m, i) =>
      [
        Math.floor(i / 200),
        i % 200,
        heroes[m.lead],
        heroes[m.opponent],
        heroes[[m.lead, m.opponent][m.winner]] ?? "DRAW",
        m.arena,
        m.level,
        m.size,
        m.live,
        m.ticks,
        m.hits.length,
      ].join(","),
    ),
  ].join("\n"),
);
