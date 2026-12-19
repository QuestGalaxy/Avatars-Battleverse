import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { districts, firstDistrict } from "./src/worlds.ts";
mkdirSync("proof/royale", { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
try {
  const errors = [];
  let i = 0;
  for (const name of (
    process.env.MAPS || "night-city harbor temple smelter glacier ruins"
  ).split(" ")) {
    const p = await browser.newPage({
      viewport: { width: 932, height: 430 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1.5,
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(60000);
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    }).on("console", (m) => {
      if (m.type() === "error") {
        console.log(m.text().slice(0, 360));
        errors.push(m.text());
      }
    });
    await p.addInitScript(() => {
      localStorage.setItem("station-v1", JSON.stringify({ quality: 2 }));
      localStorage.setItem("battleverse-first-steps", "5");
    });
    await p.goto(
      (process.env.URL || "http://127.0.0.1:5387/") + "?royale&map=" + name,
    );
    await p.waitForSelector("#match[open]");
    const shot = (n) =>
      p.screenshot({ path: "proof/royale/" + n + ".jpg", quality: 92 });
    if (i === 0) await shot("selector");
    const expected = firstDistrict + districts.findIndex((w) => w.sky === name);
    assert.equal(+(await p.inputValue("#pickArena input:checked")), expected);
    await p.tap("#previewMap");
    await p.waitForSelector("#scoutClose");
    assert.ok(
      (await p.innerText("#scoutTitle")).includes(
        districts[expected - firstDistrict].name,
      ),
    );
    await p.tap("#scoutClose");
    if (i === 0) {
      await p.tap("#arenaBank");
      assert.equal(await p.inputValue("#pickArena input:checked"), "0");
      await p.tap("#arenaBank");
      await p.tap('#pickArena input[value="' + expected + '"]');
    }

    console.log(name, await p.inputValue("#pickArena input:checked"));
    await p.tap('#rosterSize input[value="' + (process.env.SIZE || 4) + '"]');
    await p.tap("#launch");
    await p.waitForSelector("#mainHud.district:not([hidden])");
    await p.waitForSelector("#versus", { state: "hidden" });
    await p.waitForTimeout(224);
    await shot(name);
    await p.waitForTimeout(1380);
    await p.tap("#jump");
    await p.waitForTimeout(225);
    await shot(name + "-battle");
    await p.close();
    i++;
  }
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
