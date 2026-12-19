import { cast } from "./cast";
let bank: AudioBuffer | undefined,
  loading = false,
  line: AudioBufferSourceNode | undefined,
  pending = "",
  deadline = 0,
  priority = 0,
  end = 0,
  nextSkill = 0;
export function speak(key: string) {
  if (!ac || !enabled || !cast[key]) return;
  const t = ac.currentTime,
    rank = key.startsWith("skill")
      ? 1
      : key === "perfect" ||
          key.startsWith("counter") ||
          key.startsWith("taunt")
        ? 2
        : key.startsWith("super")
          ? 3
          : 4;
  if ((t < end && rank < priority) || (rank === 1 && t < nextSkill)) return;
  if (!bank) {
    pending = key;
    deadline = t + 0.65;
    return;
  }
  if (rank === 1) nextSkill = t + 4.3;
  const [offset, duration] = cast[key];
  line?.stop();
  line = ac.createBufferSource();
  line.buffer = bank;
  const gain = ac.createGain();
  gain.gain.value = rank === 4 ? 0.73 : 0.56;
  line.connect(gain).connect(master);
  line.start(t, offset, duration);
  priority = rank;
  end = t + duration;
}
let ac: AudioContext | undefined;
let master: DynamicsCompressorNode,
  duckUntil = 0;
let output: GainNode | undefined,
  volume = 1;
export function setVolume(v: number) {
  volume = Math.max(0, Math.min(v, 1));
  if (output && ac) output.gain.setTargetAtTime(volume, ac.currentTime, 0.02);
}
export let enabled = true;
export function toggle() {
  enabled = !enabled;
  if (!enabled) {
    line?.stop();
    pending = "";
    end = 0;
    void ac?.suspend();
  } else unlock();
}
export function unlock() {
  if (enabled && window.AudioContext) {
    if (!ac) {
      ac = new AudioContext();
      master = ac.createDynamicsCompressor();
      master.threshold.value = -11;
      master.knee.value = 9;
      master.ratio.value = 5;
      master.attack.value = 0.004;
      master.release.value = 0.16;
      output = ac.createGain();
      output.gain.value = volume;
      master.connect(output).connect(ac.destination);
    }
    if (!bank && !loading) {
      loading = true;
      const ctx = ac;
      fetch("/cast.wav")
        .then((r) => r.arrayBuffer())
        .then((b) => ctx.decodeAudioData(b))
        .then((b) => {
          bank = b;
          if (ctx.currentTime <= deadline) speak(pending);
          pending = "";
        })
        .catch(() => {
          window.setTimeout(() => (loading = false), 15000);
          pending = "";
        });
    }
    if (ac.state === "suspended") void ac.resume();
  }
}
export function play(name: string) {
  if (!enabled || !ac) return;
  const tones: Record<string, number[][]> = {
    blink: [[420, 2600, 0.18, 0.12]],
    lava: [[165, 59, 0.28, 0.1]],
    wall: [
      [2000, 1270, 0.29, 0.08],
      [1070, 980, 0.4, 0.08],
    ],
    block: [
      [1250, 617, 0.11, 0.085],
      [1830, 979, 0.16, 0.051],
    ],
    heavy: [
      [143, 22, 0.43, 0.43],
      [777, 48, 0.18, 0.14],
    ],
    victory: [
      [328, 656, 0.68, 0.14],
      [493, 984, 0.92, 0.11],
      [656, 1320, 0.75, 0.07],
    ],
    jump: [[240, 740, 0.16, 0.08]],
    swing: [[310, 54, 0.106, 0.06]],
    hit: [
      [182, 36, 0.22, 0.36],
      [860, 73, 0.086, 0.13],
    ],
    charge: [
      [72, 890, 0.65, 0.085],
      [148, 1800, 0.59, 0.033],
    ],
    thunder: [
      [198, 34, 0.57, 0.34],
      [1220, 57, 0.32, 0.11],
      [480, 31, 0.21, 0.1],
    ],
  };
  for (const [from, to, d, level] of tones[name] ?? []) {
    const osc = ac.createOscillator(),
      gain = ac.createGain(),
      now = ac.currentTime;
    osc.type = from > 300 ? "sawtooth" : "sine";
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + d);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + d);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(now + d);
  }
}
let next = 0,
  beat = 0,
  track = -1;
