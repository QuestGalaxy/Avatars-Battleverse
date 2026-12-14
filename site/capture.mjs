// Render clean, HUD-free scenes with the game's own camera, FX and Blender pose tracks.
// Start Vite on port 5377 before running this optional media regeneration step.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--enable-gpu", "--use-angle=metal"],
});
const dir = "proof/site/frames/";
mkdirSync(dir, { recursive: true });
try {
  for (let i = 0; i < 5; i++) {
    const p = await b.newPage({
      viewport: { width: 1760, height: 900 },
      reducedMotion: "no-preference",
    });
    p.on("pageerror", (e) => console.log(e.message));
    await p.route("**/studio", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: `<style>body{margin:0}canvas,#sky{position:fixed;inset:0;width:100%;height:100%}#sky{background:url(/sky.webp) center/cover}button{display:none}</style><div id="sky"></div><canvas id="game"></canvas><canvas id="fx"></canvas><button id="skipMovie"><strong></strong></button>`,
      }),
    );
    await p.goto("http://127.0.0.1:5377/studio");
    await p.evaluate(async (id) => {
      const { app, load, resize } = await import("/src/render.ts");
      const { rig } = await import("/src/pose.ts");
      const c = await import("/src/cinema.ts");
      const names = ["volt", "fury", "aero", "ion", "blaze"];
      const foe = (id + 1) % 5;
      const actor = async (n) => {
        const model = await load(names[n]);
        return { model, animate: rig(model) };
      };
      const [a, b] = await Promise.all([actor(id), actor(foe), c.prepare(id)]);
      resize(1.4, true);
      app.autoRender = false;
      app.start();
      c.openMovie({ hero: id, dir: 1, rival: { hero: foe } });
      window.drawFrame = async (dt) => {
        c.advanceMovie(dt);
        c.movie(a, b, 2);
        app.renderNextFrame = true;
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      };
    }, i);
    for (let f = 0; f < 80; f++) {
      await p.evaluate((dt) => window.drawFrame(dt), f ? 1 / 25 : 0);
      await p.screenshot({ path: dir + i + "-" + f + ".jpg", quality: 97 });
    }
    await p.close();
    execFileSync(ffmpeg.path, [
      "-loglevel",
      "error",
      "-y",
      "-framerate",
      "25",
      "-i",
      dir + i + "-%d.jpg",
      "-i",
      "proof/seven/" + i + ".mp4",
      "-map",
      "0:v",
      "-map",
      "1:a",
      "-t",
      "3.2",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "18",
      "-c:a",
      "aac",
      "-af",
      "afade=t=out:st=3:d=0.2",
      "-movflags",
      "+faststart",
      "proof/site/hd" + i + ".mp4",
    ]);
    console.log("Rendered", i);
  }
} finally {
  await b.close();
}
