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
  p.screenshot({ path: "proof/combat/" + name + ".png" });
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
await shot("mode");
await tap("#stageClose");
for (const name of ["VOLT", "FURY", "AERO", "ION", "BLAZE"]) {
  await tap("#heroes");
  await loaded();
  await tap('[aria-label="' + name + '"]');
  await loaded();
  await next(20);
  await shot("select-" + name);
  if (name === "VOLT") {
    await tap("#ready");
    await loaded();
    await tap("#intro");
    await next(4);
    await shot("duel");
    await tap("#special");
    await next(5);
    assert(!(await p.isVisible("#skipMovie")));
    await tap("#pause");
    await shot("guide");
    await tap("#toHome");
    await loaded();
    await next(3);
    await tap("#heroes");
    await loaded();
    await next(6);
  }
  await tap("#showUltimate");
  await loaded();
  await next(43);
  await shot(name);
  if (await p.isVisible("#skipMovie")) {
    await tap("#skipMovie");
    await next(2);
  }
  console.log(name, await p.textContent("#damage"));
  if (name === "BLAZE") break;
  await tap("#pause");
  await tap("#toHome");
  await loaded();
  await next(3);
}
await tap("#pause");
await tap("#restart");
await next(2);
await p.keyboard.down("l");
await next(10);
await shot("guard");
await p.keyboard.up("l");
await tap("#strike");
await next(6);
await shot("contact");
await next(10);
await tap("#strike");
await next(15);
await tap("#strike");
await next(14);
await shot("combo");
for (let i = 0; i < 38; i++) {
  if (await p.isVisible("#skipMovie")) {
    await tap("#skipMovie");
    await next(2);
  }
  await p.keyboard.up("a");
  await p.keyboard.down("a");
  await next(54);
  if (await p.evaluate(() => !document.querySelector("#outcome").hidden)) break;
}
await p.keyboard.up("a");
await shot("loss");
console.log(await p.textContent("#score"), errors);
assert.equal(await p.textContent("#score"), "DEFEAT");
await tap("#again");
await next(4);
assert.equal(await p.textContent("#energy"), "0%");
await tap("#pause");
await tap("#toHome");
await loaded();
await next(3);
await tap("#stage");
await tap("#difficulty button:first-child");
await tap("#stagePlay");
await loaded();
await tap("#intro");
await next(85);
await shot("enemy-hit");
for (let turn = 0; turn < 570; turn++) {
  if (await p.isVisible("#skipMovie")) {
    await tap("#skipMovie");
    await next(2);
  }
  if (turn % 17 === 0) await p.keyboard.press("k");
  else await p.keyboard.press("j");
  await next(14);
  if (await p.evaluate(() => !document.querySelector("#outcome").hidden)) break;
}
await shot("outcome");
assert(await p.isVisible("#outcome"));
console.log("active player", await p.textContent("#score"));
assert.deepEqual(errors, []);
await b.close();
