import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const folder = "proof/v9/" + (process.env.RUN || "after");
fs.mkdirSync(folder, { recursive: true });
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const p = await b.newPage({
  viewport: { width: 915, height: 412 },
  hasTouch: true,
  isMobile: true,
});
const errors = [];
p.on("pageerror", (e) => {
  console.error(e.message);
  errors.push(e.message);
});
p.on("console", (m) => {
  if (m.type() === "error") console.error(m.text().slice(0, 200));
});
const snap = (name) =>
  p.screenshot({ path: folder + "/" + name + ".jpg", quality: 94 });
try {
  for (const i of (process.env.MAPS || "01234").split("")) {
    await p.goto(process.env.URL || "http://127.0.0.1:5199/");
    await p.tap("#enter");
    await p.waitForTimeout(760);
    await p.tap("#brawl");
    await p.tap('[name=count][value="' + (process.env.COUNT || 8) + '"]');
    await p.tap('[name=arena][value="' + i + '"]');
    await p.selectOption("#arenaSize", {
      index: Number(process.env.SIZE || 3),
    });
    await p.check("#matchLive");
    await p.tap("#previewMap");
    await p.waitForTimeout(230);
    await snap(i + "-preview");
    await p.tap("#scoutClose");
    await p.tap("#launch");
    await p.waitForSelector("#board");
    await p.waitForSelector("#versus", { state: "hidden" });
    await snap(i + "-wide");
    await p.waitForTimeout(1900);
    await snap(i + "-play");
    const stats = await p.evaluate(async () => {
      let t = performance.now(),
        dt = [];
      for (let j = 0; j < 90; j++) {
        await new Promise(requestAnimationFrame);
        const n = performance.now();
        dt.push(n - t);
        t = n;
      }
      return [
        Math.round(90000 / dt.reduce((s, x) => s + x)),
        Math.round(dt.sort((a, b) => a - b)[85]),
      ];
    });
    console.log(i, stats);
    await snap(i + "-late");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
