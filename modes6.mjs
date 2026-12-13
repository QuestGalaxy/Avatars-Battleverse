import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync("proof/v6", { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const errors = [];
try {
  const p = await browser.newPage({
    viewport: { width: 915, height: 412 },
    hasTouch: true,
    isMobile: true,
  });
  p.on("pageerror", (e) => {
    errors.push(e);
    if (errors.length < 3) console.error(e);
  });
  p.setDefaultTimeout(11000);
  await p.goto(process.env.URL || "http://localhost:5106");
  const tap = async (s) => {
    await p.tap(s);
    await p.waitForTimeout(100);
  };
  const shot = (name) =>
    p.screenshot({ path: "proof/v6/" + name + ".jpg", quality: 92 });
  await tap("#enter");
  await p.waitForTimeout(1200);
  for (const mode of [3, 6, 7, 5, 8, 9, 4]) {
    await tap("#brawl");
    await tap('[name=rules][value="' + mode + '"]');
    if (mode !== 8)
      await tap(
        '[name=count][value="' + (mode === 3 ? 8 : mode === 6 ? 2 : 4) + '"]',
      );
    await tap('[name=arena][value="' + (mode === 3 ? 0 : mode % 5) + '"]');
    if (mode === 3) {
      await shot("menu");
      await tap("#collection");
      await shot("mastery");
      await tap("#career button");
    }
    await tap("#launch");
    await p.waitForSelector("#board");
    await p.waitForTimeout(2500);
    if (mode === 3) {
      await p.waitForTimeout(3100);
      await shot("chest");
      await p.waitForTimeout(2600);
      await shot("relic");
    }
    await shot("mode" + mode);
    console.log(mode, await p.locator("#signal").textContent());
    if (mode === 6) {
      await p.keyboard.down("d");
      for (let i = 0; i < 60; i++) {
        if ((await p.isVisible("#replay")) || (await p.isVisible("#again")))
          break;
        await p.keyboard.press("j");
        await p.waitForTimeout(160);
      }
      await p.keyboard.up("d");
      if (await p.isVisible("#replay")) {
        await p.waitForTimeout(650);
        await shot("cinema");
      }
      await p.waitForSelector("#again", { timeout: 22000 });
      await shot("outcome");
      await tap("#leave");
    } else {
      await tap("#pause");
      await tap("#toHome");
    }
    await p.waitForTimeout(480);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
