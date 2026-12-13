import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const dir = "proof/seven/";
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const errors = [];
try {
  const p = await b.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 915, height: 412 },
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  const shot = async (name) =>
    p.screenshot({ path: dir + name + ".jpg", quality: 95 });
  await p.route("**/src/main.ts*", async (r) => {
    const res = await r.fetch();
    const body = (await res.text()).replace(
      "const q = new Brawl(s);",
      "const q = window.matchLab = new Brawl(s);",
    );
    await r.fulfill({ response: res, body });
  });
  await p.goto("http://127.0.0.1:5214/");
  await p.tap("#enter");
  await p.waitForTimeout(850);
  await p.tap("#brawl");
  await p.tap("#collection");
  await p.waitForTimeout(250);
  await shot("career");
  assert.equal(await p.locator("#career .missions div").count(), 3);
  await p.keyboard.press("Escape");
  await p.tap('[name=count][value="2"]');
  await p.tap("#launch");
  await p.waitForFunction(() => window.matchLab?.countdown === 0);
  await p.waitForTimeout(980);
  await p.evaluate(() => {
    const q = window.matchLab;
    q.cpu.lives = 1;
    q.lastHit.set(q.cpu, { at: q.elapsed, by: 0 });
    q.cpu.y = -90;
  });
  await p.waitForSelector("#replay");
  await p.waitForTimeout(540);
  await shot("replay");
  await p.waitForSelector("#highlightReplay");
  await shot("score");
  const xp = () =>
    p.evaluate(() => localStorage.getItem("battleverse-career-1"));
  const before = await xp();
  await p.tap("#highlightReplay");
  await p.waitForSelector("#replay");
  await p.tap("#replay");
  await p.waitForSelector("#again");
  assert.equal(before, await xp());
  await p.tap("#leave");
  await p.tap("#stage");
  await p.tap("#labStart");
  await p.tap("#showLink");
  await p.waitForTimeout(730);
  await shot("training");
  await p.tap("#showLink");
  console.log("Mastery, highlight replay, XP and demo passed", errors);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
