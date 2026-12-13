import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const url = process.env.URL || "http://127.0.0.1:5216/";
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const errors = [];
fs.mkdirSync("proof/seven", { recursive: true });
try {
  const players = await Promise.all(
    [0, 1].map(async (i) => {
      const p = await browser.newPage({
        hasTouch: true,
        isMobile: true,
        viewport: { width: 915, height: 412 },
        reducedMotion: i ? "reduce" : "no-preference",
      });
      p.setDefaultTimeout(22000);
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(url);
      await p.tap("#enter");
      await p.waitForTimeout(850);
      await p.tap("#brawl");
      await p.tap('[name=count][value="2"]');
      await p.tap('[name=hero][value="2"]');
      await p.tap("#wire");
      await p.waitForFunction(() =>
        document.querySelector("#networkStatus").textContent.includes("ready"),
      );
      return p;
    }),
  );
  const [host, join] = players;
  await host.tap("#hostRoom");
  await host.waitForSelector("#shareRoom");
  const code = (await host.textContent("#networkStatus")).match(
    /[0-9A-F]{8}/,
  )[0];
  await join.fill("#invite", code);
  await join.tap("#joinRoom");
  await Promise.all(
    players.map(async (p, i) => {
      await p.waitForSelector("#board");
      await p.waitForSelector("#versus", { state: "hidden" });
      await p.waitForTimeout(2600);
      await p.tap("#jump");
      await p.tap("#strike");
      await p.waitForTimeout(350);
      assert.equal(await p.locator("#board div").count(), 2);
      assert.equal(
        await p.locator('#board img[src="/aero-face.webp"]').count(),
        2,
      );
      await p.screenshot({
        path: "proof/seven/room-" + i + ".jpg",
        quality: 95,
      });
    }),
  );
  console.log("Online private mirror duel", errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
