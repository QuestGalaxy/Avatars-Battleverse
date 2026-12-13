import { chromium } from "playwright";
import { execFileSync, spawnSync } from "node:child_process";
import installer from "@ffmpeg-installer/ffmpeg";
const ff = installer.path;
import fs from "node:fs";
const url = process.env.URL || fs.readFileSync("proof/url.txt", "utf8");
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const viewport = { width: 1280, height: 590 };
const p = await b.newPage({
  viewport,
  recordVideo: { dir: "proof/raw", size: viewport },
});
p.on("pageerror", console.error);
await p.addInitScript(() => {
  const AC = window.AudioContext;
  window.AudioContext = class extends AC {
    constructor(...args) {
      super(...args);
      window.ac = this;
    }
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (...args) {
    if (args[0] === this.context.destination) {
      if (!window.tapAudio)
        window.tapAudio = this.context.createMediaStreamDestination();
      connect.call(this, window.tapAudio);
    }
    return connect.apply(this, args);
  };
});
await p.goto(process.env.URL || url);
await p.waitForSelector("#loading", { state: "detached" });
await p.click("#enter");
await p.evaluate(() => {
  const original = AudioContext.prototype.createOscillator;
  // Attach a silent pre-roll to the audio recording until the game produces sound.
  const ctx = window.ac;
  const dest = ctx.createMediaStreamDestination();
  window.tapAudio = dest;
  let gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(dest);
  const osc = original.call(ctx);
  osc.connect(gain);
  osc.start();
  const recording = new MediaRecorder(dest.stream);
  const chunks = [];
  recording.ondataavailable = (e) => chunks.push(e.data);
  window.finish = () =>
    new Promise((resolve) => {
      recording.onstop = async () => {
        let reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(new Blob(chunks));
      };
      recording.stop();
    });
  recording.start();
});

await p.waitForTimeout(850);
const wait = (ms) => p.waitForTimeout(ms);
async function press(key, ms = 60) {
  await p.keyboard.down(key);
  await wait(ms);
  await p.keyboard.up(key);
}
const click = async (s) => {
  await p.click(s, { timeout: 9000 });
  await wait(290);
};
await click("#brawl");
await click('[name=rules][value="2"]');
await click('[name=count][value="8"]');
await click('[name=arena][value="0"]');
await wait(740);
await click("#launch");
await p.waitForSelector("#board", { timeout: 15000 });
await wait(2140);
let direction = "d";
await p.keyboard.down(direction);
for (let i = 0; i < 310; i++) {
  if (await p.isVisible("#again")) break;
  if (i % 10 === 8) {
    await p.keyboard.up(direction);
    direction = direction === "d" ? "a" : "d";
    await p.keyboard.down(direction);
  }
  if (i % 13 === 0) await press("Space", 120);
  if (i % 8 === 2) await press("k");
  await press("j", 57);
  await wait(170);
}
await p.keyboard.up(direction);
await p.waitForSelector("#again", { timeout: 15000 });
console.log(await p.textContent("#numbers"));
await p.screenshot({ path: "proof/v43/score.jpg" });
await wait(850);
await p.click("#again");
await p.waitForSelector("#board");
await wait(420);
const audio = await p.evaluate(() => window.finish());
fs.writeFileSync(
  "proof/raw/battle43.webm",
  Buffer.from(audio.split(",")[1], "base64"),
);
const video = p.video();
await p.close();
const path = await video.path();
await b.close();
console.log(path);
function duration(file) {
  const log = spawnSync(ff, ["-i", file], { encoding: "utf8" }).stderr;
  const [, hours, min, sec] = log.match(/Duration: (\d+):(\d+):([\d.]+)/);
  return Number(hours) * 3600 + Number(min) * 60 + Number(sec);
}
execFileSync(ff, [
  "-y",
  "-loglevel",
  "error",
  "-ss",
  Math.max(
    0,
    duration(path) - duration("proof/raw/battle43.webm") - 0.125,
  ).toFixed(3),
  "-i",
  path,
  "-i",
  "proof/raw/battle43.webm",
  "-map",
  "0:v",
  "-map",
  "1:a",
  "-c:v",
  "libx264",
  "-preset",
  "fast",
  "-crf",
  "18",
  "-pix_fmt",
  "yuv420p",
  "-c:a",
  "aac",
  "-movflags",
  "+faststart",
  "-shortest",
  "proof/v43/Battle.mp4",
]);
