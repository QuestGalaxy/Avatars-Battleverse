import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import { fresh, key } from "./src/saga.ts";
const url = process.env.URL || fs.readFileSync("proof/url.txt", "utf8");
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const p = await b.newPage({
  viewport: { width: 667, height: 375 },
  locale: "tr-TR",
  hasTouch: true,
  isMobile: true,
});
p.setDefaultTimeout(6500);
const errors = [];
p.on("pageerror", (e) => {
  if (errors.length < 3) console.error(e);
  errors.push(e.message);
}).on("console", (m) => {
  if (m.type() === "error") console.error(m.text().slice(0, 220));
});
const wait = (n) => p.waitForTimeout(n);
const shot = async (n) => {
  await wait(155);
  await p.screenshot({ path: "proof/v42/" + n + ".jpg", quality: 93 });
};
const tap = async (n) => {
  await p.tap(n);
  await wait(90);
};
async function verify(name, selector, expected) {
  const visible = await p.locator(selector).innerText();
  assert.match(visible, expected);
  const text = await p.evaluate(
    () =>
      document.body.innerText +
      Array.from(
        document.querySelectorAll("[aria-label]"),
        (e) => e.ariaLabel,
      ).join(" "),
  );
  assert.doesNotMatch(text, /[ğüşıöçĞÜŞİÖÇ]/);
  await shot("en-" + name);
}
try {
  await p.goto(url);
  assert.equal(await p.locator("html").getAttribute("lang"), "en");
  assert.equal(
    await p.evaluate(
      async () => (await (await fetch("/app.webmanifest")).json()).lang,
    ),
    "en",
  );
  await tap("#enter");
  await wait(550);
  await verify("home", "#home", /STORY/);
  await tap("#heroes");
  await verify("select", "#selectHero", /CHOOSE HERO/);
  await tap("#back");
  await tap("#stage");
  await verify("arena", "#arenaInfo", /Combo School/);
  await tap("#stageClose");
  await tap("#settings");
  await verify("settings", "#pauseMenu", /Sound/);
  await tap("#resume");
  await tap("#story");
  await verify("map", "#atlas", /WORLD MAP/);
  await tap('[data-node="9"]');
  await verify("lock", "#atlas", /LOCKED/);
  await tap('[data-node="0"]');
  await tap('[data-tab="3"]');
  await verify("journal", "#atlas", /Watch intro/);
  await tap('[data-tab="0"]');
  await tap("#depart");
  await p.waitForSelector("#fast");
  await wait(300);
  await verify("intro", "#line", /Heart Core/);
  await tap("#fast");
  await verify("field", "#goal", /Head to the gate/);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
