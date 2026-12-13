import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
try {
  const p = await b.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.setDefaultTimeout(8000);
  await p.goto(process.env.URL || "https://volt-arena-kappa.vercel.app/");
  await p.tap("#enter");
  await p.tap("#stage");
  for (let [width, height] of [
    [844, 390],
    [915, 412],
    [960, 540],
    [667, 375],
  ]) {
    await p.setViewportSize({ width, height });
    for (let i = 0; i < 5; i++) {
      await p.tap("#worlds button:nth-child(" + (i + 1) + ")");
      assert(
        await p
          .locator("#arenaInfo")
          .evaluate(
            (d) =>
              d.scrollHeight <= d.clientHeight + 1 &&
              d.scrollWidth <= d.clientWidth + 1,
          ),
      );
    }
    console.log(width, "fit");
  }
  await p.tap("#hazards");
  assert.equal(
    await p.locator("#hazards").getAttribute("aria-pressed"),
    "false",
  );
  await p.reload();
  await p.tap("#enter");
  await p.tap("#stage");
  assert.equal(
    await p.locator("#hazards").getAttribute("aria-pressed"),
    "false",
  );
  assert.equal(await p.locator("#stageName").innerText(), "STORM CITADEL");
  await p.tap("#stagePlay");
  await p.tap("#intro");
  await p.tap("#strike");
  await p.waitForTimeout(300);
  assert.equal(await p.locator("#damage").innerText(), "7%");
  assert.deepEqual(errors, []);
  console.log("competitive persistent, strike OK");
} finally {
  await b.close();
}
