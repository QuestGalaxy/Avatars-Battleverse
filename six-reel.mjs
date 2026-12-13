import { execFileSync } from "node:child_process";
import { path as ffmpeg } from "@ffmpeg-installer/ffmpeg";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const run = (...args) =>
  execFileSync(ffmpeg, ["-loglevel", "error", "-y", ...args], {
    cwd: "proof/six",
    maxBuffer: 8e6,
  });
const pixels = (file) =>
  run(
    "-i",
    file,
    "-vf",
    "crop=66:24:775:28",
    "-pix_fmt",
    "gray",
    "-f",
    "rawvideo",
    "-",
  );
for (let id = 0; id < 5; id++) {
  const data = pixels(id + ".webm"),
    a = pixels(id + "-0.45.jpg"),
    b = pixels(id + "-0.74.jpg");
  const scores = [];
  for (let j = 0; j < data.length; j += a.length) {
    let before = 0,
      after = 0;
    for (let k = 0; k < a.length; k++) {
      before += Math.abs(a[k] - data[j + k]);
      after += Math.abs(b[k] - data[j + k]);
    }
    scores.push((before - after) / a.length);
  }
  // Align both streams on the first HUD frame that registers damage.
  const impact = scores.findIndex(
    (value, i) => i > 70 && value > 4 && scores[i + 1] > 4 && scores[i - 3] < 0,
  );
  console.log(id, impact, scores.length);
  assert.ok(impact > 70);
  run(
    "-i",
    id + ".webm",
    "-i",
    id + ".audio.webm",
    "-filter_complex",
    "[0:v]trim=start_frame=" +
      (impact - 17) +
      ",setpts=PTS-STARTPTS[v];[1:a]asetpts=PTS-STARTPTS,afade=t=out:st=2.24:d=0.14[a]",
    "-map",
    "[v]",
    "-map",
    "[a]",
    "-t",
    "2.4",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "17",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    id + ".mp4",
  );
}
writeFileSync(
  "proof/six/clips.txt",
  Array.from({ length: 5 }, (_, i) => "file '" + i + ".mp4'").join("\n"),
);
run(
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  "clips.txt",
  "-c",
  "copy",
  "-movflags",
  "+faststart",
  "battle.mp4",
);
run(
  "-i",
  "battle.mp4",
  "-vf",
  "select=eq(mod(n\\,60)\\,19),scale=420:190,tile=2x3:padding=3:color=0x0b1531",
  "-frames:v",
  "1",
  "review.jpg",
);
