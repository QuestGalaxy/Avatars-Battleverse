import { district } from "./worlds.ts";
import type { Fighter } from "./duel.ts";

// Screen-aligned ground axes. Rotating a square deck 45° gives |dx|+|dz| <= radius.
export function districtPlan(x: number, r: number, id = 5) {
  const [rx, rz, rw, kx, kz, kw, bz, bw] = district(id).layout;
  const deck = (x: number, y: number, z: number, w: number, depth = 0) => ({
    x,
    y,
    z,
    w,
    depth,
    hidden: false,
    extension: false,
  });
  const roofs = [-1, 1].map((s) => deck(x + s * r * rx, 3.6, -r * rz, r * rw));
  const kiosks = [-1, 1].map((s) => deck(x + s * r * kx, 1.8, r * kz, r * kw));
  const bridge = deck(x, 6, -r * bz, r * bw, 2.15);
  const terrace = deck(x, 6, -r * (bz + 0.19), r * 0.24, r * 0.14);
  const stairs = (x: number, top: number, end: number, n: number) =>
    Array.from({ length: n }, (_, i) =>
      deck(x, (top * (i + 1)) / n, end + (n - i - 0.5) * 0.49, 1.55, 0.245),
    );
  return [
    ...roofs,
    ...kiosks,
    bridge,
    terrace,
    deck(x - r * 0.17, 2.25, r * 0.44, 2.05, 1.16),
    deck(x + r * 0.17, 0.08, r * 0.44, 1.84, 1.24),
    ...stairs(x, 6, bridge.z + bridge.depth, 15),
    ...roofs.flatMap((l, i) =>
      stairs(l.x + (i ? -2.5 : 2.5), 3.6, l.z + l.w - 2.85, 9),
    ),
    // Extra walkable surfaces with the same bounds used for the deck mesh.
    ...[-1, 1].flatMap((side) => {
      const ledge = (
        dx: number,
        height: number,
        dz: number,
        w: number,
        b: number,
      ) => ({
        ...deck(x + r * dx * side, height, r * dz, w, b),
        extension: true,
      });
      switch (id) {
        case 6:
          return [ledge(0.78, 1.12, 0.19, 1.48, r * 0.22)]; // side piers
        case 7:
          return [
            ledge(0.75, 3.35, 0.27, 2, 1.86),
            ledge(0.81, 5.6, -0.11, 1.59, 1.49),
          ];
        case 8:
          return [ledge(0.5, 3.65, 0.49, r * 0.13, 1.28)];
        case 9:
          return [ledge(0.69, 1.44, -0.26, 1.96, r * 0.13)];
        case 10:
          return [
            ledge(0.56, 2.85, 0.46, 1.76, 1.69),
            ledge(0.34, 1.4, 0.62, 1.5, 1.38),
          ];
        default:
          return [];
      }
    }),
  ];
}

export function section(
  center: number,
  r: number,
  decks: ReturnType<typeof districtPlan>,
  z: number,
) {
  const lines: number[][] = [];
  for (const l of decks) {
    if (l.hidden) continue;
    const dz = Math.abs(z - l.z);
    const w = l.depth ? (dz <= l.depth + 0.0001 ? l.w : -1) : l.w - dz;
    if (w >= 0) lines.push([l.x - w, l.x + w, l.y]);
  }
  const w = r - Math.abs(z);
  if (w >= 0) lines.push([center - w, center + w, 0]);
  return lines.sort((a, b) => b[2] - a[2]);
}

// A launch rebounds once. Walking into a facade simply stops that axis.
export function wallContact(f: Fighter, axis: "vx" | "vz") {
  if (f.launched && Math.abs(f[axis]) > 8 && f.performance !== "wallHit") {
    f[axis] *= -0.52;
    f.vy = Math.max(4.6, f.vy);
    f.ground = false;
    f.perform("wallHit", 0.34);
    f.sound("wall");
  } else f[axis] = 0;
}

export function travel(
  f: Fighter,
  axis: number,
  forward: number,
  d: number,
  center: number,
  r: number,
  decks: ReturnType<typeof districtPlan>,
) {
  const length = Math.max(1, Math.hypot(axis, forward));
  const speed = f.style.speed * f.stride * f.mobility;
  if (f.roll && !f.airRoll)
    f.vz =
      -f.rollY *
      [16, 12.1, 14.4, 13, 13.8][f.hero] *
      (f.roll < 0.065 ? 0.7 : 1);
  else if (f.recovery) {
    f.vz *= 1 - d * [3.6, 1.9, 1.3, 2.6, 2.3][f.hero];
    f.vz -= (forward / length) * d * [6, 4, 19, 11, 9][f.hero];
  } else if (f.free && !f.grapple && !f.hang && !f.roll && !f.dash) {
    const target = f.guard ? 0 : (-forward / length) * speed;
    f.vz +=
      (target - f.vz) *
      (1 - Math.exp(-d * (f.ground ? (f.slip ? 5.5 : 24) : 10)));
  } else f.vz *= Math.exp(-d * (f.launched ? 1 : 10));
  const next = f.z + f.vz * d;
  // Stop at building walls until a jump clears the lip. The bridge has open space below it.
  const cover = decks[6];
  const blocked =
    (cover &&
      f.y < cover.y - 0.41 &&
      Math.abs(f.x - cover.x) < cover.w &&
      Math.abs(next - cover.z) < cover.depth &&
      Math.abs(f.z - cover.z) >= cover.depth) ||
    decks
      .slice(0, 4)
      .some(
        (l) =>
          f.y < l.y - 0.41 &&
          Math.abs(f.x - l.x) + Math.abs(next - l.z) < l.w &&
          Math.abs(next - l.z) < Math.abs(f.z - l.z),
      );
  if (!blocked) f.z = next;
  else wallContact(f, "vz");
  f.walk += (Math.hypot(f.vx, f.vz) - Math.abs(f.vx)) * d * 1.97;
  f.terrain = section(center, r, decks, f.z);
  if (f.ground) {
    const step = f.terrain.find(
      ([a, b, y]) => a <= f.x && f.x <= b && Math.abs(f.y - y) <= 0.41,
    );
    if (step) f.y = step[2];
  }
  return axis / length;
}

// Don't push another fighter through a solid facade or off the edge of a tier.
export function pushOnDeck(
  f: Fighter,
  dx: number,
  dz: number,
  center: number,
  r: number,
  decks: ReturnType<typeof districtPlan>,
) {
  const x = f.x + dx,
    z = f.z + dz;
  if (f.ground) {
    const foot = section(center, r, decks, z);
    if (!foot.some(([a, b, y]) => x >= a && x <= b && Math.abs(f.y - y) < 0.01))
      return;
  }
  for (const i of [0, 1, 2, 3, 6]) {
    const l = decks[i];
    if (f.y >= l.y - 0.41) continue;
    const deep = (a: number, b: number) =>
      l.depth
        ? Math.max(Math.abs(a - l.x) - l.w, Math.abs(b - l.z) - l.depth)
        : Math.abs(a - l.x) + Math.abs(b - l.z) - l.w;
    if (deep(x, z) < Math.min(0, deep(f.x, f.z))) return;
  }
  f.x = x;
  f.z = z;
  if (dz) f.surfaces = f.terrain = section(center, r, decks, z);
}
