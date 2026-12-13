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
  await p.screenshot({ path: "proof/v43/" + n + ".jpg", quality: 93 });
};
const tap = async (n) => {
  await p.tap(n);
  await wait(90);
};
try {
  await p.goto(url);
  await tap("#enter");
  await wait(420);
  await tap("#brawl");
  await tap('[name=count][value="8"]');
  await tap("#launch");
  await p.waitForSelector("#board", { timeout: 15000 });
  await wait(2350);
  console.log(
    await p.evaluate(async () => {
      let a = [],
        start = performance.now(),
        last = start;
      while (last - start < 4000) {
        const t = await new Promise((r) => requestAnimationFrame(r));
        a.push(t - last);
        last = t;
      }
      return [
        a.length / 4,
        a.sort((a, b) => a - b)[Math.floor(0.95 * a.length)],
      ];
    }),
  );
} finally {
  await b.close();
}
