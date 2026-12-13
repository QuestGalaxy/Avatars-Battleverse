import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync("proof/v8", { recursive: true });
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const p = await b.newPage({
  viewport: { width: 915, height: 412 },
  isMobile: true,
  hasTouch: true,
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const shot = (name) =>
  p.screenshot({ path: "proof/v8/" + name + ".jpg", quality: 92 });
try {
  await p.goto(process.env.URL || "http://127.0.0.1:5188");
  await p.tap("#enter");
  await p.waitForTimeout(850);
  await p.tap("#brawl");
  await p.tap('[name=rules][value="6"]');
  await p.tap('[name=count][value="2"]');
  await p.selectOption("#arenaSize", { index: 0 });
  await p.uncheck("#matchLive");
  await p.tap("#launch");
  await p.waitForSelector("#board");
  await p.waitForTimeout(2020);
  await shot("duel");
  await p.keyboard.down("d");
  await p.waitForTimeout(320);
  await p.keyboard.up("d");
  const timer = setInterval(() => p.keyboard.press("j").catch(() => {}), 180);
  try {
    await p.waitForSelector("#replay", { timeout: 18000 });
    await p.waitForTimeout(565);
    await shot("impact");
    await p.waitForTimeout(880);
    await shot("finish");
  } finally {
    clearInterval(timer);
  }
  await p.waitForTimeout(1400);
  await shot("result");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
