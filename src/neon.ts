import type { Fighter } from "./duel.ts";

// Screen-aligned ground axes. Rotating a square deck 45° gives |dx|+|dz| <= radius.
export function districtPlan(x: number, r: number) {
  const deck = (x: number, y: number, z: number, w: number, depth = 0) => ({
    x,
    y,
    z,
    w,
    depth,
  });
  const roofs = [-1, 1].map((s) =>
    deck(x + s * r * 0.44, 3.6, -r * 0.31, r * 0.28),
  );
  const kiosks = [-1, 1].map((s) =>
    deck(x + s * r * 0.49, 1.8, r * 0.245, r * 0.165),
  );
  const bridge = deck(x, 6, -r * 0.55, r * 0.44, 2.15);
  const terrace = deck(x, 6, -r * 0.76, r * 0.24, r * 0.13);
  const stairs = (x: number, top: number, end: number, n: number) =>
    Array.from({ length: n }, (_, i) =>
      deck(x, (top * (i + 1)) / n, end + (n - i - 0.5) * 0.49, 1.55, 0.245),
    );
  return [
    ...roofs,
    ...kiosks,
    bridge,
    terrace,
    ...stairs(x, 6, bridge.z + bridge.depth, 15),
    ...roofs.flatMap((l, i) =>
      stairs(l.x + (i ? -2.5 : 2.5), 3.6, l.z + l.w - 2.85, 9),
    ),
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
  if (f.free && !f.grapple && !f.hang && !f.roll && !f.dash) {
    const target = f.guard ? 0 : (-forward / length) * speed;
    f.vz += (target - f.vz) * (1 - Math.exp(-d * (f.ground ? 24 : 10)));
  } else f.vz *= Math.exp(-d * (f.launched ? 1 : 10));
  const next = f.z + f.vz * d;
  // Stop at building walls until a jump clears the lip. The bridge has open space below it.
  const blocked = decks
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
