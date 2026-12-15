import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const dir = "proof/kingdom/",
  url = process.env.URL || "http://127.0.0.1:5378/";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: "block",
  });
  page
    .on("pageerror", (e) => errors.push(e.message))
    .on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 230));
    });
  page.setDefaultTimeout(24000);
  const shot = (name) =>
    page.screenshot({ path: dir + name + ".jpg", quality: 94 });
  await page.goto(url);
  await page.waitForSelector("#loading", { state: "detached" });
  await page.tap("#enter");
  await page.tap("#story");
  await page.waitForSelector("#play:enabled");
  assert.equal(new URL(page.url()).search, "?kingdom");
  await shot("chapter");
  await page.tap('a[href="/?classic"]');
  await page.waitForSelector("#atlas[open]");
  await shot("map");
  const prior = await page.evaluate(() =>
    localStorage.getItem("battleverse.shattered.v1"),
  );
  await page.tap("#fallen");
  await page.tap('a[href="/?home"]');
  await page.tap("#story");
  await page.waitForSelector("#play:enabled");
  await page.evaluate(() =>
    localStorage.setItem(
      "battleverse.kingdom.1",
      JSON.stringify({ part: 0, checkpoint: 50, beacons: ["0.50"], wins: 0 }),
    ),
  );
  await page.reload();
  await page.waitForSelector("#play:enabled");
  assert.match(await page.textContent("#play"), /Continue/);
  await shot("resume");
  await page.tap("#play");
  await page.waitForSelector("#pad");
  assert.equal(await page.locator("#skip").isVisible(), false);
  await page.tap("#pause");
  page.once("dialog", (dialog) => dialog.accept());
  await page.tap("#restart");
  assert.equal(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("battleverse.kingdom.1")).checkpoint,
    ),
    undefined,
  );
  await page.tap("#skip");
  await page.waitForSelector("#pad");
  await page.waitForTimeout(380);
  await shot("entry");
  const session = await page.context().newCDPSession(page);
  const send = (type, touchPoints) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints });
  const stick = { x: 117, y: 300, id: 1 },
    hit = { x: 786, y: 310, id: 2 };
  await send("touchStart", [stick]);
  await page.waitForTimeout(1600);
  await send("touchStart", [stick, hit]);
  await page.waitForTimeout(1240);
  await send("touchEnd", []);
  await shot("contact");
  assert.ok(
    (await page
      .locator("#distance")
      .evaluate((el) => parseFloat(el.style.width))) > 4,
  );
  console.log("mobile controls passed");
  await page.tap("#pause");
  await page.waitForSelector("#menu");
  await page.tap("#play");
  await page.tap("#jump");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector("#rotate");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForSelector("#menu");
  assert.equal(
    prior,
    await page.evaluate(() => localStorage.getItem("battleverse.shattered.v1")),
  );
  await page.evaluate(() =>
    localStorage.setItem(
      "battleverse.kingdom.1",
      JSON.stringify({ part: 15, beacons: [], wins: 0 }),
    ),
  );
  await page.reload();
  await page.tap("#play:enabled");
  await page.tap("#skip");
  await page.waitForSelector("#goal");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(3850);
  await page.keyboard.down("a");
  await page.waitForFunction(
    () => document.querySelector("#sub").textContent.includes("Climb"),
    null,
    { timeout: 28000 },
  );
  await shot("phase2");
  await page.keyboard.up("a");
  await page.keyboard.up("ArrowRight");
  console.log("Boss phase 2 reached", errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
