import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const p = await browser.newPage({
  viewport: { width: 915, height: 412 },
  isMobile: true,
  hasTouch: true,
});
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e);
  console.error(e.message);
});
const shot = (name) =>
  p.screenshot({ path: "proof/v8/" + name + ".jpg", quality: 92 });
const wait = (t) => p.waitForTimeout(t);
p.setDefaultTimeout(30000);
try {
  await p.goto(process.env.URL || "http://localhost:5188");
  await p.tap("#enter");
  await wait(900);
  await p.tap("#brawl");
  await p.selectOption("#arenaSize", { index: 3 });
  await p.selectOption("#botSkill", { index: 4 });
  await p.tap('[name=count][value="8"]');
  await shot("menu");
  await p.tap("#previewMap");
  await wait(500);
  await shot("preview");
  await p.tap("#scoutClose");
  await p.tap("#launch");
  await p.waitForSelector("#board");
  await wait(280);
  await shot("vs");
  await wait(4900);
  await shot("fight");
  await p.tap("#pause");
  await shot("pause");
  await p.tap("#arrange");
  await p.locator("#placements button").first().press("ArrowRight");
  await shot("layout");
  await p.tap("#layoutSave");
  assert.equal(
    await p.evaluate(
      () => Object.keys(JSON.parse(localStorage["battle-controls-7"])).length,
    ),
    5,
  );
  assert.deepEqual(errors, []);
} finally {
  await shot("last");
  await browser.close();
}
