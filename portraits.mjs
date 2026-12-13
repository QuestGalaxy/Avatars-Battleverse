import { chromium } from "playwright";
import sharp from "sharp";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--enable-gpu", "--use-angle=metal"],
});
const p = await b.newPage({ viewport: { width: 640, height: 640 } });
for (const hero of ["volt", "fury", "aero", "ion", "blaze"]) {
  await p.goto("http://localhost:5173/portrait.html?" + hero);
  await p.waitForSelector("[data-done]", { timeout: 4000 });
  const buf = await p.screenshot({ omitBackground: true });
  await sharp(buf)
    .resize(240)
    .webp({ quality: 94 })
    .toFile("public/" + hero + "-face.webp");
  if (hero === "volt")
    for (let size of [192, 512, 180, 640]) {
      let svg = Buffer.from(
        '<svg width="640" height="640" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="a"><stop stop-color="#00faff"/><stop offset=".54" stop-color="#1685ff"/><stop offset="1" stop-color="#151439"/></radialGradient></defs><rect width="640" height="640" fill="url(#a)"/></svg>',
      );
      const icon = await sharp(svg)
        .composite([
          {
            input: await sharp(buf)
              .resize(size === 640 ? 500 : 640)
              .png()
              .toBuffer(),
            gravity: "center",
          },
        ])
        .png()
        .toBuffer();
      await sharp(icon)
        .resize(Math.min(512, size))
        .png()
        .toFile("public/icon-" + (size === 640 ? "mask" : size) + ".png");
    }
}
await b.close();
