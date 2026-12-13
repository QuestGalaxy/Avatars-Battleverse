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
  await p.goto(url);
  await tap("#enter");
  await wait(500);
  await shot("home");
  if (!process.env.BOSS) {
    await tap("#story");
    await shot("map");
    for (const i of [1, 2, 3, 0]) {
      await tap('[data-tab="' + i + '"]');
      await shot("tab" + i);
    }
    await tap("#depart");
    await p.waitForSelector("#fast");
    await wait(400);
    await shot("intro");
    await tap("#fast");
    await shot("field");
    await p.keyboard.down("d");
    await wait(760);
    await p.keyboard.press("Space");
    await wait(550);
    await shot("jump");
    await wait(840);
    await p.keyboard.up("d");
    await shot("foe");
    await tap('#strike');
    await tap('#special');
    await shot("strike");
    await tap("#camp");
    await tap("#atlasHome");
    await shot("back");
    await tap("#battle");
    await tap("#intro");
    await shot("duel");
  } else {
    for (let i = 0; i < 10; i++) {
      const d = { ...fresh(), seen: true, chapter: i, done: 10, hero: i % 5 };
      d.checks[i] = 3;
      await p.evaluate(
        ([k, d]) => localStorage.setItem(k, JSON.stringify(d)),
        [key, d],
      );
      await p.reload();
      await tap("#enter");
      await tap("#story");
      await tap("#depart");
      await p.waitForSelector("#fast");
      await wait(1540);
      await shot("boss" + i);
      await tap("#fast");
      await shot("arena" + i);
      console.log(i, errors.length);
    }
  }
  assert.deepEqual(errors.slice(0, 3), []);
} finally {
  await b.close();
}
