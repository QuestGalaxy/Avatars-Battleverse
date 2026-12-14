import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--enable-gpu", "--use-angle=metal"],
});
const errors = [];
mkdirSync("proof/site", { recursive: true });
try {
  for (const width of [1440, 390, 820, 320, 1024]) {
    const reducedMotion = width === 320 ? "reduce" : "no-preference";
    const p = await b.newPage({
      viewport: { width, height: width > 800 ? 910 : 844 },
      reducedMotion,
      hasTouch: width < 1000,
    });
    p.setDefaultTimeout(7000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const shot = (name, fullPage = false) =>
      p.screenshot({
        path: "proof/site/" + width + name + ".jpg",
        quality: 95,
        fullPage,
      });
    await p.goto(process.env.URL || "http://127.0.0.1:5376/");
    await p.waitForSelector(".cards button");
    const play = (sel) =>
      p.waitForFunction((s) => {
        const el = document.querySelector(s);
        return !el.paused && el.currentTime > 0.08;
      }, sel);
    const scroll = (sel) =>
      p.locator(sel).evaluate((el) => el.scrollIntoView({ block: "start" }));
    if (reducedMotion === "reduce")
      assert(await p.locator("#opening").evaluate((e) => !e.src));
    else {
      await play("#opening");
      await p.waitForTimeout(280);
      await shot("intro");
    }
    await p.click("#motion");
    await p.click(".intro .trailer");
    await play("#film video");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#film", { state: "hidden" });
    await p.click("#motion");
    await scroll("#fighters");
    const ready = () => p.waitForSelector(".stage.ready");
    await ready();
    await p.waitForTimeout(400);
    await shot("rig");
    if (width === 1440) {
      for (let i = 0; i < 5; i++) {
        await p.locator(".cards button").nth(i).click();
        await ready();
        await p.click("#special");
        await p.waitForTimeout(1100);
        await shot("attack" + i);
        await p.click("#right");
        await p.click("#zoom");
        await p.click("#reset");
        await p.click("#finish");
        await play("#film video");
        assert(
          (await p.locator("#film video").getAttribute("src")).endsWith(
            "ultimate" + i + ".mp4",
          ),
        );
        await p.click("#film button");
      }
      await p.locator(".cards button").first().click();
      await ready();
      await p.mouse.move(340, 350);
      await p.mouse.down();
      await p.mouse.move(580, 360, { steps: 6 });
      await p.mouse.up();
      await p.waitForTimeout(150);
      await shot("turn");
      await p.click("#reset");
    }
    await scroll("#arenas");
    if (width === 1440) {
      for (let i = 0; i < 5; i++) {
        await p.locator(".arena-list button").nth(i).click();
        await play("#arena");
        assert(
          (await p.locator("#arena").getAttribute("src")).endsWith(
            "arena" + i + ".mp4",
          ),
        );
      }
    }
    await shot("arena");
    await p.locator(".gallery button").first().click();
    await p.keyboard.press("ArrowLeft");
    assert.equal(await p.locator(".browse span").textContent(), "8 / 8");
    await p.keyboard.press("Escape");
    await scroll("header");
    if (width < 1001) {
      await p.click("header button");
      await p.click('nav a[href="#home"]');
    }
    await p.evaluate(() => scrollTo(0, 0));
    if (width === 390 || width === 1440) {
      await p.waitForFunction(() => document.querySelector("#opening").ended);
      await p.waitForTimeout(550);
      await shot("new", true);
    }
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    console.log("Passed", width);
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
