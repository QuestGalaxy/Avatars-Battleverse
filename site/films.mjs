// Run from volt-arena with the original gameplay captures in proof/.
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
const temp = mkdtempSync(tmpdir() + "/battleverse-");
const run = (...args) =>
  execFileSync(ffmpeg.path, ["-loglevel", "error", "-y", ...args.map(String)], {
    stdio: "inherit",
  });
const h264 = [
  "-pix_fmt",
  "yuv420p",
  "-c:v",
  "libx264",
  "-crf",
  "21",
  "-movflags",
  "+faststart",
];
const battle = "proof/v50/Battle.mp4",
  ult = (i) => "proof/site/hd" + i + ".mp4";
for (let i = 0; i < 5; i++) {
  const file = i ? "proof/worlds/clip" + i + ".mp4" : battle;
  const out = "site/media/arena" + i;
  run(
    "-ss",
    i ? 0 : 4,
    "-i",
    file,
    "-t",
    5.4,
    "-vf",
    "scale=880:400,setsar=1",
    "-an",
    ...h264,
    out + ".mp4",
  );
  run("-ss", 1.25, "-i", out + ".mp4", "-frames:v", 1, "-q:v", 2, out + ".jpg");
  run(
    "-i",
    ult(i),
    "-vf",
    "scale=1408:720",
    ...h264,
    "-c:a",
    "aac",
    "site/media/ultimate" + i + ".mp4",
  );
}
// A 125 BPM electronic score. Kick sweeps, octave bass, arpeggios and noise accents.
const rate = 48000,
  beat = 0.48,
  samples = Buffer.alloc(rate * 24 * 2);
let seed = 81;
for (let i = 0; i < samples.length / 2; i++) {
  const t = i / rate,
    b = t / beat,
    k = Math.floor(b),
    d = (b - k) * beat,
    pi = Math.PI * 2;
  const hz = [
    55, 55, 41.203, 49, 55, 65.406, 41.203, 49, 55, 49, 41.203, 49, 55,
  ][k >> 2];
  const osc = (f, t) => Math.sin(pi * t * f),
    noise = (seed = (seed * 16807) % 2147483647) / 1073741824 - 1;
  const kick = 0.55 * Math.exp(-13 * d) * osc(47 + 95 * Math.exp(-32 * d), d);
  const bass =
    0.25 * Math.tanh(2 * osc(hz, d)) * Math.sin((Math.PI * d) / beat);
  const snare = (k % 2 ? 0.22 : 0) * noise * Math.exp(-19 * d);
  const arp =
    0.13 *
    osc(hz * [4, 6, 8, 12, 8, 6, 9, 8][Math.floor(b * 2) % 8], d) *
    Math.sin(Math.PI * ((b * 2) % 1)) ** 2;
  const rise =
    noise * (0.035 * Math.exp(-56 * (d % 0.12)) + 0.09 * ((b % 8) / 8) ** 7);
  samples.writeInt16LE(
    24000 * Math.tanh(kick + bass + snare + arp + rise) * Math.min(1, 24 - t),
    2 * i,
  );
}
writeFileSync(temp + "/score.raw", samples);
function edit(clips, name, score) {
  const filters = [],
    inputs = [];
  clips.forEach(([source, start, beats], i) => {
    const duration = beats * beat;
    inputs.push("-ss", start, "-t", duration, "-i", source);
    filters.push(
      "[" +
        i +
        ":v]fps=25,scale=1280:576:force_original_aspect_ratio=increase,crop=1280:576,setsar=1,setpts=PTS-STARTPTS[v" +
        i +
        "]",
    );
    if (score)
      filters.push(
        "[" +
          i +
          ":a]aresample=48000,apad,atrim=duration=" +
          duration +
          ",afade=t=in:d=0.04,afade=t=out:st=" +
          (duration - 0.08) +
          ":d=0.08,asetpts=PTS-STARTPTS[a" +
          i +
          "]",
      );
  });
  const tracks = clips
    .map((_, i) => "[v" + i + "]" + (score ? "[a" + i + "]" : ""))
    .join("");
  filters.push(
    tracks +
      "concat=n=" +
      clips.length +
      ":v=1:a=" +
      (score ? 1 : 0) +
      (score ? "[v][a]" : "[v]"),
  );
  if (score) {
    inputs.push(
      "-f",
      "s16le",
      "-ar",
      48000,
      "-ac",
      1,
      "-i",
      temp + "/score.raw",
      "-i",
      "site/assets/game.webp",
    );
    filters.push(
      "[a]volume=0.69[fx];[fx][" +
        clips.length +
        ":a]amix=inputs=2:duration=first,volume=1.45,afade=t=out:st=23:d=1[music]",
      "[v]fade=t=out:st=21.6:d=1.3[fade];[" +
        (clips.length + 1) +
        ":v]scale=660:-2,format=rgba[logo];[fade][logo]overlay=(W-w)/2:(H-h)/2:enable=gte(t\\,22)[out]",
    );
  } else filters.push("[v]setsar=1[out]");
  run(
    ...inputs,
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[out]",
    ...(score ? ["-map", "[music]", "-c:a", "aac"] : ["-an"]),
    ...h264,
    "site/media/" + name + ".mp4",
  );
}
edit(
  [
    [ult(0), 0.16, 2],
    [ult(1), 0.28, 2],
    [ult(0), 1.2, 4],
  ],
  "opening",
  false,
);
edit(
  [
    [ult(0), 0.12, 2],
    [ult(1), 0.12, 2],
    [battle, 3.9, 6],
    [ult(1), 1, 4],
    [battle, 9.6, 4],
    [ult(2), 0.64, 4],
    [ult(3), 1, 4],
    [battle, 17.9, 6],
    [ult(4), 0.55, 4],
    [battle, 22.4, 6],
    [ult(0), 0.14, 6],
    [battle, 12.6, 2],
  ],
  "trailer",
  true,
);
rmSync(temp, { recursive: true });