// Four-bar themes. Dots are rests, entries are semitone offsets in base 36.
const themes = [
  ["07ce.gce", "j.gec7.4", "79ceg.jg", "ec.7947."],
  ["0.03.70.", "a.7.30.3", "007.a.c.", "f.ac73.0"],
  ["cgj.o.jg", "e.c79.ce", "gj.oql.j", "gec.97.c"],
  ["j..e.f.c", "..7.c..f", "h..a..cf", "j.f.e..7"],
  ["00.7.c.7", "a3.07.3.", "77ac.fca", "c.a730.7"],
];
const changes = [
  [0, -5, -3, 2, 0, 4, -5, 2],
  [0, 0, -2, -5, 0, 3, 5, -2],
  [0, 5, 7, 0, 9, 5, 2, 7],
  [0, -4, -2, -5, 0, 3, -2, -5],
  [0, 3, 0, -2, 5, 3, -5, -2],
];
const drums = ["10001010", "10100110", "10010010", "10000100", "11001001"];
function note(
  hz: number,
  end: number,
  d: number,
  vol: number,
  type: OscillatorType,
  delay = 0,
  pan = 0,
) {
  if (!ac || !enabled) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(hz, t);
  o.frequency.exponentialRampToValueAtTime(end, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.007);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g);
  if (pan && ac.createStereoPanner) {
    const stereo = ac.createStereoPanner();
    stereo.pan.value = pan;
    g.connect(stereo).connect(master);
  } else g.connect(master);
  o.start(t);
  o.stop(t + d);
}
export function music(stage: number, urgent: boolean) {
  if (!ac || !enabled || document.hidden) return;
  if (track !== stage) {
    track = stage;
    beat = 0;
    next = 0;
  }
  if (ac.currentTime < next) return;
  const gap = 30 / ([114, 132, 141, 103, 127][stage] + (urgent ? 21 : 0));
  next = Math.max(next + gap, ac.currentTime + gap * 0.8);
  const bar = Math.floor(beat / 8) % 8,
    i = beat % 8;
  const root =
    [65.41, 55, 49, 73.42, 61.74][stage] * 2 ** (changes[stage][bar] / 12);
  const motif = themes[stage][bar % 4][i],
    lead = parseInt(motif, 36);
  const v = ac.currentTime < end ? 0.54 : ac.currentTime < duckUntil ? 0.65 : 1;
  if (drums[stage][i] === "1" || (urgent && i % 2 === 0)) {
    note(155, 42, 0.2, 0.115 * v, "sine");
    note(root, root, gap * 1.6, 0.09 * v, "triangle");
  }
  if (!i) chord(root, gap, stage, stage !== 0 && stage !== 2);
  if (Number.isFinite(lead)) {
    const hz = 4 * root * 2 ** (lead / 12);
    note(
      hz,
      hz,
      gap * (stage === 3 ? 3 : 1.74),
      0.048 * v,
      stage === 1 || stage === 4 ? "triangle" : "sine",
      0,
      -0.2,
    );
    if (bar >= 4 || urgent)
      note(hz * 1.5, hz * 1.5, gap * 1.8, 0.017 * v, "sine", gap * 0.5, 0.45);
  }
  if (i % 4 === 2)
    texture([2900, 1300, 4500, 5800, 2700][stage], 620, 0.17, 0.084 * v);
  if (i % 2 || urgent) texture(8300, 5520, 0.052, 0.041 * v);
  if (urgent || i === 6) note(root * 2, root, 0.15, 0.043 * v, "triangle");
  if (i === 7 && bar % 2) texture(4170, 6280, 0.52, 0.054 * v);
  if (bar % 4 === 3 && i % 2 === 0) {
    // Each arena answers the lead at the end of a four-bar phrase.
    const interval = [
      [12, 16, 19, 23],
      [10, 7, 5, 3],
      [0, 7, 12, 10],
      [19, 17, 14, 12],
      [7, 10, 14, 17],
    ][stage][i / 2];
    const response = 2 * root * 2 ** (interval / 12);
    note(
      response,
      response,
      gap * 1.88,
      0.039 * v,
      stage === 3 ? "sine" : "triangle",
      gap * 0.28,
      0.37,
    );
  }
  // A second rhythm enters on the last stock, split across the stereo field.
  if (urgent && (i === 3 || i === 7)) {
    const subdivision = gap / [3, 4, 3, 2, 4][stage];
    for (let j = 0; j < gap / subdivision - 0.01; j++) {
      const pitch = root * 2 ** ([7, 10, 12, 15][j] / 12);
      note(
        pitch * 2,
        pitch * 1.99,
        subdivision * 0.9,
        0.038 * v,
        "triangle",
        j * subdivision,
        j % 2 ? 0.42 : -0.42,
      );
    }
  }
  beat++;
}
export function voice(id: number, event: string) {
  if (ac && enabled && ["heavy", "hit", "ko", "sync"].includes(event)) {
    duckUntil = ac.currentTime + (event === "ko" ? 0.48 : 0.15);
    const tone = [1240, 190, 620, 1950, 98][id];
    note(
      tone,
      tone * [0.62, 0.31, 1.5, 1.02, 0.39][id],
      0.135,
      0.043,
      "triangle",
      0.022,
    );
  }
  if (event === "link" || event === "sync") {
    const pitch = [659, 196, 784, 988, 330][id];
    note(95, 33, 0.32, 0.095, "sine", 0.042);
    texture([7800, 1200, 5400, 9200, 2200][id], 330, 0.24, 0.116);
    note(pitch, pitch * 0.75, 0.16, 0.058, "triangle", 0.045, -0.28);
    if (event === "sync")
      note(pitch * 1.5, pitch * 1.5, 0.3, 0.073, "sine", 0.116, 0.36);
    return;
  }
  if (event === "signature") return;
  if (event === "heavy" || event === "hit") {
    const base = [176, 97, 216, 265, 120][id],
      heavy = event === "heavy";
    note(base, 42, heavy ? 0.26 : 0.13, heavy ? 0.147 : 0.076, "sine");
    texture([7600, 750, 3400, 9200, 1740][id], 260, 0.11, 0.13);
  }
  if (event.startsWith("surface")) {
    const stage = Number(event.slice(-1));
    texture([690, 1820, 6510, 270, 810][stage], 95, 0.24, 0.17);
    note([146, 221, 790, 94, 199][stage], 66, 0.17, 0.093, "triangle");
    return;
  }
  if (event === "heavy") {
    texture([5900, 760, 1800, 6800, 430][id], 129, 0.27, 0.21);
    note([356, 85, 411, 732, 115][id], 48, 0.24, 0.095, "triangle");
  }
  const f = [491, 188, 659, 330, 245][id];
  if (event === "block") note(1450, 2320, 0.165, 0.055, "sine");
  if (
    event === "swing" ||
    event === "charge" ||
    event === "heavy" ||
    event === "thunder"
  ) {
    const loud = event === "heavy" || event === "thunder";
    note(
      f,
      loud ? f * 0.26 : f * 1.8,
      loud ? 0.28 : 0.13,
      0.068,
      id === 1 ? "sawtooth" : "triangle",
    );
    if (loud) note(f * 2, f * 0.42, 0.154, 0.053, "triangle");
  }
  if (event === "land") {
    texture(630, 95, 0.23, 0.33);
    note(107, 47, 0.16, 0.18, "sine");
  }
  if (event === "swing") texture(id === 1 ? 1140 : 2300, 320, 0.14, 0.16);
  if (event === "hit" || event === "heavy" || event === "thunder") {
    const heavy = event !== "hit";
    texture(4400, 381, 0.074, 0.29);
    if (heavy)
      texture(
        [214, 146, 385, 540, 179][id] ?? 202,
        55,
        id === 1 ? 0.31 : 0.16,
        0.21,
        2.8,
      );
    if (id === 1) texture(170, 68, 0.16, 0.105, 3.6);
    texture(id === 1 ? 460 : 960, 94, heavy ? 0.39 : 0.18, heavy ? 0.52 : 0.33);
    if (id < 2)
      vocal(
        id ? 226 : 328,
        id ? 103 : 230,
        heavy ? 0.28 : 0.135,
        0.13,
        id ? [790, 1270, 2510] : [510, 1620, 3020],
      );
    if (id >= 2)
      vocal(
        f * 0.61,
        f * 0.39,
        heavy ? 0.25 : 0.12,
        0.09,
        [
          [520, 1740, 3200],
          [380, 1120, 2120],
          [740, 970, 1900],
        ][id - 2],
      );
    if (id === 0) texture(7900, 1090, 0.15, 0.082, 3.5);
  }
  if (event === "charge" && id < 2)
    vocal(
      id ? 150 : 269,
      id ? 271 : 460,
      0.44,
      0.097,
      id ? [685, 980, 2120] : [402, 2120, 3100],
    );
  play(event);
}
export function count(i: number) {
  if (!i) announce("fight");
  note(i ? 510 : 1020, i ? 510 : 1530, i ? 0.14 : 0.37, 0.135, "sine");
}
// Short filtered transients and sustained vowel resonances share one noise table.
let table: AudioBuffer | undefined;
function texture(from: number, to: number, d: number, v: number, q = 0.75) {
  if (!ac || !enabled) return;
  if (!table) {
    table = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const a = table.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  }
  const ctx = ac,
    t = ctx.currentTime,
    source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    g = ctx.createGain();
  source.buffer = table;
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  source.connect(filter).connect(g).connect(master);
  source.start(t, Math.random() * 0.35, d);
}
function vocal(
  start: number,
  end: number,
  d: number,
  v: number,
  formants: number[],
  delay = 0,
) {
  if (!ac || !enabled) return;
  const t = ac.currentTime + delay,
    src = ac.createOscillator(),
    g = ac.createGain();
  src.type = "sawtooth";
  src.frequency.setValueAtTime(start, t);
  src.frequency.linearRampToValueAtTime(start * 1.16, t + d * 0.26);
  src.frequency.exponentialRampToValueAtTime(end, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.022);
  g.gain.setValueAtTime(v * 0.82, t + d * 0.48);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  for (const freq of formants) {
    const filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 4.1;
    src.connect(filter).connect(g);
  }
  g.connect(master);
  src.start(t);
  src.stop(t + d);
}
export function announce(word: "fight" | "ko" | "win" | "lose" | "last") {
  if (!enabled || !ac) return;
  if (word === "win" || word === "lose") {
    const win = word === "win";
    (win ? [0, 4, 7, 12, 16, 19] : [7, 5, 3, 0, -5]).forEach((pitch, i) => {
      const hz = (win ? 261.63 : 220) * 2 ** (pitch / 12);
      note(hz, hz, 0.78, 0.076, "triangle", i * (win ? 0.116 : 0.18));
      note(hz / 2, hz / 2, 0.9, 0.069, "sine", i * (win ? 0.116 : 0.18));
    });
  }
  if (bank) {
    speak(word);
    return;
  }
  if (word === "last") word = "ko";
  if (word === "fight") {
    texture(6800, 4000, 0.11, 0.19);
    vocal(118, 99, 0.26, 0.29, [760, 1200, 2510], 0.046);
    vocal(103, 78, 0.22, 0.27, [340, 2150, 2970], 0.18);
  } else if (word === "ko") {
    texture(1300, 5500, 0.09, 0.15);
    vocal(140, 117, 0.24, 0.32, [480, 1840, 2480], 0.025);
    vocal(125, 76, 0.51, 0.34, [480, 890, 2630], 0.22);
  } else {
    const win = word === "win";
    vocal(
      win ? 188 : 129,
      win ? 236 : 90,
      0.39,
      0.21,
      win ? [430, 1850, 2790] : [565, 1010, 2720],
    );
    vocal(win ? 209 : 86, win ? 142 : 67, 0.56, 0.23, [640, 1220, 2650], 0.28);
  }
}
function chord(root: number, gap: number, stage: number, minor: boolean) {
  if (!ac || !enabled) return;
  const t = ac.currentTime,
    d = gap * 7.9;
  for (const interval of [0, minor ? 3 : 4, 7, 12]) {
    const pitch = root * 2 * 2 ** (interval / 12);
    const filter = ac.createBiquadFilter(),
      g = ac.createGain();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(410, t);
    filter.frequency.linearRampToValueAtTime(
      [1320, 880, 610, 1720, 1580][stage],
      t + d * 0.4,
    );
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.021, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    filter.connect(g).connect(master);
    for (const cents of [-6, 6]) {
      const o = ac.createOscillator();
      o.type = stage === 3 ? "triangle" : "sawtooth";
      o.frequency.value = pitch;
      o.detune.value = cents;
      o.connect(filter);
      o.start(t);
      o.stop(t + d);
    }
  }
}
export function cue(id: number, phase: number) {
  if (!enabled || !ac) return;
  duckUntil = ac.currentTime + 0.68;
  const f = [220, 123, 392, 293, 98][id];
  if (phase === 0) {
    speak("super" + id);
    texture(180, 3900, 1.34, 0.12);
    note(f * 0.5, f, 1.25, 0.096, "triangle");
    vocal(f * 0.86, f * 1.19, 0.49, 0.054, [630, 1270, 2400], 0.35);
  } else if (phase === 1) {
    texture(
      [6100, 740, 2700, 8200, 580][id],
      [490, 86, 1350, 2700, 95][id],
      0.69,
      0.18,
    );
    if (id === 2 || id === 3)
      for (const n of [2, 3, 4.5])
        note(f * n, f * n * 1.01, 0.97, 0.043, "sine");
    if (id === 1 || id === 4) note(76, 32, 0.68, 0.25, "triangle");
    note(f, 4 * f, 0.65, 0.1, "triangle");
    vocal(f * 1.4, f * 0.77, 0.48, 0.08, [800, 1380, 2720]);
  } else {
    texture([3700, 860, 2500, 6900, 1150][id], 65, 1.21, 0.29);
    if (id === 3) texture(7700, 2300, 0.67, 0.16, 3.2);
    if (!id) texture(9000, 1400, 0.28, 0.12, 2);
    note(170, 29, 0.86, 0.4, "sine");
    for (const ratio of [1, 1.5, 2, 3])
      note(
        f * ratio,
        f * ratio * (id === 3 ? 1.01 : 0.92),
        1.16,
        0.051,
        id === 1 || id === 4 ? "triangle" : "sine",
      );
  }
}

