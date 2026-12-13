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
  viewport: { width: 915, height: 412 },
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
try {
  await p.goto(url);
  await tap("#enter");
  await wait(600);
  await tap("#story");
  await tap("#depart");
  await tap("#fast");
  await p.waitForSelector("#pad");
  await wait(300);
  const c = await p.context().newCDPSession(p);
  const point = async (name, id, fx = 0.5, fy = 0.5) => {
    const { x, y, width, height } = await p.locator("#" + name).boundingBox();
    const pt = { x: x + width * fx, y: y + height * fy, id };
    assert(
      await p.evaluate(
        ({ pt, name }) =>
          !!document.elementFromPoint(pt.x, pt.y)?.closest("#" + name),
        { pt, name },
      ),
      name,
    );
    return pt;
  };
  const send = (type, ...touchPoints) =>
    c.send("Input.dispatchTouchEvent", { type: "touch" + type, touchPoints });
  const pad = await point("pad", 1, 0.8);
  const knob = () => p.locator("#pad b").evaluate((n) => n.style.transform);
  const before = await knob();
  await send("Start", pad);
  await wait(160);
  assert.notEqual(await knob(), before);
  await send("Start", pad, await point("jump", 2));
  await wait(300);
  await shot("touch");
  await send("End", pad);
  await send("Start", pad, await point("strike", 3));
  await wait(90);
  await send("End");
  await wait(120);
  await shot("touchHit");
  console.log(before, await knob());
  for (const n of ["guard", "special"]) {
    await point(n, 1);
    await tap("#" + n);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
