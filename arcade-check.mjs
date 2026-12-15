import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync("proof/arcade", { recursive: true });
const b = await chromium.launch({
  channel: "chromium",
  args: ["--enable-gpu", "--use-angle=metal"],
});
try {
  for (const width of process.argv.length > 2
    ? process.argv.slice(2).map(Number)
    : [844, 1024, 1440]) {
    const height =
      width === 844 ? 390 : width === 1024 ? 768 : Math.round((width * 9) / 16);
    const p = await b.newPage({
      viewport: { width, height },
      isMobile: width < 1200,
      hasTouch: width < 1200,
      serviceWorkers: "block",
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    }).on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 100));
    });
    p.setDefaultTimeout(8500);
    const wait = (ms) => p.waitForTimeout(ms);
    const shot = async (id) => {
      await wait(660);
      await p.screenshot({
        path: "proof/arcade/" + id + width + ".jpg",
        quality: 90,
      });
    };
    const click = async (s) => {
      if (width < 1200) await p.tap(s);
      else await p.click(s);
      await p.waitForSelector("#lobby[aria-busy=true]", { state: "hidden" });
    };
    await p.goto((process.env.URL || "http://localhost:5377/") + "?home");
    await p.waitForSelector("#loading", { state: "detached" });
    await shot("home");
    await click("#brawl");
    await shot("multi");
    assert.equal(await p.locator("#rosterSize input").count(), 7);
    await click('[name=count][value="8"]');
    assert(await p.isChecked('[name=count][value="8"]'));
    await click("#matchBack");
    await click("#arcade");
    if (width === 1440) {
      await p.keyboard.press("ArrowRight");
      await p.waitForSelector("#roster button:nth-child(2)[aria-pressed=true]");
    } else await click("#roster button:nth-child(2)");
    await shot("fighter");
    if (width === 1440) await p.keyboard.press("Enter");
    else await click("#ready");
    await p.waitForSelector("#tour[open]");
    await shot("ladder");
    assert.deepEqual(await p.locator("#path b").allTextContents(), [
      "volt",
      "aero",
      "ion",
      "blaze",
      "Omega",
    ]);
    assert.equal(
      await p.locator("#path [aria-current=true] b").textContent(),
      "volt",
    );
    assert(
      await p
        .locator("#tour")
        .evaluate(
          (e) =>
            e.scrollWidth <= e.clientWidth &&
            e.scrollHeight <= e.clientHeight + 1,
        ),
    );
    assert.equal(await p.locator("#path div").count(), 5);
    await click("#exitCup");
    await click("#ready");
    await click("#advance");
    await shot("intro");
    if (await p.isVisible("#intro")) await click("#intro");
    assert.equal(await p.locator(".right span").textContent(), "VOLT");
    await shot("duel");
    await click("#pause");
    await shot("pause");
    if (width === 844) {
      await click("#toHome");
      await click("#brawl");
      await click('[name=count][value="8"]');
      await click("#launch");
      await p.waitForSelector("#board > div:nth-of-type(8)");
      await wait(3400);
      await shot("eight");
    }
    console.log("Arcade and multiplayer passed", width);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
