import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.env.URL || "http://localhost:5173/";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const errors = [];
const p = await b.newPage({
  viewport: { width: 960, height: 442 },
  isMobile: true,
  hasTouch: true,
});
p.setDefaultTimeout(10000);
p.on("pageerror", (e) => console.error(e.message) || errors.push(e.message)).on(
  "console",
  (m) => {
    if (m.type() === "error") errors.push(m.text());
  },
);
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
await p.goto(url + "?review=1");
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
  p.screenshot({ path: "proof/v29/" + name + ".png" });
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
import fs from "node:fs";
await tap("#enter");
await loaded();
await next(24);
const report = [];
try {
  for (const [h, hero] of ["VOLT", "FURY", "AERO", "ION", "BLAZE"].entries()) {
    await tap("#heroes");
    await loaded();
    await tap('[aria-label="' + hero + '"]');
    await loaded();
    await next(20);
    await shot("class" + h);
    await tap("#learn");
    await loaded();
    await next(5);
    assert(await p.isVisible("#lab"));
    for (let i = 0; i < 4; i++) {
      if (i) await tap("#drill");
      await tap("#showLink");
      const frames = await p.evaluate(() => {
        const rows = [];
        for (let n = 0; n < 182; n++) {
          window.next(1);
          const a = window.review.actors[0];
          const gap = Math.min(
            ...a.bones.map(([x, y]) => Math.hypot(x - a.ix, y - a.iy)),
          );
          rows.push([
            n,
            a.action,
            a.frame,
            a.hits,
            a.flash,
            gap,
            window.review.actors[1].damage,
          ]);
          if (a.hits === 3) break;
        }
        return rows;
      });
      const hits = frames.filter((r, n) => r[3] > (frames[n - 1]?.[3] || 0));
      console.log(
        hero,
        i,
        hits.map((h) => h[1]),
        hits.at(-1)?.[6],
      );
      report.push({ hero, i, hits, frames });
      await shot("school" + h + "-" + i);
      assert.equal(hits.length, 3);
      assert.equal(
        hits[2][1],
        ["linkPulse", "linkSky", "linkFloor", "linkRush"][i],
      );
      assert(hits.every((r) => r[5] < 0.01));
      await next(211 - frames.length);
      assert.equal(await p.textContent("#showLink"), "▶ Watch");
      assert.equal(
        await p.evaluate((h) => localStorage.getItem("links28." + h), h),
        null,
      );
    }
    await tap("#pause");
    await tap("#toHome");
    await loaded();
    await next(12);
  }
  assert.deepEqual(errors, []);
} finally {
  fs.writeFileSync("proof/v29/school.json", JSON.stringify(report));
  await b.close();
}
