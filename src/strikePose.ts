import { clip } from "./motion.ts";
import { smooth, clamp, type Sim } from "./sim.ts";

const high = new Set(["upper", "rise", "vault", "linkSky"]);
const low = new Set([
  "sweep",
  "plunge",
  "meteor",
  "quake",
  "dive",
  "linkFloor",
]);
const heavy = new Set([
  "finish",
  "crush",
  "smash",
  "counter",
  "airEnd",
  "reversal",
  "riposte",
]);
// Add secondary motion around the authored active frames, including precision clips.
// Use simulation time so hit-stop, slow motion and re-simulation preserve the pose.
export function strikePose(g: Sim) {
  const ultimate = g.punch < 0;
  if (ultimate && g.storm < 0) return;
  const [start, length, rows] = ultimate ? ([34, 10, null] as const) : clip(g);
  const frame = 60 * (ultimate ? g.storm : g.punch);
  const end = rows ? rows.length - 1 : 82;
  const contact = start + length * 0.5;
  const load = Math.sin(Math.PI * clamp(frame / Math.max(1, start))) ** 2;
  const snap =
    smooth((frame - start * 0.48) / (contact - start * 0.48)) *
    (1 - smooth((frame - contact) / Math.max(1, (end - contact) * 0.52)));
  const recoil =
    Math.sin(Math.PI * clamp((frame - contact) / Math.max(1, end - contact))) **
    2;
  const power =
    [1, 1.22, 0.86, 0.94, 1.1][g.hero] *
    (ultimate ? 1.4 : heavy.has(g.action) ? 1.23 : 1);
  const pitch = ultimate
    ? 0
    : high.has(g.action)
      ? 1
      : low.has(g.action)
        ? -1
        : 0;
  return {
    load: load * power,
    snap: snap * power,
    recoil: recoil * power,
    pitch,
  };
}
