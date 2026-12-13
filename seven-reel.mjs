import { execFileSync } from "node:child_process";
import { path as ffmpeg } from "@ffmpeg-installer/ffmpeg";
import { writeFileSync } from "node:fs";
const cwd = "proof/seven";
const run = (...args) =>
  execFileSync(ffmpeg, ["-loglevel", "error", "-y", ...args], {
    cwd,
    maxBuffer: 1e7,
  });
const files = [];
for (let i = 0; i < 5; i++) {
  const frames = run(
    "-i",
    i + ".webm",
    "-vf",
    "scale=1:1,format=gray",
    "-f",
    "rawvideo",
    "-",
  ).length;
  const seconds =
    run("-i", i + ".audio.webm", "-ar", "24000", "-ac", "1", "-f", "s16le", "-")
      .length / 48000;
  console.log(i, frames / 25, seconds);
  run(
    "-i",
    i + ".webm",
    "-i",
    i + ".audio.webm",
    "-filter_complex",
    "[0:v]trim=start_frame=" +
      Math.round(frames - seconds * 25) +
      ",setpts=PTS-STARTPTS[v];[1:a]asetpts=PTS-STARTPTS,afade=t=out:st=3.94:d=0.16[a]",
    "-map",
    "[v]",
    "-map",
    "[a]",
    "-t",
    "4.12",
    "-c:v",
    "libx264",
    "-crf",
    "16",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    i + ".mp4",
  );
  files.push("file '" + i + ".mp4'");
}
writeFileSync(cwd + "/clips.txt", files.join("\n"));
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
  "select=between(mod(n\\,103)\\,26\\,87)*not(mod(mod(n\\,103)-26\\,20)),scale=300:136,tile=4x5:padding=3:color=0x0a1534",
  "-frames:v",
  "1",
  "review.jpg",
);
