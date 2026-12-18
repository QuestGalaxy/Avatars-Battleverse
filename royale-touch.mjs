import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1.5,
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(180000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 160));
  });
  const base = process.env.URL || "http://127.0.0.1:5387/";
  const shot = async (n) =>
    p.screenshot({ path: "proof/royale/" + n + ".jpg", quality: 94 });
  const sizes = [
    [568, 320],
    [667, 375],
    [915, 412],
    [1024, 768],
    [844, 390],
  ];
  async function fits(selector, name) {
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(180);
      const failures = await p.locator(selector).evaluateAll((els) =>
        els
          .filter((el) => {
            const b = el.getBoundingClientRect();
            return (
              b.width > 0 &&
              b.height > 0 &&
              (b.left < -0.5 ||
                b.top < -0.5 ||
                b.right > innerWidth + 0.5 ||
                b.bottom > innerHeight + 0.5)
            );
          })
          .map((el) => el.id || el.innerText),
      );
      console.log(name, width, failures);
      if (width === 568 || width === 844) await shot(name + width);
      assert.deepEqual(failures, []);
    }
  }
  await p.goto(new URL("?royale", base).href, {
    waitUntil: "domcontentloaded",
  });
  await p.waitForSelector("#rotate");
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForSelector("#match[open]");
  assert.equal(await p.locator("#pickArena input:checked").inputValue(), "5");
  await p.evaluate(() => document.fonts.ready);
  await fits(
    "#match header button, #matchForm label, #launch, #previewMap",
    "picker",
  );
  await p.tap("#matchBack");
  await fits("#home button:visible,#menu .brand", "menu");
  await p.tap("#brawl");
  await p.tap('#pickArena input[value="5"]');
  await p.tap('#rosterSize input[value="' + (process.env.SIZE || 4) + '"]');
  await p.tap("#launch");
  await p.waitForSelector("#mainHud:not([hidden])");
  await p.waitForTimeout(2600);
  await fits("#pad,#guard,#strike,#jump,#special,#pause,#board>div", "battle");
  await p.tap("#jump");
  await p.waitForTimeout(340);
  await shot("jump");
  await p.tap("#strike");
  await p.tap("#pause");
  await p.tap("#restart");
  await p.waitForTimeout(450);
  await shot("restart");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
