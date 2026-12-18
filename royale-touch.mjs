import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(180000);
  const base = process.env.URL || "http://127.0.0.1:5387/";
  const shot = (name) =>
    p.screenshot({ path: "proof/royale/pad-" + name + ".jpg", quality: 90 });
  await p.goto(base + (process.env.DIRECT ? "?royale" : ""));
  if (!process.env.DIRECT) {
    await p.locator("#verticalRoyale").waitFor();
    await shot("home");
    await p.tap("#verticalRoyale");
  }
  await p.waitForSelector("#start");
  await p.evaluate(() => document.fonts.ready);
  await shot("setup");
  if (process.env.SIZE === "8") await p.locator("#sizes button").last().tap();
  await p.tap("#start");
  await p.waitForSelector("#manual");
  await p.waitForTimeout(1550);
  await shot("portrait");
  const client = await p.context().newCDPSession(p);
  async function point(s, id) {
    const b = await p.locator(s).boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
  }
  const pad = await point("#stick", 1),
    attack = await point("[data-action=attack]", 2);
  const touch = (type, ...touchPoints) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", pad);
  pad.x += 42;
  await touch("touchMove", pad);
  await touch("touchStart", pad, attack);
  await p.waitForTimeout(540);
  assert.notEqual(
    await p.locator("#stick i").evaluate((el) => el.style.transform),
    "",
  );
  await shot("move");
  await touch("touchEnd");
  await p.waitForTimeout(80);
  assert.equal(
    await p.locator("#stick i").evaluate((el) => el.style.transform),
    "",
  );
  await p.tap("[data-action=jump]");
  await p.tap("#pauseGame");
  assert.ok(await p.locator("#manual").isHidden());
  await p.tap("#pauseGame");
  for (const [width, height] of [
    [844, 390],
    [320, 568],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(300);
    await shot(width);
    for (const b of await p
      .locator("#manual button,#controls button:visible")
      .all()) {
      assert.ok(
        await b.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.top >= 0 &&
            r.left >= 0 &&
            r.right <= innerWidth &&
            r.bottom <= innerHeight &&
            el.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            )
          );
        }),
        (await b.getAttribute("id")) || "button",
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log("Touch, pause, portrait, landscape, resize OK", base);
} finally {
  await browser.close();
}
