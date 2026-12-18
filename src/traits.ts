import type { Fighter } from "./duel";
import { styles } from "./duel";
import { clamp } from "./sim";
export function drawTraits(
  c: CanvasRenderingContext2D,
  f: Fighter,
  x: (n: number) => number,
  y: (n: number) => number,
  u: number,
  reduced: boolean,
) {
  if (!(
    f.shelf ||
    f.ward ||
    f.signatureTime ||
    f.lava ||
    f.mine ||
    f.blink ||
    f.armor ||
    f.gliding ||
    f.overheat
  ))
    return;
  c.save();
  c.translate(x(f.x), y(f.y));
  c.scale(u, -u);
  const elevation = (height: number, z: number) =>
    f.neon
      ? (height - f.y) * Math.sqrt(2 / 3) - (z - f.z) / Math.sqrt(3)
      : height - f.y;
  const ink = styles[f.hero].color,
    t = reduced ? 0 : f.t;
  c.lineJoin = "round";
  c.lineCap = "round";
  if (f.shelf || f.ward) {
    c.save();
    const wall = f.ward > 0;
    c.translate(
      (wall ? f.wallX : f.shelfX) - f.x,
      elevation(wall ? f.wallY : f.shelfY, wall ? f.wallZ : f.shelfZ),
    );
    if (wall) {
      c.translate(0, 1.75);
      c.rotate(Math.PI / 2);
    }
    c.strokeStyle = "#ddffff";
    c.fillStyle = "#358affad";
    c.lineWidth = 0.068;
    c.beginPath();
    c.moveTo(-1.83, 0);
    c.lineTo(1.83, 0);
    for (let i = 0; i <= 12; i++)
      c.lineTo(
        1.83 - i * 0.305,
        -0.11 - (i % 2) * (0.14 + 0.22 * Math.sin(0.78 * i) ** 2),
      );
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  if (f.mine || f.lava) {
    for (const mine of [false, true]) {
      if (mine ? !f.mine : !f.lava) continue;
      const dx = (mine ? f.mineX : f.lavaX) - f.x,
        dy = elevation(mine ? f.mineY : f.lavaY, mine ? f.mineZ : f.lavaZ);
      c.beginPath();
      c.ellipse(dx, dy + 0.14, mine ? 0.56 : 1.58, 0.2, 0, 0, Math.PI * 2);
      c.fillStyle = "#fa381aab";
      c.fill();
      c.lineWidth = 0.07;
      c.strokeStyle = "#ffdb51";
      c.stroke();
      for (let j = -3; j < 4; j++) {
        c.fillStyle = "#ffe978";
        c.fillRect(
          dx + j * (mine ? 0.11 : 0.4),
          dy + 0.17,
          0.08,
          0.28 + 0.22 * Math.cos(t * 14 + j * 9),
        );
      }
    }
  }
  if (f.blink && !reduced) {
    c.strokeStyle = "#89ffff";
    c.lineWidth = 0.068;
    c.globalAlpha = clamp(f.blink * 5);
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(0, 1 + j * 0.42);
      c.quadraticCurveTo(
        (f.fromX - f.x) * 0.5,
        0.5 + j * 0.72,
        f.fromX - f.x,
        1.4 + j * 0.22,
      );
      c.stroke();
    }
  }
  if (f.signatureTime || f.armor || f.gliding || f.overheat) {
    c.strokeStyle = f.overheat ? "#ffac2e" : ink;
    c.lineWidth = 0.089;
    c.globalAlpha = 0.78;
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      const a = t * 5 + j * 2.094;
      c.ellipse(
        0,
        1.65,
        1.93,
        f.armor ? 2.13 : 0.56,
        0.19 * f.dir,
        a,
        a + 1.57,
      );
      c.stroke();
    }
  }
  c.restore();
}
