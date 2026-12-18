import { pitch, up, project } from "./layout";
export { pitch, up, project };
type C = CanvasRenderingContext2D;
export function surface(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el.getContext("2d")!;
}
export function line(
  c: C,
  x: number,
  y: number,
  u: number,
  v: number,
  color: string,
  width = 0.05,
  glow = 0,
) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.shadowColor = color;
  c.shadowBlur = glow;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
  c.shadowBlur = 0;
}
export function aura(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
import type { District } from "./map";
export async function district(m: District) {
  const image = new Image();
  image.src = "/district-" + m.size + ".webp";
  await image.decode();
  const { width, height, scale, origin } = m.layout;
  if (image.naturalWidth !== width || image.naturalHeight !== height)
    throw Error("District projection mismatch");
  // Continue sky and skyline outside the original crop for tall/wide viewports.
  const pad = 240;
  const c = surface(width + 2 * pad, height + 2 * pad);
  c.translate(pad, pad);
  c.filter = "blur(15px)";
  c.drawImage(image, 0, 0, width, 100, 0, -pad, width, pad + 30);
  c.drawImage(
    image,
    0,
    height - 80,
    width,
    80,
    0,
    height - 30,
    width,
    pad + 30,
  );
  for (const side of [0, 1])
    c.drawImage(
      image,
      side * (width - 12),
      0,
      12,
      height,
      side ? width - 20 : -pad,
      0,
      pad + 20,
      height,
    );
  c.filter = "none";
  c.drawImage(image, 0, 0);
  c.globalCompositeOperation = "destination-in";
  for (const horizontal of [true, false]) {
    const g = horizontal
      ? c.createLinearGradient(-pad, 0, width + pad, 0)
      : c.createLinearGradient(0, -pad, 0, height + pad);
    const stop = pad / ((horizontal ? width : height) + 2 * pad);
    g.addColorStop(0, "transparent");
    g.addColorStop(stop, "black");
    g.addColorStop(1 - stop, "black");
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(-pad, -pad, width + pad * 2, height + pad * 2);
  }
  return {
    canvas: c.canvas,
    x: -(width / 2 + pad) / scale,
    y: -(origin + pad) / scale,
    w: c.canvas.width / scale,
    h: c.canvas.height / scale,
  };
}
export function crate(c: C, x: number, y: number) {
  c.save();
  c.translate(x, y);
  c.fillStyle = "#08051bbe";
  c.beginPath();
  c.ellipse(0.15, 0, 0.83, 0.34, 0, 0, 7);
  c.fill();
  for (const side of [-1, 1]) {
    c.save();
    c.transform(side, -0.42, 0.02, 1, 0, 0.17);
    const g = c.createLinearGradient(0, -1, 0.63, 0);
    g.addColorStop(0, "#ed9457");
    g.addColorStop(1, side === 1 ? "#522132" : "#9a4027");
    c.fillStyle = g;
    c.fillRect(0, -1.03, 0.63, 1);
    for (const s of [0, 0.21, 0.42]) line(c, s, -1, s, 0, "#341536", 0.03);
    line(c, 0.05, -0.95, 0.58, -0.14, "#371533", 0.12);
    line(c, 0.05, -0.95, 0.58, -0.14, "#eb9455", 0.07);
    c.strokeStyle = "#f19b60";
    c.lineWidth = 0.07;
    c.strokeRect(0, -1, 0.63, 1);
    c.restore();
  }
  c.fillStyle = "#9a4934";
  c.beginPath();
  c.moveTo(0, -0.84);
  c.lineTo(-0.64, -1.1);
  c.lineTo(0, -1.4);
  c.lineTo(0.64, -1.1);
  c.closePath();
  c.fill();
  c.strokeStyle = "#ffc68b";
  c.lineWidth = 0.07;
  c.stroke();
  line(c, -0.5, -1.1, 0.5, -1.1, "#ffd695", 0.05);
  c.restore();
}
export function pad(c: C, x: number, y: number, time: number) {
  c.save();
  c.translate(x, y);
  c.scale(1, pitch);
  c.rotate(-0.52);
  c.fillStyle = "#0c1231";
  c.fillRect(-1.4, -1.1, 2.8, 2.2);
  c.strokeStyle = "#d6a873";
  c.lineWidth = 0.1;
  c.strokeRect(-1.4, -1.1, 2.8, 2.2);
  for (let j = -1; j <= 1; j++)
    for (const s of [-1, 1]) {
      c.globalAlpha = 0.75 + 0.25 * Math.cos(time * 6 - j * 1.7);
      line(c, j * 0.65 + 0.3, 0, j * 0.65 - 0.2, s * 0.72, "#19dfff", 0.3, 12);
      line(c, j * 0.65 + 0.3, 0, j * 0.65 - 0.2, s * 0.72, "white", 0.09);
    }
  c.restore();
}

import type { Effect } from "./game";
export function impact(c: C, e: Effect, reduce: boolean) {
  const x = e.x,
    v = project(e.z, e.y) - 1.55,
    u = e.age / 0.55,
    power = e.type === "power",
    size = power ? 1.7 : 1;
  c.save();
  c.globalAlpha = (1 - u) ** 2;
  c.globalCompositeOperation = "lighter";
  if (e.from && !reduce) {
    const a = e.from.x,
      b = project(e.from.z, e.from.y) - 1.55;
    const theta = Math.atan2(v - b, x - a);
    c.save();
    c.translate(x, v);
    c.rotate(theta);
    const len = Math.hypot(x - a, v - b);
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(-len, 0);
      c.quadraticCurveTo(
        -len * 0.44,
        -size * (0.42 + j * 0.25) * (1 - u),
        0,
        0.1 * j,
      );
      c.lineWidth = j === 1 ? 0.08 : 0.04;
      c.strokeStyle = j === 1 ? "#fff8d4" : e.color;
      c.shadowColor = e.color;
      c.shadowBlur = 9;
      c.stroke();
    }
    c.restore();
  }
  aura(c, x, v, size * (1.5 + u), e.color);
  if (!reduce) {
    for (let j = 0; j < 14; j++) {
      const theta = j * 2.4,
        d = (0.25 + u * 3.6) * size * (0.6 + (j % 4) * 0.18);
      const dx = Math.cos(theta),
        dy = Math.sin(theta);
      line(
        c,
        x + dx * d,
        v + dy * d,
        x + dx * (d + 0.45),
        v + dy * (d + 0.45),
        j % 3 ? e.color : "#fff3a5",
        0.065,
      );
    }
    if (power || e.type === "ko") {
      c.lineWidth = 0.095;
      c.strokeStyle = e.color;
      c.beginPath();
      c.ellipse(x, v + 1.5, 1 + u * 4, 0.6 + u * 2.3, 0, 0, 7);
      c.stroke();
    }
  }
  c.restore();
}

