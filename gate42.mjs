import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import { fresh, key } from "./src/saga.ts";
const url = process.env.URL || fs.readFileSync("proof/url.txt", "utf8");
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const p = await b.newPage({
  viewport: { width: 915, height: 412 },
  hasTouch: true,
  isMobile: true,
});
p.setDefaultTimeout(6500);
const errors = [];
p.on("pageerror", (e) => {
  if (errors.length < 3) console.error(e);
  errors.push(e.message);
}).on("console", (m) => {
  if (m.type() === "error") console.error(m.text().slice(0, 220));
});
const wait = (n) => p.waitForTimeout(n);
const shot = async (n) => {
  await wait(155);
  await p.screenshot({ path: "proof/v42/" + n + ".jpg", quality: 93 });
};
const tap = async (n) => {
  await p.tap(n);
  await wait(90);
};
try {
  const s = fresh();
  s.seen = true;
  s.checks[0] = 2;
  await p.addInitScript(
    ([key, s]) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(s));
    },
    [key, s],
  );
  await p.goto(url);
  await tap("#enter");
  await wait(540);
  await tap("#story");
  await shot("route3");
  await tap("#depart");
  await p.waitForSelector("#goal");
  await p.keyboard.down("d");
  let peak = 0;
  for (let i = 0; i < 100; i++) {
    const [dist, zone, done] = await p.evaluate((key) => {
      const d = JSON.parse(localStorage.getItem(key));
      return [document.querySelector("#distance").value, d.checks[0], d.done];
    }, key);
    assert.equal(done, 0);
    if (zone === 3) break;
    if (dist > peak + 12) {
      peak = dist;
      console.log(dist);
    }
    if (dist > 131 && dist < 137) await shot("gate");
    if (await p.isVisible("#retry")) await tap("#retry");
    await p.keyboard.down("Space");
    await wait(330);
    await p.keyboard.up("Space");
    await wait(270);
  }
  await p.keyboard.up("d");
  await p.waitForSelector("#fast");
  await shot("titanIntro");
  await tap("#fast");
  await p.waitForSelector("#goal.boss");
  await shot("titan");
  assert.equal(await p.locator("[data-rune]").count(), 0);
  await tap("#camp");
  await shot("bossMap");
  assert.equal(
    await p.locator('[data-zone="3"]').getAttribute("aria-current"),
    "step",
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
