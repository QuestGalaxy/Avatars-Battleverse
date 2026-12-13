import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.env.URL || "http://localhost:5173/";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const errors = [];
const p = await b.newPage({
  viewport: { width: 1280, height: 590 },
  isMobile: true,
  hasTouch: true,
});
p.setDefaultTimeout(10000);
p.on("pageerror", (e) => errors.push(e.message)).on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
await p.addInitScript(() => {
  let queue = [],
    t;
  window.requestAnimationFrame = (fn) => queue.push(fn);
  window.next = (n) => {
    for (let i = 0; i < n; i++) {
      t = (t ?? performance.now()) + 1000 / 60;
      const q = queue;
      queue = [];
      q.forEach((f) => f(t));
    }
  };
});
await p.goto(url);
await p.waitForFunction(
  () => !document.querySelector("#lobby").hidden,
  undefined,
  { polling: 100 },
);
const next = async (n = 1) => {
  while (n > 0) {
    const k = Math.min(n, 20);
    await p.evaluate((k) => window.next(k), k);
    n -= k;
  }
};
const shot = async (name) =>
  p.screenshot({ path: "proof/v7/" + name + ".png" });
const tap = async (s) => {
  const [x, y] = await p.evaluate((s) => {
    let r = document.querySelector(s).getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }, s);
  await p.touchscreen.tap(x, y);
  await p.waitForTimeout(35);
};
const loaded = async () =>
  p.waitForFunction(
    () => !document.querySelector("#lobby").hasAttribute("aria-busy"),
    undefined,
    { polling: 40 },
  );
await next(5);
await tap("#enter");
await loaded();
await next(32);
await shot("home");
await tap("#stage");
await tap("#difficulty button");
await tap("#stagePlay");
await loaded();
await tap("#intro");
await next(3);
await tap("#strike");
await next(5);
await shot("first");
assert.equal(await p.textContent("#damage"), "7%");
await next(12);
await tap("#strike");
await next(10);
await shot("second");
await tap("#pause");
await shot("moves");
await tap("#restart");
await next(3);
await tap("#jump");
await next(12);
await shot("hop");
await tap("#jump");
await next(11);
await tap("#jump");
await next(6);
await shot("recovery");
assert.match(await p.textContent("#callout"), /FLASH/);
await tap("#pause");
await tap("#restart");
await next(3);
await p.keyboard.down("a");
await next(53);
await p.keyboard.up("a");
await next(5);
await shot("edge");
assert.equal(await p.textContent("#callout"), "VUR · KALKAN · ZIPLA");
await p.keyboard.press("Space");
await next(11);
await shot("climb");
await tap("#pause");
await tap("#toHome");
await loaded();
await next(3);
await tap("#heroes");
await loaded();
await tap('[aria-label="FURY"]');
await loaded();
await tap("#ready");
await loaded();
await tap("#intro");
await next(3);
await p.keyboard.down("j");
await next(47);
await shot("fury-charge");
await p.keyboard.up("j");
await next(8);
await shot("fury-impact");
for (const [width, height] of [
  [844, 390],
  [915, 412],
  [960, 540],
  [667, 375],
]) {
  await p.setViewportSize({ width, height });
  await next(2);
  await tap("#pause");
  await next(2);
  const ok = await p.evaluate(() => {
    const m = document.querySelector("#pauseMenu"),
      t = document.querySelector("#trait");
    return [
      m.open,
      m.scrollHeight <= m.clientHeight + 1,
      t.getBoundingClientRect().bottom < m.getBoundingClientRect().bottom,
    ];
  });
  assert.deepEqual(ok, [true, true, true]);
  console.log(width, ok);
  if (width === 667) await shot("moves-mini");
  await tap("#resume");
}
console.log(errors);
assert.deepEqual(errors, []);
await b.close();
