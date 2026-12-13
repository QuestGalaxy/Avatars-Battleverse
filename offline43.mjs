import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launchPersistentContext("", {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const p = await b.newPage();
const url = process.env.URL || "http://localhost:4173/";
p.setDefaultTimeout(10000);
p.on("pageerror", console.error).on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
const cdp = await p.context().newCDPSession(p);
await p.goto(url);
await p.waitForSelector("#enter");
const shot = async (name) => {
  await p.waitForTimeout(360);
  await p.screenshot({ path: "proof/v43/" + name + ".png" });
};
await p.setViewportSize({ width: 844, height: 390 });
await p.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, {
  timeout: 60000,
});
await p.context().setOffline(true);
await p.reload();
await p.tap("#enter");
await p.tap("#brawl");
await p.tap('[name=rules][value="1"]');
await p.tap('[name=count][value="8"]');
await p.tap('[name=arena][value="3"]');
await p.tap("#launch");
await p.waitForSelector("#board");
await p.waitForTimeout(2570);
assert.equal(await p.locator("#board div").count(), 8);
await p.tap("#jump");
await p.waitForTimeout(130);
await p.tap("#strike");
await shot("offlineTeam");
await p.tap("#pause");
await p.tap("#toHome");
await p.tap("#story");
await p.tap("#depart");
await p.tap("#fast");
await p.waitForSelector("#goal");
console.log("8 offline, then story OK");
await b.close();