// World-space signatures share combat coordinates and the camera transform.
export function signature(c: C, e: Effect, hero: number, reduce: boolean) {
  const t = e.age / 0.55;
  if (reduce || !e.from) return;
  const x = e.x,
    y = project(e.z, e.y) - 1.5;
  const sx = e.from.x,
    sy = project(e.from.z, e.from.y) - 1.5;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = (1 - t) ** 1.55;
  c.shadowColor = e.color;
  c.shadowBlur = 10;
  c.strokeStyle = e.color;
  if (hero === 0) {
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(sx, sy);
      for (let i = 1; i <= 12; i++) {
        const f = i / 12,
          jitter = Math.sin(Math.PI * f) * Math.sin(i * 73 + t * 18) * s;
        c.lineTo(
          sx + (x - sx) * f + jitter * 0.42,
          sy + (y - sy) * f + jitter * 0.9,
        );
      }
      c.lineWidth = 0.095;
      c.stroke();
    }
  } else if (hero === 1) {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        r = 1.1 + 3.2 * t;
      line(
        c,
        x,
        y + 1.45,
        x + r * Math.cos(a),
        y + 1.45 + r * 0.56 * Math.sin(a),
        e.color,
        0.13,
        10,
      );
    }
  } else if (hero === 2) {
    for (let i = 0; i < 5; i++) {
      const a = t * 7 + i * 1.25;
      c.beginPath();
      c.ellipse(
        x,
        y + 1 - i * 0.62,
        1.55 + i * 0.29 + t,
        0.55,
        -0.21,
        a,
        a + 4,
      );
      c.lineWidth = 0.11;
      c.stroke();
    }
  } else if (hero === 3) {
    for (let i = 0; i < 8; i++) {
      const f = (i * Math.PI) / 4;
      c.save();
      c.translate(x, y);
      c.rotate(f);
      c.fillStyle = "#a2faff";
      c.beginPath();
      c.moveTo(0, 1 + t);
      c.lineTo(0.28, 1.65 + t);
      c.lineTo(0, 2.7 + t * 2);
      c.lineTo(-0.28, 1.65 + t);
      c.fill();
      c.restore();
    }
  } else {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        r = (0.44 + t * 3.1) * (1 + (i % 3) * 0.25);
      aura(
        c,
        x + Math.cos(a) * r,
        y + Math.sin(a) * r - t,
        1.1 - t * 0.6,
        i % 2 ? "#ff5213" : "#ffb134",
      );
    }
  }
  c.restore();
}

