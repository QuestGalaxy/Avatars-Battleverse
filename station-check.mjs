import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const p = await b.newPage({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: "block",
});
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.message.slice(0, 200));
});
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 180));
});
p.setDefaultTimeout(18000);
const wait = (n) => p.waitForTimeout(n);
const path = "proof/station/";
fs.mkdirSync(path, { recursive: true });
const snap = (name) =>
  p.screenshot({ path: path + name + ".jpg", quality: 92 });
const url = process.env.URL || "http://127.0.0.1:5214/";
const dev = !process.env.URL;
try {
  if (dev)
    await p.route("**/src/main.ts*", async (r) => {
      const res = await r.fetch();
      await r.fulfill({
        response: res,
        body: (await res.text()).replace(
          "const q = new Brawl(s);",
          "const q = window.matchLab = new Brawl(s);",
        ),
      });
    });
  await p.addInitScript(() => {
    window.pads = Array.from({ length: 3 }, (_, index) => ({
      index,
      connected: true,
      id: "Xbox",
      mapping: "standard",
      axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
    }));
    Object.defineProperty(navigator, "getGamepads", {
      value: () => window.pads,
    });
  });
  const press = async (i, b) => {
    for (const val of [true, false]) {
      await p.evaluate(
        ([i, b, val]) => (window.pads[i].buttons[b].pressed = val),
        [i, b, val],
      );
      await wait(155);
    }
  };
  await p.goto(url);
  await p.click("#enter");
  await wait(900);
  await p.click("#settings");
  await p.click("#configure");
  await p.selectOption("#quality", "3");
  await snap("config");
  assert.equal(
    await p.evaluate(() => document.querySelector("#game").width),
    2160,
  );
  await p.click("#assign > div:first-child button:first-of-type");
  await p.keyboard.press("h");
  assert.equal(
    await p.innerText("#assign > div:first-child button:first-of-type"),
    "H",
  );

  await p.click("#stationDone");
  await p.click("#resume");
  await p.click("#brawl");
  await p.click('[name=count][value="8"]');
  await p.hover('[name=hero][value="1"]');
  await wait(700);
  await snap("setup");
  await p.click("#couch");
  for (let i = 0; i < 3; i++) await press(i, 0);
  await press(0, 15);
  assert.equal(await p.locator("#seats img").count(), 4);
  await snap("join");
  await press(2, 9);
  await p.waitForSelector("#board");
  await p.waitForSelector("#versus", { state: "hidden" });
  await wait(1250);
  assert.equal(await p.isVisible("#pad"), false);
  await p.keyboard.down("ArrowRight");
  await p.evaluate(() => {
    window.pads[0].axes[0] = -1;
    window.pads[1].axes[0] = 0.7;
    window.pads[2].axes[0] = -0.48;
  });
  await wait(200);
  if (dev) {
    const axes = await p.evaluate(() =>
      window.matchLab.fighters.slice(0, 4).map((f) => f.stick),
    );
    console.log("axes", axes);
    assert.ok(
      axes[0] === 1 && axes[1] === -1 && axes[2] > 0.5 && axes[3] < -0.25,
    );
  }
  await p.keyboard.up("ArrowRight");
  await press(1, 0);
  await snap("shared");
  await p.evaluate(() => (window.pads[1].connected = false));
  await p.waitForSelector("#pauseMenu");
  assert.ok(await p.isDisabled("#resume"));
  await p.evaluate(() => {
    window.pads[1].connected = true;
    window.pads.forEach((p) => (p.axes[0] = 0));
  });
  await wait(180);
  await press(1, 9);
  await p.waitForSelector("#pauseMenu", { state: "hidden" });
  if (dev) {
    await p.evaluate(() => {
      const q = window.matchLab;
      q.time = 0.001;
      q.fighters[2].lives = 5;
    });
    await p.waitForSelector("#outcome");
    console.log(await p.innerText("#score"));
    assert.match(await p.innerText("#score"), /P3/);
    await p.click("#again");
    await p.waitForSelector("#versus");
    await p.keyboard.press("Escape");
    await p.click("#toHome");
    await p.click("#brawl");
    await p.click("#couch");
    await press(0, 0);
    await p.selectOption("#partyMode", "cup");
    await p.selectOption("#partyCount", "2");
    await p.click("#partyStart");
    for (let round = 1; round <= 3; round++) {
      await p.waitForFunction(
        (n) =>
          window.matchLab.settings.party?.round === n &&
          window.matchLab.settings.party?.cup,
        round,
      );
      await p.evaluate(() => {
        const q = window.matchLab;
        q.countdown = 0;
        q.time = 0.001;
        q.cpu.lives = 4;
      });
      await p.waitForSelector("#outcome");
      assert.match(
        await p.innerText("#score"),
        round < 3 ? /P2 WINS/ : /P2 CHAMPION/,
      );
      if (round === 3) {
        await snap("champion");
        assert.equal(await p.innerText("#again"), "NEW CUP");
      }
      await p.click(round === 3 ? "#leave" : "#again");
    }
    await p.waitForSelector("#brawl");
  }
  assert.deepEqual(errors, []);
  console.log("PASS", url);
} finally {
  await snap("last");
  await b.close();
}
