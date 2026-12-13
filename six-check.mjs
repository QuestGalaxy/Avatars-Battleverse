import { chromium } from "playwright";
import { bank } from "./src/baked.ts";
import fs from "node:fs";
import assert from "node:assert/strict";
const dir = process.env.SHOTS || "proof/six/";
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const p = await b.newPage({ viewport: { width: 680, height: 388 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
try {
  const html = [];
  for (const [id, name] of ["volt", "fury", "aero", "ion", "blaze"].entries()) {
    await p.goto(
      (process.env.URL || "http://127.0.0.1:5199/") + "?inspect=1&hero=" + name,
    );
    await p.waitForSelector("aside select");
    await p.waitForTimeout(700);
    const [first, n, rows] = bank[id].smash;
    await p.selectOption("aside select:first-child", {
      label: "Blender · smash",
    });
    await p.waitForTimeout(100);
    await p.addStyleTag({ content: "aside{visibility:hidden}" });
    for (const frame of [
      first - 2,
      first - 1,
      first,
      first + n - 1,
      first + n + 3,
      rows.length - 2,
    ]) {
      await p.evaluate(async (frame) => {
        const input = document.querySelector("aside input");
        input.value = String(frame);
        input.dispatchEvent(new Event("input"));
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      }, frame);
      const data = await p.screenshot({
        type: "jpeg",
        quality: 95,
        clip: { x: 164, y: 0, width: 460, height: 388 },
      });
      html.push(
        '<div><img src="data:image/jpeg;base64,' +
          data.toString("base64") +
          '"><span>' +
          name.toUpperCase() +
          " · F" +
          frame +
          "</span></div>",
      );
    }
  }
  assert.deepEqual(errors, []);
  await p.setViewportSize({ width: 1380, height: 440 });
  await p.setContent(
    "<style>body{margin:0;background:#0a1130;color:white;font:italic bold 13px system-ui;display:grid;grid-template-columns:repeat(6,1fr)}img{width:100%}span{display:block;text-align:center}</style>" +
      html.join(""),
  );
  await p.screenshot({ path: dir + "poses.jpg", fullPage: true, quality: 95 });
} finally {
  await b.close();
}
