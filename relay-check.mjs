import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--enable-gpu", "--use-angle=metal"],
});
const dir = "proof/relay/";
fs.mkdirSync(dir, { recursive: true });
try {
  const viewport = { width: 844, height: 390 };
  const p = await b.newPage({
    viewport,
    hasTouch: true,
    isMobile: true,
    serviceWorkers: "block",
    recordVideo: { size: viewport, dir },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  const wait = (n) => p.waitForTimeout(n);
  const shot = (name) =>
    p.screenshot({ path: dir + name + ".jpg", quality: 92 });
  const boss = process.argv.includes("--regent");
  if (boss)
    await p.addInitScript(() =>
      localStorage.setItem(
        "battleverse.kingdom.1",
        JSON.stringify({ part: 3, checkpoint: 180, beacons: [], wins: 0 }),
      ),
    );
  await p.goto(
    new URL("?kingdom", process.env.URL || "http://localhost:5378/").href,
  );
  await p.tap("#play:enabled");
  if (boss) {
    await p.waitForSelector("#bars");
    await p.keyboard.down("ArrowRight");
    await p.tap("#skip");
    await p.waitForSelector("#bars");
    await wait(1030);
    await p.keyboard.down("a");
    await p.waitForSelector("#tag.link", { timeout: 4800 });
    await p.tap("#tag");
    await p.waitForSelector("#ult.twin", { timeout: 10000 });
    await p.keyboard.up("a");
    await p.keyboard.up("ArrowRight");
    await wait(780);
    await p.tap("#ult");
    await wait(225);
    await shot("duet");
    await wait(240);
    await shot("burst");
    await wait(1250);
    assert(
      !(await p
        .locator("#ult")
        .evaluate((e) => e.classList.contains("charged"))),
    );
  } else {
    await p.tap("#skip");
    await p.waitForSelector("#bars");
    await p.keyboard.down("ArrowRight");
    await wait(2660);
    await p.keyboard.up("ArrowRight");
    await p.tap("#lift");
    await wait(102);
    await p.tap("#tag");
    await p.waitForFunction(
      () => document.querySelector("#actor").textContent === "FURY",
      null,
      { timeout: 1800 },
    );
    await wait(155);
    await shot("dive");
    await wait(320);
    await shot("impact");
    console.log(await p.innerText("#chain"), await p.innerText("#moveName"));
    await wait(1400);
    await p.keyboard.press("r");
    await p.waitForFunction(
      () => document.querySelector("#actor").textContent === "VOLT",
      null,
      { timeout: 1800 },
    );
    await wait(90);
    await shot("return");
    await wait(500);
    await shot("idle");
  }
  assert.deepEqual(errors, []);
  const video = p.video();
  await p.close();
  await video.saveAs(dir + (boss ? "duet.webm" : "relay.webm"));
  await video.delete();
  console.log("Touch and keyboard relay passed");
} finally {
  await b.close();
}
