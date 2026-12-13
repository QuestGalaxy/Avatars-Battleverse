import { clamp } from "./sim.ts";

// Different enter and exit angles keep tiny thumb movements near an axis
// from switching between straight and diagonal follow-ups.
export function stickVector(
  x: number,
  y: number,
  sensitivity: number,
  prevX: number,
  prevY: number,
) {
  const radius = Math.hypot(x, y);
  if (radius <= 0.12) return [0, 0];
  const gain = clamp((radius - 0.12) / [1.04, 0.81, 0.61][sensitivity]);
  const horizontal = Math.abs(x),
    vertical = Math.abs(y);
  if (horizontal < vertical * (prevY && !prevX ? 0.38 : 0.26))
    return [0, Math.sign(y) * gain];
  if (vertical < horizontal * (prevX && !prevY ? 0.44 : 0.31))
    return [Math.sign(x) * gain, 0];
  return [(gain * x) / radius, (gain * y) / radius];
}