// The guardians share a pulse with their region, and each has its own response.
let refrainAt = 0,
  phraseStep = 0,
  lastGuardian = -1;
const responses = [
  "037a7530",
  "07caa753",
  "03078630",
  "c730c753",
  "00305573",
  "730573ca",
  "037cac75",
  "3a703a50",
  "c7ca7530",
  "037a0ca7",
];
export function guardian(id: number, phase: number) {
  if (!ac || !enabled || document.hidden) return;
  if (lastGuardian !== id) {
    lastGuardian = id;
    phraseStep = refrainAt = 0;
  }
  if (ac.currentTime < refrainAt) return;
  const stage = [0, 0, 2, 3, 1, 3, 4, 1, 0, 4][id];
  const step = 30 / ([114, 132, 141, 103, 127][stage] + 21);
  const degree = parseInt(responses[id][phraseStep % 8], 16);
  const f =
    [65.41, 55, 49, 73.42, 61.74][stage] *
    2 ** ((degree + changes[stage][Math.floor(phraseStep / 8) % 8]) / 12);
  if (phase === 2 || phraseStep % 2 === 0)
    note(f * 2, f * 2, step * 2, 0.039, "triangle", 0, 0.25);
  if (phraseStep % 4 === 3)
    note(f * 4, f * 4, step * 3, 0.026, "sine", step * 0.5, -0.44);
  phraseStep++;
  refrainAt = ac.currentTime + step;
}
export function pickup(kind: number) {
  const hz = [165, 493, 261, 587, 330, 196, 440, 130, 659, 392][kind];
  note(hz * 0.65, hz, 0.13, 0.048, "triangle");
  note(hz * 1.5, hz * 2, 0.31, 0.027, "sine", 0.085);
}

