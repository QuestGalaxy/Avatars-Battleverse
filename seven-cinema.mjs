import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const dir = "proof/seven/";
fs.mkdirSync(dir, { recursive: true });
const errors = [];
try {
  for (let i = 0; i < 5; i++) {
    const p = await b.newPage({
      recordVideo: { dir, size: { width: 960, height: 432 } },
      hasTouch: true,
      isMobile: true,
      viewport: { width: 960, height: 432 },
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 180));
    });
    await p.route("**/src/main.ts*", async (r) => {
      const res = await r.fetch();
      const body = (await res.text()).replace(
        "const q = new Brawl(s);",
        "const q = window.matchLab = new Brawl(s);",
      );
      await r.fulfill({ response: res, body });
    });
    await p.addInitScript(
      (v) => localStorage.setItem("hero", v),
      ["volt", "fury", "aero", "ion", "blaze"][i],
    );
    p.setDefaultTimeout(12000);
    await p.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (...args) {
        if (args[0] === this.context.destination && !window.mic) {
          const target = this.context.createMediaStreamDestination();
          connect.call(this, target);
          window.mic = new MediaRecorder(target.stream);
        }
        return connect.apply(this, args);
      };
    });
    await p.goto("http://127.0.0.1:5214/");
    await p.tap("#enter");
    await p.waitForTimeout(810);
    await p.tap("#brawl");
    await p.tap('[name=count][value="2"]');
    await p.tap('[name=arena][value="' + i + '"]');
    await p.selectOption("#arenaSize", { index: 0 });
    await p.uncheck("#matchLive");
    await p.tap("#launch");
    await p.waitForSelector("#board");
    await p.waitForSelector("#versus", { state: "hidden" });
    await p.waitForFunction(() => window.matchLab?.countdown <= 0);
    const hero = await p.evaluate(() => {
      const q = window.matchLab;
      const [a, b] = q.fighters;
      Object.assign(a, {
        x: -2.3,
        y: 0,
        cd: 0,
        safe: 0,
        vx: 0,
        vy: 0,
        ground: true,
      });
      Object.assign(b, {
        x: 2.3,
        y: 0,
        lock: 1.6,
        safe: 0,
        vx: 0,
        vy: 0,
        ground: true,
      });
      window.mic.start();
      a.special();
      return a.hero;
    });
    assert.equal(i, hero);
    await p.waitForSelector("#skipMovie", { state: "visible" });
    for (const t of ["close", "load", "release", "follow"]) {
      await p.waitForTimeout(t === "close" ? 350 : t === "release" ? 790 : 550);
      await p.screenshot({ path: dir + i + "-" + t + ".jpg", quality: 94 });
    }
    console.log(
      i,
      await p.evaluate(() =>
        window.matchLab.fighters.map((f) => [f.percent, f.storm]),
      ),
    );
    await p.waitForSelector("#skipMovie", { state: "hidden" });
    await p.waitForTimeout(360);
    assert.ok(
      await p.evaluate(
        () =>
          window.matchLab.cpu.percent > 0 &&
          window.matchLab.player.storm > 0.69,
      ),
    );
    const sound = await p.evaluate(
      () =>
        new Promise((resolve) => {
          window.mic.ondataavailable = (e) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(",")[1]);
            reader.readAsDataURL(e.data);
          };
          window.mic.stop();
        }),
    );
    fs.writeFileSync(dir + i + ".audio.webm", Buffer.from(sound, "base64"));
    const video = p.video();
    await p.close();
    await video.saveAs(dir + i + ".webm");
    await video.delete();
  }
} finally {
  await b.close();
  console.log(errors);
}
assert.deepEqual(errors, []);
