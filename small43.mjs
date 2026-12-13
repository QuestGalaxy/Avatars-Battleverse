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
  viewport: { width: 667, height: 375 },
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
  await p.screenshot({ path: "proof/v43/" + n + ".jpg", quality: 93 });
};
const tap = async (n) => {
  await p.tap(n);
  await wait(90);
};
try {
  await p.goto(url);
  await tap("#enter");
  await wait(600);
  await shot("smallhome");
  for (const [i, n] of [7, 8, 3].entries()) {
    await tap("#brawl");
    await tap('[name=rules][value="' + i + '"]');
    await tap('[name=count][value="' + n + '"]');
    await tap('[name=arena][value="' + i * 2 + '"]');
    await tap('[name=hero][value="' + i + '"]');
    await shot("smallpick" + n);
    await tap("#launch");
    await p.waitForSelector("#board", { timeout: 14000 });
    assert.equal(await p.locator("#board div").count(), n);
    await wait(470);
    await shot("smalllineup" + n);
    await wait(1800);
    await p.keyboard.down("d");
    await wait(750);
    await tap("#jump");
    await tap("#strike");
    await p.keyboard.up("d");
    await shot("smallfight" + n);
    await wait(2400);
    await shot("smallscrum" + n);
    console.log(n, await p.locator("#board").innerText());
    await tap("#pause");
    await tap("#restart");
    await tap("#pause");
    await tap("#toHome");
    await wait(380);
  }
  await tap("#battle");
  await tap("#intro");
  await wait(440);
  await shot("classic");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
