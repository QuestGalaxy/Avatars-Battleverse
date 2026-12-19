// Generate the far skyline once. Rooftops, fighters and foreground towers stay 3D.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage();
  const image = await page.evaluate(() => {
    const W = 2560,
      H = 1440,
      canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext("2d");
    let seed = 54874;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const fill = (x, y, w, h, col) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    const fog = (x, y, w, h, col, amount) => {
      c.save();
      c.translate(x, y);
      c.scale(w, h);
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = amount;
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, col);
      g.addColorStop(0.44, col + "70");
      g.addColorStop(1, col + "00");
      fill(-1, -1, 2, 2, g);
      c.restore();
    };
    const glow = (x, y, color, r) => {
      fog(x, y, r * 4, r * 4, color, 0.26);
      fog(x, y, r * 1.5, r * 1.5, color, 0.78);
      fog(x, y, r * 4, 1.9, color, 0.64);
      fill(x - 1.8, y - 2, 3.6, 4, "#ffffff");
    };
    fill(0, 0, W, H, "#090722");
    fog(W / 2, 716, 2400, 907, "#46207c", 0.8);
    for (let i = 0; i < 200; i++)
      fog(
        random() * W,
        260 + random() * 940,
        20 + random() * 220,
        140 + random() * 400,
        random() > 0.45 ? "#590cb7" : "#113bc3",
        random() * 0.09,
      );
    for (let i = 0; i < 2300; i++)
      fill(
        random() * W,
        random() * H,
        1 + random() * 2,
        1 + random() * 2,
        "#d4c7ff57",
      );
    for (let k = 0; k < 4; k++) {
      const scale = 0.38 + 0.32 * k;
      for (let i = -40; i < W + 100;) {
        const w = (random() * 73 + 32) * scale;
        const x = i,
          y =
            282 +
            k * 228 +
            random() * 347 -
            100 * Math.sin(i * 0.006) +
            (i > 900 && i < 1600 ? 59 : 0);
        const col = ["#01dfff", "#ff128a", "#742aff", "#ff953a", "#bf32ff"][
          Math.floor(random() * 5)
        ];
        const face = ["#22115a", "#160e46", "#100c32", "#0c0a25"][k];
        const edge = x + w * 0.72;
        fill(x, y, w, H, face);
        fill(edge, y, w * 0.28, H, "#07072780");
        fill(x + w * 0.19, y - w * 0.2, w * 0.62, w * 0.2, face);
        fill(x, y, w, 2, col + "77");
        if (random() > 0.49) {
          let mast = 20 + random() * 118;
          fill(x + w * 0.45, y - mast, 2, mast, face);
          glow(x + w * 0.45, y - mast, col, 6 * scale);
        }
        const size = Math.max(3, scale * 6);
        for (let j = y + 10; j < Math.min(H, y + 552); j += size * 1.6)
          for (let a = x + 5; a < edge - 4; a += size * 1.3)
            if (random() > 0.48)
              fill(
                a,
                j,
                size * 0.71,
                size * 0.4,
                random() > 0.84
                  ? "#ffd57eb5"
                  : col + (random() > 0.5 ? "83" : "33"),
              );
        if (random() > 0.45) {
          const length = 70 + random() * 176;
          fill(edge + 3, y + 4, 3 * scale, length, col);
          fog(edge, y + length * 0.5, 29 * scale, length, col, 0.25);
          for (let j = 0; j < 6; j++) fill(x, y + 9 * j, w * 0.68, 1.5, col);
        }
        if (random() > 0.53) glow(edge, y, col, 9 * scale);
        i += w + 2 + random() * 22;
      }
      for (let j = 0; j < 43; j++)
        fog(
          random() * W,
          565 + 230 * k + random() * 217,
          150 + random() * 390,
          76 + random() * 166,
          j % 3 ? "#630ac9" : "#f71286",
          0.045 + random() * 0.105,
        );
    }
    for (let i = 0; i < 86; i++) {
      const x = random() * W,
        y = random() * H,
        col = i % 2 ? "#fd2ec4" : "#32acff";
      fill(x, y, random() * 25 + 9, 1.2, col + "88");
      fog(x, y, 32, 4, col, 0.28);
    }
    return canvas.toDataURL("image/webp", 0.92);
  });
  await writeFile(
    new URL("../public/night-city.webp", import.meta.url),
    Buffer.from(image.split(",")[1], "base64"),
  );
} finally {
  await browser.close();
}
