import { Brawl } from "./src/brawl.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
// Test actual double jumps from an inset edge of a reachable lower surface.
// Terrain stays fixed so each run has identical landing positions.
const report = [];
for (let arena = 0; arena < 5; arena++)
  for (let count = 2; count <= 8; count++)
    for (let size = 0; size < 4; size++) {
      const b = new Brawl(
          { arena, count, size, hero: 1, mode: 0, live: false, level: 1 },
          () => 0.5,
        ),
        s = b.stage;
      const reached = [{ x: s.center, w: 9.21 * s.width, y: 0 }];
      const failed = [];
      for (const to of [...s.lifts].sort((a, b) => a.y - b.y)) {
        let ok = false;
        for (const from of reached) {
          if (to.y - from.y > 6.7 || to.y - from.y < 1.5) continue;
          const dx = to.x - from.x,
            dir = Math.sign(dx);
          const start = from.x + dir * Math.min(from.w - 0.16, Math.abs(dx));
          if (Math.abs(to.x - start) - to.w > 10) continue;
          const f = new b.player.constructor(1, dir || 1);
          Object.assign(f, {
            x: start,
            y: from.y,
            rival: b.cpu,
            arenaWidth: s.width,
            terrain: s.surfaces,
            surfaces: s.surfaces,
            bounds: b.player.bounds,
          });
          f.jumpDown();
          for (let i = 0; i < 190; i++) {
            if (i === 59) f.jumpDown();
            const ax = Math.max(
              -1,
              Math.min(1, (to.x - f.x - f.vx * 0.11) * 1.5),
            );
            f.advance(ax, 1 / 120);
            if (f.ground) {
              ok = Math.abs(f.y - to.y) < 1e-4 && Math.abs(f.x - to.x) <= to.w;
              break;
            }
          }
          if (ok) break;
        }
        if (ok) reached.push(to);
        else failed.push([to.x, to.y]);
      }
      report.push({ arena, count, size, platforms: s.lifts.length, failed });
    }
fs.mkdirSync("proof/v9", { recursive: true });
fs.writeFileSync("proof/v9/climb.json", JSON.stringify(report, null, 2));
const bad = report.filter((r) => r.failed.length);
console.log(
  report.length,
  report.reduce((sum, r) => sum + r.platforms, 0),
  bad.length,
  bad.slice(0, 2),
);
assert.equal(bad.length, 0);
