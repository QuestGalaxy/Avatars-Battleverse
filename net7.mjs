import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const errors = [];
async function client(code) {
  const p = await browser.newPage({
    viewport: { width: 915, height: 412 },
    hasTouch: true,
    isMobile: true,
  });
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e.message);
  });
  await p.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args);
        window.ws = this;
        this.addEventListener("message", (e) => {
          if (JSON.parse(e.data).data?.cargo?.length) window.cargo = true;
          if (JSON.parse(e.data).type === "resumed") window.didResume = true;
        });
      }
    };
  });
  p.setDefaultTimeout(30000);
  const url = new URL(process.env.URL || "http://127.0.0.1:5110/");
  if (code) url.searchParams.set("room", code);
  await p.goto(url.href);
  await p.tap("#enter");
  await p.waitForTimeout(800);
  if (!code) {
    await p.tap("#brawl");
    await p.tap('[name=count][value="2"]');
    if (process.env.ROOFTOP) await p.tap('[name=arena][value="5"]');
    await p.tap("#wire");
  }
  await p.waitForFunction(
    () =>
      document.querySelector("#networkStatus").textContent === "Server ready",
  );
  return p;
}
try {
  const a = await client();
  await a.tap("#hostRoom");
  await a.waitForFunction(() =>
    document.querySelector("#networkStatus").textContent.includes("1 / 2"),
  );
  const code = (await a.textContent("#networkStatus")).split(" ")[0];
  const b = await client(code);
  assert.equal(await b.inputValue("#invite"), code);
  await b.tap("#joinRoom");
  await Promise.all([a.waitForSelector("#board"), b.waitForSelector("#board")]);
  await a.waitForTimeout(3200);
  if (process.env.ROOFTOP) assert.ok(await a.evaluate(() => window.cargo));
  await a.keyboard.down("ArrowRight");
  await a.waitForTimeout(530);
  await a.keyboard.up("ArrowRight");
  for (let i = 0; i < 5; i++) {
    await a.keyboard.press("a");
    await a.waitForTimeout(220);
  }
  await a.waitForTimeout(420);
  await a.evaluate(() => window.ws.close(4000));
  await a.waitForFunction(() => window.didResume);
  await a.waitForTimeout(500);
  for (const [i, p] of [a, b].entries()) {
    await p.screenshot({ path: "proof/v7/online" + i + ".jpg" });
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