// The arc follows the attack vector in the same projection as the skeleton.
// A tapered tip keeps the face readable through the short impact hold.
export function slash(
  c: C,
  x: number,
  y: number,
  heading: number,
  force: number,
  color: string,
  heavy: boolean,
) {
  const k = Math.min(1, force * 1.95);
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(Math.cos(heading) * pitch, Math.sin(heading)));
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = k * 0.83;
  c.scale(heavy ? 1.28 : 1, 0.76);
  for (let i = 0; i < 2; i++) {
    const r = 1.58 + k * 0.85 + i * 0.23;
    c.beginPath();
    c.moveTo(0.55, -1.76);
    c.bezierCurveTo(r + 0.34, -1.35, r + 0.52, 1.2, 0.2, 1.72);
    c.bezierCurveTo(r - 0.21, 1.04, r + 0.12, -1.19, 0.55, -1.76);
    c.fillStyle = i ? color : "#fffbea";
    c.shadowColor = color;
    c.shadowBlur = i ? 9 : 4;
    c.fill();
  }
  c.restore();
}

export function vortex(
  c: C,
  x: number,
  y: number,
  charge: number,
  hero: number,
  color: string,
) {
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = 0.38 + 0.57 * charge;
  const turn = charge * Math.PI * 2;
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.094 + turn,
      r = 2.45 - charge * 0.55 + i * 0.11;
    c.beginPath();
    c.ellipse(
      0,
      0,
      r,
      r * 0.44,
      hero === 2 ? -0.34 : 0.03,
      angle,
      angle + 1.58,
    );
    c.lineWidth = 0.048 + charge * 0.054;
    c.strokeStyle = i === 1 ? "#ffffee" : color;
    c.shadowColor = color;
    c.shadowBlur = 8;
    c.stroke();
  }
  c.shadowBlur = 0;
  for (let i = 0; i < 18; i++) {
    const t = (charge + i * 0.618) % 1,
      angle = i * 2.4 + turn * 0.52;
    const r = 2.65 - t * 1.38;
    const px = r * Math.cos(angle),
      py = r * 0.39 * Math.sin(angle) - t * 2.6;
    line(
      c,
      px,
      py,
      px + 0.13 * Math.sin(angle),
      py + 0.08 + t * 0.23,
      i % 4 ? color : "#ffffff",
      0.045 + 0.045 * t,
    );
  }
  c.restore();
}
