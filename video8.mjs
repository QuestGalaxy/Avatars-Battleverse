import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import installer from "@ffmpeg-installer/ffmpeg";
import sharp from "sharp";
import qr from "jsqr";
import assert from "node:assert/strict";
const dir = "proof/v8/";
const args = ["-loglevel", "error", "-i", dir + "Battle.mp4"];
const w = 160,
  h = 74,
  n = w * h;
const pixels = execFileSync(
  installer.path,
  [...args, "-vf", "scale=160:74", "-pix_fmt", "gray", "-f", "rawvideo", "-"],
  { maxBuffer: 50e6 },
);
const out = ["frame,meanLuma,meanAbsoluteChange"];
let longest = 0,
  unchanged = 0;
for (let pos = 0; pos < pixels.length; pos += n) {
  let sum = 0,
    delta = 0;
  for (let i = pos; i < pos + n; i++) {
    sum += pixels[i];
    if (pos) delta += Math.abs(pixels[i] - pixels[i - n]);
  }
  if (delta / n < 0.03) unchanged++;
  else unchanged = 0;
  longest = Math.max(longest, unchanged);
  out.push([pos / n, (sum / n).toFixed(3), (delta / n).toFixed(3)].join(","));
}
writeFileSync(dir + "video-frames.csv", out.join("\n"));
console.log({ frames: out.length - 1, longest });
execFileSync(installer.path, [
  ...args,
  "-vf",
  "fps=1/2,scale=300:-1,tile=3x4",
  "-frames:v",
  "1",
  "-y",
  dir + "contact.jpg",
]);
const { data, info } = await sharp(dir + "phone.png")
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
assert.equal(
  qr(new Uint8ClampedArray(data), info.width, info.height)?.data,
  "https://questgalaxy-battleverse.kazimakgul.workers.dev/",
);
