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
  s.checks[0] = 3;
  await p.addInitScript(
    ([key, s]) => localStorage.setItem(key, JSON.stringify(s)),
    [key, s],
  );
  await p.goto(url);
  await tap("#enter");
  await wait(600);
  await tap("#story");
  await tap("#depart");
  await tap("#fast");
  await p.keyboard.down("d");
  await wait(490);
  await p.keyboard.up("d");
  for (let i = 0; i < 180; i++) {
    if (await p.isVisible("#continueWorld")) break;
    if (await p.isVisible("#retry")) throw new Error("Lost");
    if (i % 7 === 1) await p.keyboard.press("k");
    await p.keyboard.press("j", { delay: 45 });
    await wait(132);
  }
  await shot("won");
  await tap("#continueWorld");
  await p.waitForSelector("#goal:not(.boss)");
  await shot("world2");
  const saved = await p.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)),
    key,
  );
  assert.equal(saved.done, 1);
  assert.equal(saved.chapter, 1);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
