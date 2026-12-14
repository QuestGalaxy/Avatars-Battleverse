import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--enable-gpu", "--use-angle=metal"],
});
const url = process.env.URL || "http://localhost:5378/";
const errors = [];
const portrait = { width: 390, height: 844 },
  landscape = { width: 844, height: 390 };
try {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const page = await browser.newPage({
      viewport: portrait,
      isMobile: true,
      hasTouch: true,
      reducedMotion,
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("hero", "ion"));
    await page.goto(url);
    await page.waitForSelector("#loading", { state: "detached" });
    const toggle = page.locator("#titleMotion");
    const moving = reducedMotion === "no-preference";
    assert.equal(await toggle.isVisible(), moving);
    assert.equal(
      await page
        .locator(".goldPhone")
        .evaluate((el) => getComputedStyle(el).animationName),
      moving ? "rotatePhone" : "none",
    );
    if (moving) await toggle.tap();
    await page.locator("#rotate b").tap();
    if (await page.evaluate(() => document.fullscreenEnabled))
      await page.waitForFunction(() => document.fullscreenElement !== null);
    await page.setViewportSize(landscape);
    await page.waitForSelector("#enter");
    assert.ok(await page.locator("#rotate").isHidden());
    if (moving) {
      assert.equal(await toggle.getAttribute("aria-label"), "Play animation");
      await toggle.tap();
    }
    await page.locator("#enter").tap();
    await page.waitForSelector("body[data-page=home]");
    assert.equal(await page.locator(".profile span").innerText(), "ION");
    await page.setViewportSize(portrait);
    await page.waitForSelector("#rotate");
    await page.waitForTimeout(450);
    await page.screenshot({ path: "proof/title/return.jpg" });
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    "Passed rotation, fullscreen, motion preference and saved hero checks",
  );
} finally {
  await browser.close();
}
