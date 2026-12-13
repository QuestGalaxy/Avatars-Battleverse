import { chromium } from "playwright";
import { bank } from "./src/baked.ts";
import sharp from "sharp";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e);
});
p.setDefaultTimeout(6000);
for (const [id, n] of ["volt", "fury", "aero", "ion", "blaze"].entries()) {
  await p.goto(
    (process.env.URL || "http://localhost:5173/") + "?inspect=1&hero=" + n,
  );
  await p.waitForSelector("#loading", { state: "detached" });
  const select = p.locator("select").first();
  const input = p.locator("input");
  assert.equal(await select.locator("option").count(), 117);
  const frames = [];
  for (const [i, [k, [start, hold, rows]]] of Object.entries(
    bank[id],
  ).entries()) {
    await select.selectOption({ index: i + 17 });
    await p.waitForTimeout(34);
    await input.fill(String(start || Math.floor(rows.length * 0.31)));
    await p.waitForTimeout(38);
    if (start) {
      const buf = await p.screenshot({
        clip: { x: 246, y: 0, width: 596, height: 454 },
      });
      frames.push({
        input: await sharp(buf).resize(285).png().toBuffer(),
        left: (i % 4) * 285,
        top: Math.floor(i / 4) * 218,
      });
    }
  }
  await sharp({
    create: { width: 1140, height: 1744, channels: 3, background: "#111" },
  })
    .composite(frames)
    .jpeg({ quality: 92 })
    .toFile("proof/v40/" + n + "-attacks.jpg");
  console.log(n, "passed");
}
await b.close();
assert.deepEqual(errors, []);
