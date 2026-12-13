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
await shot("portrait");
await p.tap("#rotate");
await p.waitForFunction(() => document.fullscreenElement !== null);
await p.setViewportSize({ width: 960, height: 540 });
await shot("wide-splash");
await p.tap("#enter");
await shot("wide-home");
await p.tap("#heroes");
await shot("wide-select");
for (const name of ["FURY", "AERO", "ION", "BLAZE", "VOLT"]) {
  await p.tap('[aria-label="' + name + '"]');
  await p
    .locator(".heroTitle span")
    .getByText(name, { exact: true })
    .or(p.locator(".heroTitle span", { hasText: name }))
    .first()
    .waitFor();
  await p.waitForTimeout(80);
}
await p.tap("#back");
await p.tap("#settings");
await p.tap("#resume");
await p.tap("#stage");
await p.tap("#stagePlay");
await p.tap("#intro");
await p.waitForSelector("main");
await p.tap("#pause");
await p.waitForTimeout(270);
await p.screenshot({ path: "proof/v43/help.png" });

await p.tap("#toHome");
await p.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, {
  timeout: 45000,
});
const man = await cdp.send("Page.getAppManifest");
console.log(
  "manifest",
  man.errors,
  JSON.parse(man.data).display,
  JSON.parse(man.data).orientation,
  await cdp.send("Page.getInstallabilityErrors"),
);
assert.equal(JSON.parse(man.data).display, "fullscreen");
assert.deepEqual(
  (await cdp.send("Page.getInstallabilityErrors")).installabilityErrors,
  [],
);
await p.context().setOffline(true);
await p.reload();
await p.waitForSelector("#enter");
await p.tap("#enter");
await p.tap("#heroes");
await p.tap('[aria-label="AERO"]');
await p.waitForSelector('[aria-label="AERO"][aria-pressed="true"]');
await p.tap("#ready");
await p.tap("#intro");
await p.tap("#strike");
await p.waitForTimeout(290);
assert.equal(await p.textContent("#damage"), "8%");
await p.screenshot({ path: "proof/v43/offline-touch.png" });
console.log("offline game OK");
await p.tap("#pause");
await p.tap("#toHome");
await p.tap("#story");
await p.tap("#depart");
await p.tap("#fast");
await p.tap('#jump');
await p.waitForTimeout(180);
await p.screenshot({ path: "proof/v43/offline.jpg" });
assert.ok(await p.isVisible("#goal"));
console.log("Offline story OK");
await b.close();
