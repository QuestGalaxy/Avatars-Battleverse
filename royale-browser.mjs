import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const base = process.env.URL || "http://127.0.0.1:5386/";
const errors = [];
try {
  for (const n of process.env.SIZE ? [+process.env.SIZE] : [4, 8]) {
    const viewport = process.env.REFERENCE
      ? n === 4
        ? { width: 540, height: 720 }
        : { width: 450, height: 800 }
      : { width: 390, height: 844 };
    const page = await browser.newPage({
      ...(process.env.RECORD
        ? {
            recordVideo: {
              dir: "proof/royale/",
              size: viewport,
            },
          }
        : {}),
      viewport,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "block",
    });
    page
      .on("pageerror", (e) => {
        console.log(e);
        errors.push(e.message);
      })
      .on("console", (m) => {
        if (m.type() === "error") {
          console.log(m.text().slice(0, 240));
          errors.push(m.text());
        }
      });
    const shot = (name) =>
      page.screenshot({
        path:
          "proof/royale/" +
          name +
          (process.env.REFERENCE ? "-reference" : "") +
          ".jpg",
        quality: 95,
      });
    await page.goto(base);
    await page.click("#verticalRoyale");
    await page.waitForURL("**/?royale");
    await page.locator("#start").waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (n === 4) await shot("selection");
    await page
      .locator("#sizes button")
      .nth(n === 4 ? 0 : 1)
      .click();
    await page
      .locator("#roster button")
      .nth(n === 4 ? 0 : 1)
      .click();
    await page.locator("#mode button").last().click();
    await page.click("#start");
    await page.waitForSelector("#controls");
    await page.waitForFunction(
      () =>
        document.querySelector("#notice").textContent === "" &&
        document.querySelector("#time").textContent,
    );
    await page.waitForTimeout(160);
    await shot(n + "p");
    if (process.env.QUICK) {
      await page.close();
      continue;
    }
    await page.click("#pauseGame");
    const now = await page.textContent("#time");
    await page.waitForTimeout(1100);
    assert.equal(await page.textContent("#time"), now);
    await page.click("#pauseGame");
    await page.click("#speed");
    console.log(
      n,
      await page.evaluate(async () => {
        const start = performance.now();
        let frames = 0;
        while (performance.now() - start < 5000) {
          await new Promise(requestAnimationFrame);
          frames++;
        }
        return {
          fps: (frames * 1000) / (performance.now() - start),
          ua: navigator.userAgent,
        };
      }),
    );
    await shot(n + "p-action");
    await page.click("#camera");
    await page.waitForTimeout(1700);
    await shot(n + "p-follow");
    await page.click("#camera");
    await page.waitForSelector("#call:not([hidden])", { timeout: 30000 });
    await page.waitForTimeout(380);
    await shot(n + "p-ultimate");
    await page.waitForSelector("#skip", { timeout: 120000 });
    assert.match(await page.textContent("#call"), /REPLAY/);
    await page.waitForTimeout(1530);
    await shot(n + "p-replay");
    if (n === 4) await page.click("#skip");
    await page.waitForSelector("#again", { timeout: 10000 });
    await shot(n + "p-result");
    assert.equal(await page.locator("tbody tr").count(), n);
    await page.click("#again");
    await page.waitForSelector("#controls");
    await page.waitForFunction(
      () => document.querySelector("#notice").textContent === "",
    );
    const video = page.video();
    await page.close();
    if (video) {
      await video.saveAs("proof/royale/" + n + "p.webm");
      await video.delete();
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
