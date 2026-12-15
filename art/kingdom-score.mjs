// An eight-bar Dorian theme. Render a bowed string ensemble, glass piano and low drum stems.
import { execFileSync } from "node:child_process";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
const sr = 32000,
  tau = 2 * Math.PI;
let seed = 7;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
for (const storm of [0, 1]) {
  const beat = 60 / (storm ? 119 : 79),
    size = Math.round(32 * 4 * beat * sr);
  const buf = new Float32Array(2 * size);
  function tone(t, len, key, g, pan, type) {
    const hz = 440 * 2 ** ((key - 69) / 12),
      start = Math.round(sr * t),
      l = len * sr,
      phase = tau * rand();
    let a = phase,
      noise = 0;
    for (let i = 0; i < l; i++) {
      const s = i / sr,
        ratio = i / l;
      let wave = 0;
      if (type === 0) {
        a +=
          (tau *
            hz *
            (1 +
              0.0026 * Math.sin(phase + 31 * s) +
              0.0011 * Math.sin(phase + 8 * s))) /
          sr;
        wave =
          (Math.sin(a) +
            0.27 * Math.sin(2 * a + 0.9) +
            0.14 * Math.sin(3 * a) +
            0.075 * Math.sin(4 * a)) *
          Math.sin(Math.PI * ratio) ** 0.74 *
          (0.76 + 0.24 * Math.cos(phase + s * 6));
      } else if (type === 1) {
        a += (tau * hz) / sr;
        wave =
          (Math.sin(a) +
            0.52 * Math.sin(2.003 * a) * Math.exp(-3 * s) +
            0.26 * Math.sin(3.018 * a) * Math.exp(-6 * s) +
            0.09 * Math.sin(5.18 * a) * Math.exp(-12 * s)) *
          Math.min(1, 135 * s) *
          Math.exp(-s * 2.55);
      } else {
        noise = 0.84 * noise + 0.16 * (rand() - 0.5);
        wave =
          (Math.sin(tau * (hz * s - 1.94 * Math.exp(-43 * s))) +
            0.58 * noise * Math.exp(-s * 10)) *
          Math.exp(-5 * s) *
          Math.min(1, 280 * s);
      }
      const j = ((start + i) % size) * 2,
        v = wave * g * Math.min(1, (l - i) / 420);
      buf[j] += v * (1 - pan);
      buf[j + 1] += v * (1 + pan);
    }
  }
  const harmony = [
    [38, 45, 53, 60],
    [34, 41, 50, 57],
    [41, 48, 57, 60],
    [36, 43, 52, 62],
    [38, 45, 53, 60],
    [43, 50, 58, 65],
    [34, 41, 50, 57],
    [33, 40, 49, 55],
  ];
  const song = [
    74, 76, 77, 81, 79, 77, 76, 72, 74, 77, 81, 84, 82, 81, 79, 76, 77, 81, 86,
    84, 82, 79, 74, 77, 76, 72, 74, 73, 69, 72, 73, 76,
  ];
  for (let bar = 0; bar < 32; bar++) {
    const chord = harmony[bar % 8],
      t = bar * 4 * beat;
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 3; k++)
        tone(
          t - rand() * 0.23 + 0.34,
          beat * 5.12,
          chord[i] + (k - 1) * 0.073,
          0.037,
          (k - 1) * 0.62,
          0,
        );
    if (bar % 8 !== 7)
      for (let i = 0; i < 4; i++) {
        if ((i + bar) % 4 === 1 && bar < 12) continue;
        tone(
          t + beat * i,
          2.48,
          song[(4 * bar + i) % 32] - (bar > 23 ? 12 : 0),
          0.079,
          i * 0.19 - 0.3,
          1,
        );
      }
    if (storm || (bar >= 8 && bar < 24))
      for (let i = 0; i < 8; i++) {
        tone(
          t + (i * beat) / 2,
          beat * 0.83,
          chord[[1, 2, 3, 2, 0, 2, 3, 2][i]],
          0.064,
          i % 2 ? 0.3 : -0.3,
          0,
        );
        if ([0, 3, 6].includes(i))
          tone(
            t + (i * beat) / 2,
            1,
            i === 0 ? 30 : 36,
            i === 0 ? 0.19 : 0.09,
            0,
            2,
          );
      }
    if (bar % 4 === 0) tone(t, 1.5, 26, 0.2, 0, 2);
  }
  for (const seconds of [0.29, 0.417, 0.658])
    for (let i = 0; i < buf.length; i++) {
      const j = (i + Math.round(sr * seconds) * 2 + 1) % buf.length;
      buf[j] += buf[i] * 0.19;
    }
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * 1.32);
  execFileSync(
    ffmpeg.path,
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "f32le",
      "-ar",
      String(sr),
      "-ac",
      "2",
      "-i",
      "-",
      "-b:a",
      "112k",
      "public/kingdom-" + storm + ".m4a",
    ],
    { input: Buffer.from(buf.buffer) },
  );
}
