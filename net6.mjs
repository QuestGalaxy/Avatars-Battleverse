import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const errors = [];
async function client() {
  const p = await browser.newPage({
    viewport: { width: 915, height: 412 },
    hasTouch: true,
    isMobile: true,
  });
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e.message);
  });
  p.setDefaultTimeout(14000);
  await p.goto(process.env.URL || "http://127.0.0.1:5110/");
  await p.tap("#enter");
  await p.waitForTimeout(800);
  await p.tap("#brawl");
  await p.tap('[name=count][value="2"]');
  await p.tap("#wire");
  await p.waitForFunction(
    () =>
      document.querySelector("#networkStatus").textContent === "Server ready",
  );
  return p;
}
try {
  const a = await client(),
    b = await client();
  await a.tap("#hostRoom");
  await a.waitForFunction(() =>
    document.querySelector("#networkStatus").textContent.includes("1 / 2"),
  );
  const code = (await a.textContent("#networkStatus")).split(" ")[0];
  await b.fill("#invite", code);
  await b.tap("#joinRoom");
  await Promise.all([a.waitForSelector("#board"), b.waitForSelector("#board")]);
  await a.waitForTimeout(3200);
  await a.keyboard.down("d");
  await a.waitForTimeout(530);
  await a.keyboard.up("d");
  for (let i = 0; i < 5; i++) {
    await a.tap("#strike");
    await a.waitForTimeout(220);
  }
  await a.waitForTimeout(420);
  for (const [i, p] of [a, b].entries()) {
    await p.screenshot({ path: "proof/v6/online" + i + ".jpg" });
    const scores = await p.locator("#board b").allTextContents();
    console.log(i, scores);
    assert.ok(scores.some((n) => parseInt(n) > 0));
  }
  assert.deepEqual(
    await a.locator("#board b").allTextContents(),
    await b.locator("#board b").allTextContents(),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