// Crowd swells follow stock losses. Breaths use the local hero's register.
let serial = 0,
  lastTime = -1,
  nextBreath = 0,
  lastStock = false;
export function atmosphere(
  time: number,
  ko: number,
  id: number,
  damage: number,
  lives: number,
  count: number,
  timed: boolean,
) {
  if (time <= 0 || time < lastTime - 0.5) {
    serial = 0;
    nextBreath = 2;
    lastStock = false;
  }
  lastTime = time;
  if (!ac || !enabled || document.hidden) return;
  if (serial !== ko) {
    serial = ko;
    if (!timed && lives === 1 && !lastStock) {
      lastStock = true;
      speak("last");
    }
    const gain = 0.12 + Math.min(count, 6) * 0.013;
    for (const [i, hz] of [340, 620, 960, 1700].entries()) {
      texture(hz, hz * 1.6, 1.48, gain * 0.55, 1.7);
      note(
        hz * 0.7,
        hz * 0.98,
        0.74,
        0.016,
        "sine",
        0.08 * i,
        i % 2 ? 0.68 : -0.68,
      );
    }
  }
  if (!lives || time < nextBreath || damage < 76 || ac.currentTime < end)
    return;
  nextBreath = time + (damage > 115 ? 1.36 : 2.22);
  const pitch = [143, 220, 268, 122, 104][id];
  vocal(pitch, pitch * 0.68, 0.26, 0.022, [430, 980, 1640]);
  texture(1070, 330, 0.31, 0.058, 1.1);
}

