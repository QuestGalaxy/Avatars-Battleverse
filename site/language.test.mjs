import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal"],
});
const url = process.env.URL || "http://127.0.0.1:5376/";
const expected = [
  "en",
  "tr",
  "pt-BR",
  "es",
  "ja",
  "ko",
  "id",
  "vi",
  "zh-Hans",
  "ru",
];
const errors = [];
mkdirSync("proof/site", { recursive: true });
try {
  const p = await b.newPage({ locale: "pt-PT", reducedMotion: "reduce" });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(15000);
  await p.goto(url);
  const lang = () => p.locator("html").getAttribute("lang");
  assert.equal(await lang(), "pt-BR");
  assert.equal(await p.locator("#language option").count(), 11);
  assert.equal(
    await p.locator("link[rel=icon]").getAttribute("href"),
    "assets/icon/icon.png",
  );
  await p.selectOption("#language", "tr");
  await p.reload();
  assert.equal(await lang(), "tr");
  await p.selectOption("#language", "auto");
  assert.equal(await lang(), "pt-BR");
  await p.locator(".cards button").nth(1).click();
  await p.locator(".arena-list button").last().click();
  await p.evaluate(() => scrollTo(0, 0));
  for (const width of [320, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    for (const tag of expected) {
      await p.selectOption("#language", tag.split("-")[0]);
      assert.equal(await lang(), tag);
      assert.equal(await p.locator("#name").textContent(), "fury");
      await p.evaluate(() => document.fonts.ready);
      const overflow = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            "html,header,.tools,.intro,.bio,.actions,button,h2,footer",
          ),
        ]
          .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.tagName + "." + e.className),
      );
      if (overflow.length) errors.push([width, tag, overflow]);
      if (tag === "tr" && [390, 1440].includes(width)) {
        await p.getByRole("button", { name: "Connect", exact: true }).waitFor();
        await p.screenshot({
          path: "proof/site/home-" + width + ".jpg",
          quality: 95,
        });
        await p.click("#language");
        await p.waitForTimeout(150);
        await p.screenshot({
          path: "proof/site/languages-" + width + ".jpg",
          quality: 95,
        });
        await p.keyboard.press("Escape");
      }
    }
  }
  const connect = p.getByRole("button", { name: "Connect", exact: true });
  const rect = await connect.boundingBox();
  assert(rect.x < 80 && rect.y > 650);
  await connect.click();
  await p.getByText("Connect Wallet", { exact: true }).first().waitFor();
  await p.screenshot({ path: "proof/site/connect.jpg" });
  await p.close();
  const fallback = await b.newPage({
    locale: "fr-FR",
    reducedMotion: "reduce",
  });
  await fallback.goto(url);
  await fallback.waitForSelector("#language option", { state: "attached" });
  assert.equal(await fallback.locator("html").getAttribute("lang"), "en");
  assert.deepEqual(errors, []);
  console.log(
    "10 languages, 5 viewport sizes, browser detection, manual preference, fallback, coin and Connect passed.",
  );
} finally {
  await b.close();
}
