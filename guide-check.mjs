import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const url = process.env.URL || "http://127.0.0.1:5214/";
const errors = [];
fs.mkdirSync("proof/guide", { recursive: true });
try {
  for (const [width, height, touch] of [
    [1440, 900, false],
    [1024, 768, true],
    [844, 390, true],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(13000);
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    const act = (s) => (touch ? p.tap(s) : p.click(s));
    const wait = (n) => p.waitForTimeout(n);
    const shot = (name) =>
      p.screenshot({
        path: "proof/guide/" + width + name + ".jpg",
        quality: 92,
      });
    await p.addInitScript(() => {
      localStorage.setItem(
        "station-v1",
        JSON.stringify({
          keys: [
            "Space",
            "KeyJ",
            "KeyK",
            "KeyL",
            "KeyT",
            "KeyA",
            "KeyD",
            "KeyW",
            "KeyS",
          ],
          volume: 75,
        }),
      );
      window.pad = {
        index: 0,
        id: "DualSense",
        mapping: "standard",
        connected: true,
        axes: [0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      };
      Object.defineProperty(navigator, "getGamepads", {
        value: () => [window.pad],
      });
    });
    await p.goto(url);
    await act("#enter");
    await wait(850);
    await shot("home");
    await act("#openGuide");
    await wait(170);
    await shot("guide");
    console.log(
      width,
      await p
        .locator("#guide")
        .evaluate((e) => [
          e.clientHeight,
          e.scrollHeight,
          e.clientWidth,
          e.scrollWidth,
        ]),
    );
    if (!touch)
      assert.deepEqual(await p.locator("#actionKeys kbd").allTextContents(), [
        "Q",
        "W",
        "E",
        "A",
        "S",
        "D",
      ]);
    await act("#closeGuide");
    if (touch) {
      await p.close();
      continue;
    }
    await p.keyboard.press("F1");
    await p.click("#editKeys");
    assert.equal(await p.inputValue("#volume"), "75");
    await p.click("#assign > div:first-child button:first-of-type");
    await p.keyboard.press("h");
    await p.click("#stationDone");
    assert.equal(await p.innerText('#moveKeys [data-bind="0"]'), "H");
    await p.click("#editKeys");
    await p.click("#resetKeys");
    await p.click("#stationDone");
    assert.equal(await p.innerText("#moveKeys div kbd"), "↑");
    assert.deepEqual(await p.locator("#actionKeys kbd").allTextContents(), [
      "Q",
      "W",
      "E",
      "A",
      "S",
      "D",
    ]);
    await p.keyboard.press("F1");
    await p.click("#brawl");
    await p.click('[name=count][value="2"]');
    await p.click('[name=hero][value="1"]');
    await p.click("#launch");
    await p.waitForSelector("#versus");
    await shot("versus");
    await p.waitForSelector("#coach");
    await p.keyboard.down("ArrowLeft");
    await wait(250);
    await shot("move");
    assert.ok(await p.isVisible("#keyStrip .lit"));
    await p.keyboard.up("ArrowLeft");
    for (const [i, key] of ["ArrowUp", "a", "d", "s"].entries()) {
      console.log("step", await p.innerText("#taskText"));
      if (i === 1) await wait(750);
      if (i === 2) await wait(500);
      if (i === 3) await p.keyboard.down("w");
      await p.keyboard.down(key);
      await wait(165);
      await p.keyboard.up(key);
      await wait(120);
    }
    await p.keyboard.up("w");
    console.log(await p.innerText("#taskText"));
    assert.equal(
      await p.evaluate(() => localStorage.getItem("battleverse-first-steps")),
      "5",
    );
    await shot("progress");
    await p.keyboard.press("F1");
    await p.waitForSelector("#guide");
    await shot("paused");
    assert.match(await p.innerText("#moveList"), /GIANT THROW/);
    await p.keyboard.press("Escape");
    await p.waitForSelector("#guide", { state: "hidden" });
    for (const [id, expected] of [
      ["DualSense", "×"],
      ["Xbox", "A"],
    ]) {
      await p.evaluate((id) => {
        window.pad.id = id;
        window.pad.buttons[8].pressed = true;
      }, id);
      await p.waitForSelector("#guide");
      await p.evaluate(() => (window.pad.buttons[8].pressed = false));
      await wait(170);
      assert.equal(
        await p.innerText("#actionKeys kbd:first-child >> nth=0"),
        expected,
      );
      await shot(id);
      await p.keyboard.press("Escape");
      await wait(100);
    }
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
