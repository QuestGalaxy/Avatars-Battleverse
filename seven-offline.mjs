import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
try {
  const p = await b.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 915, height: 412 },
  });
  const failures = [];
  p.on("pageerror", (e) => failures.push(e.message));
  p.setDefaultTimeout(60000);
  const url = process.env.URL || "http://127.0.0.1:5216/";
  await p.goto(url);
  await p.waitForSelector("#enter");
  await p.waitForFunction(() => navigator.serviceWorker.controller, undefined, {
    timeout: 150000,
  });
  const count = await p.evaluate(async () => {
    const names = (await caches.keys()).filter((k) =>
      k.startsWith("battleverse-"),
    );
    return (await (await caches.open(names[0])).keys()).length;
  });
  console.log("Offline cache", count);
  assert.ok(count > 50);
  await p.context().setOffline(true);
  await p.reload();
  await p.tap("#enter");
  await p.waitForTimeout(850);
  await p.tap("#brawl");
  await p.tap('[name=count][value="8"]');
  await p.tap("#launch");
  await p.waitForSelector("#board");
  await p.waitForSelector("#versus", { state: "hidden" });
  assert.equal(await p.locator("#board div").count(), 8);
  await p.tap("#jump");
  await p.tap("#strike");
  assert.deepEqual(failures, []);
  console.log("Offline eight-fighter Battle passed");
} finally {
  await b.close();
}