export function contact(id: number, move: string, force: number, dir: number) {
  if (!enabled || !ac || !force) return;
  const attack = [
    "jab",
    "cross",
    "upper",
    "sweep",
    "rush",
    "smash",
    "surge",
    "quake",
    "vault",
    "reversal",
    "finish",
    "meteor",
    "air",
    "dive",
    "heel",
    "riposte",
    "linkSky",
    "linkFloor",
    "linkPulse",
    "linkRush",
  ].indexOf(move);
  const pitch = [434, 185, 588, 723, 207][id] * 2 ** (((attack + 1) % 12) / 12);
  const v = 0.022 + 0.047 * force;
  note(
    pitch,
    pitch * 0.48,
    0.067 + 0.1 * force,
    v,
    "triangle",
    0.012,
    dir * 0.35,
  );
  if (force > 0.63)
    note(pitch * 0.29, 36, 0.21, v * 1.35, "sine", 0.037, -dir * 0.22);
}

// Slightly detuned partials give the tower its long, beating decay.
export function towerBell() {
  for (const [i, partial] of [
    1, 1.002, 2.01, 2.39, 3.02, 4.17, 5.43,
  ].entries()) {
    const f = 147 * partial;
    note(
      f * 1.004,
      f,
      3.7 - i * 0.39,
      0.055 / (1 + i * 0.42),
      "sine",
      0,
      i % 2 ? 0.28 : -0.28,
    );
  }
  texture(2600, 380, 0.12, 0.042);
}

// A short low transient under the attack-specific contact pitch.
export function kingdomImpact(
  hero: number,
  heavy: boolean,
  rank: number,
  dir: number,
) {
  if (!enabled || !ac) return;
  note(
    hero ? 114 : 176,
    hero ? 32 : 48,
    heavy ? 0.245 : 0.11,
    heavy ? 0.097 : 0.043,
    "sine",
    0,
    dir * 0.23,
  );
  texture(
    hero ? 1100 : 3750,
    hero ? 95 : 610,
    heavy ? 0.108 : 0.05,
    heavy ? 0.044 : 0.021,
  );
  if (rank >= 105) note(659, 988, 0.16, 0.026, "triangle", 0.04, -dir * 0.28);
}
export function fracture() {
  if (!enabled || !ac) return;
  texture(1350, 96, 0.43, 0.073);
  for (let i = 0; i < 5; i++)
    note(
      740 + 213 * i,
      210 + 137 * i,
      0.23,
      0.024,
      "triangle",
      i * 0.033,
      (i - 2) * 0.23,
    );
}

// Use simulation time for cue edges. Multiple renders of one network frame are silent.
let scene: import("./brawl").Brawl | undefined,
  sceneTime = 0,
  explosion = 0;
export function districtSound(q: import("./brawl").Brawl) {
  const t = q.elapsed,
    id = q.stage!.id;
  if (q !== scene) {
    scene = q;
    sceneTime = 0;
    explosion = 0;
  }
  if (t <= sceneTime) return;
  const prev = sceneTime,
    hit = q.scenery.burst > explosion + 0.08;
  sceneTime = t;
  explosion = q.scenery.burst;
  if (!ac || !enabled || document.hidden) return;
  const hero = q.player;
  if (hero.runHits > 1 && hero.runAt > prev && hero.runAt <= t) {
    const pitch = 330 * 2 ** (Math.min(6, hero.runHits - 2) * 0.19);
    note(pitch, pitch * 1.018, 0.15, 0.044, "triangle", 0.018);
    if (hero.runHits >= 3)
      note(pitch * 1.5, pitch * 1.53, 0.21, 0.026, "sine", 0.058);
  }
  if (hit) {
    texture(1600, 95, 0.58, 0.23);
    note(127, 36, 0.6, 0.22, "triangle");
  }
  if (q.stage!.live && [6, 8, 10].includes(id)) {
    for (const mark of [8, 9, 10])
      if (Math.floor((t - mark) / 11) > Math.floor((prev - mark) / 11)) {
        if (mark === 10) {
          texture(id === 10 ? 660 : 1800, 128, 0.53, 0.18);
          note(id === 6 ? 165 : 112, 38, 0.52, 0.13, "triangle");
        } else note(580, 870, 0.18, 0.045, "sine");
      }
  }
  if (Math.floor(t / 4.5) === Math.floor(prev / 4.5)) return;
  const pan = Math.floor(t / 4.5) % 2 ? 0.56 : -0.56;
  if (id === 5) {
    texture(3400, 560, 1.4, 0.033);
    note(184, 71, 1.69, 0.024, "triangle", 0, pan);
  }
  if (id === 6) {
    texture(330, 1700, 2.6, 0.068);
    note(156, 148, 1.98, 0.03, "sine", 0.3, pan);
  }
  if (id === 7) {
    for (const h of [587, 880, 1174])
      note(h, h * 0.997, 2.3, 0.018, "sine", (h - 587) * 0.00035, pan);
  }
  if (id === 8) {
    texture(163, 463, 1.44, 0.095);
    note(85, 50, 1.28, 0.044, "triangle");
  }
  if (id === 9) {
    texture(360, 1140, 3, 0.043, 3);
    note(1376, 1364, 1.33, 0.012, "sine", 0.45, pan);
  }
  if (id === 10) {
    texture(880, 1440, 2.9, 0.034);
    for (let i = 0; i < 3; i++)
      note(1700 - i * 140, 920, 0.18, 0.017, "sine", i * 0.25, pan);
  }
}
