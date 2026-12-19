import type { Brawl } from "./brawl";
import { sockets, hazard, behindCover } from "./scenery";
import { district } from "./worlds";
const tau = Math.PI * 2;

// Draw interaction cues in the same projected coordinates as the collision volumes.
export function worldFX(
  c: CanvasRenderingContext2D,
  q: Brawl,
  u: number,
  x: (a: number) => number,
  y: (a: number, b: number) => number,
  detail: number,
  reduced: boolean,
) {
  const stage = q.stage!,
    plan = stage.plan,
    s = q.scenery,
    theme = plan ? district(stage.id) : { accent: 0x78ecff };
  const { fan, vending, relay } = sockets(stage),
    { phase, z, warning } = hazard(stage, q.elapsed);
  const t = reduced ? 0 : q.elapsed;
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  function at(a: number, h: number, b: number) {
    c.setTransform(u, 0, 0, u, x(a), y(h, b));
    c.globalAlpha = 1;
    c.lineWidth = 0.068;
  }
  function ring(r: number, ry: number, color: string) {
    c.beginPath();
    c.strokeStyle = color;
    c.ellipse(0, 0, r, ry, 0, 0, tau);
    c.stroke();
  }
  function line(color: string, ...v: number[]) {
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(v[0], v[1]);
    for (let i = 2; i < v.length; i += 2) c.lineTo(v[i], v[i + 1]);
    c.stroke();
  }
  const glow = "#" + theme.accent.toString(16).padStart(6, "0");
  const danger =
    stage.live && [6, 8, 10].includes(stage.id) && phase >= 10 && phase < 10.54;
  if (warning || danger) {
    const r = 9.21 * stage.width - Math.abs(z),
      h = Math.abs(y(0, z) - y(0, z - 1.6)) / u;
    const shade =
      stage.id === 10 ? "#bcff4e" : stage.id === 8 ? "#ff6118" : "#ffbc54";
    at(stage.center, 0.08, z);
    c.globalAlpha = danger ? 0.62 : 0.18 + Math.max(0, phase - 8) * 0.09;
    c.fillStyle = shade;
    c.fillRect(-r, -h, 2 * r, 2 * h);
    c.globalAlpha = 0.93;
    for (const sign of [-1, 1]) {
      line(shade, -r, h * sign, r, h * sign);
      if (warning)
        line("#fff9ca", sign * r, 0, sign * r * (10 - phase) * 0.5, 0);
    }
    for (let i = -Math.floor(r); i <= r; i += 2) {
      if (!danger) line(shade, i - 0.33, 0.25, i, -0.2, i + 0.33, 0.25);
      else if (stage.id !== 6) {
        const v = reduced
          ? 1
          : Math.sin(((phase - 10) * Math.PI) / 0.54) * (2.4 + Math.cos(i * 4));
        c.fillStyle = shade;
        c.beginPath();
        c.moveTo(i - 0.65, 0.3);
        c.quadraticCurveTo(i, -v * 0.33, i + 0.45, -v);
        c.lineTo(i + 0.5, 0.3);
        c.fill();
        line("#fffac6", i, 0.25, i + 0.35, -0.75 * v);
      }
    }
    if (stage.id === 6 && !reduced && phase >= 9.24) {
      for (const sign of [-1, 1]) {
        const p = Math.min(1, (phase - 9.24) / 0.76);
        for (let j = 0; j < 4; j++) {
          const a = sign * (r * (1 - p) + j * 3),
            b = -Math.sin(p * Math.PI) * (3 + j * 0.38);
          line(shade, a + sign * 1.7, b - 0.4, a, b);
          c.fillStyle = "#301529";
          c.beginPath();
          c.arc(a, b, 0.36, 0, tau);
          c.fill();
          c.stroke();
        }
      }
    }
  }
  c.globalCompositeOperation = "lighter";
  const f = q.player,
    target = f.rival;
  if (!q.countdown && q.winner === null && f.lives) {
    if (
      target.lives &&
      !target.safe &&
      !q.settings.party &&
      Math.hypot(target.x - f.x, target.z - f.z, target.y - f.y) < 7.6 &&
      !behindCover(stage, f, target)
    ) {
      at(target.x, target.y + 0.08, target.z);
      c.lineWidth = 0.087;
      for (const side of [-1, 1]) {
        const a = side * (1.32 * target.size + 0.06 * Math.cos(t * 5));
        line("#ffac51", a, -0.23, a + side * 0.31, 0, a, 0.23);
      }
    }
    for (const [point, cd, period, tint] of [
      [relay, s.relay, 8, "#76dcff"],
      [vending, s.vending, 10, "#80ffa7"],
    ] as const) {
      const near = Math.hypot(f.x - point.x, f.z - point.z) < 3 && f.y < 1.5;
      at(point.x, 0.09, point.z);
      if (cd > 0) {
        c.strokeStyle = tint;
        c.globalAlpha = 0.65;
        c.beginPath();
        c.ellipse(
          0,
          0,
          1,
          0.52,
          0,
          -Math.PI / 2,
          tau * (1 - cd / period) - Math.PI / 2,
        );
        c.stroke();
      } else {
        c.globalAlpha = near ? 0.86 : 0.37;
        ring(1.05, 0.55, tint);
        if (near) {
          c.lineWidth = 0.11;
          line(tint, -0.33, -2.95, 0, -2.67, 0.33, -2.95);
        }
      }
    }
  }
  // Light strips follow the projected front lips. Leave the walkable centres clear.
  if (plan && detail && stage.id === 5) {
    for (const [i, l] of plan.slice(0, 4).entries()) {
      at(l.x, l.y - 0.095, l.z);
      const b = (y(l.y, l.z + l.w) - y(l.y, l.z)) / u;
      const shade = ["#06caff", "#ff19cf", "#ff5825", "#ffb819"][i];
      for (const thickness of [0.32, 0.084]) {
        c.lineWidth = thickness;
        c.globalAlpha = thickness > 0.2 ? 0.19 : 0.75;
        line(shade, -l.w, 0, 0, b, l.w, 0);
      }
    }
  }
  const { pipe, sign } = sockets(stage);
  for (const item of q.cargo) {
    if (item.supply && item.reset > 1.5) {
      at(item.x, 0.89 + 0.16 * Math.sin(t * 4), item.z);
      c.globalAlpha = item.reset > 6.5 ? 0.48 : 1;
      c.fillStyle = "#00965a";
      c.fillRect(-0.47, -0.47, 0.94, 0.94);
      c.strokeStyle = "#aaff99";
      c.strokeRect(-0.48, -0.48, 0.96, 0.96);
      c.lineWidth = 0.16;
      line("#ffffff", -0.25, 0, 0.25, 0);
      line("#ffffff", 0, -0.25, 0, 0.25);
      c.lineWidth = 0.06;
      ring(0.78, 0.78, "#65ff7c");
    } else if (item.fuse > 0) {
      at(item.x, item.y + 0.1, item.z);
      c.lineWidth = 0.13;
      ring(4.6, 2.5, "#ff4627");
      ring(
        reduced ? 1 : item.fuse * 12,
        reduced ? 0.6 : item.fuse * 6.6,
        "#ffdc61",
      );
    }
  }
  if (s.sign > 8.25 && !reduced) {
    at(sign.x, 1.48, sign.z);
    const p = (9 - s.sign) / 0.75;
    c.globalAlpha = 1 - p;
    for (let j = 0; j < (detail ? 16 : 6); j++) {
      const dx = Math.cos(j * 2.4) * p * 2.4,
        dy = Math.sin(j * 2.4) * p * 2 + 4 * p * p;
      line(j % 2 ? "#ffdc94" : "#96faff", dx * 0.78, dy * 0.76, dx, dy);
    }
  }
  if (s.pipe > 5.5) {
    at(pipe.x, 0.12, pipe.z);
    ring(1.58, 0.86, "#89fbff");
    if (!reduced)
      for (let i = 0; i < (detail ? 14 : 5); i++) {
        const p = (t * 1.3 + i * 0.618) % 1,
          dx = Math.sin(i * 12 + p * 4) * 0.61 * p;
        c.fillStyle = "#a5e4ff";
        c.globalAlpha = 0.34 * (1 - p);
        c.beginPath();
        c.arc(dx, -p * 4.4, 0.23 + p * 0.86, 0, tau);
        c.fill();
        c.globalAlpha = 0.82 * (1 - p);
        line("#cbf9ff", dx, -p * 3.7, dx, -p * 4.35);
      }
  }
  if (plan && stage.id === 9)
    for (const l of plan.slice(-2)) {
      const cd = l.x < stage.center ? s.iceLeft : s.iceRight;
      if (!cd) continue;
      at(l.x, l.y + 0.04, l.z);
      const dz = (y(l.y, l.z + l.depth) - y(l.y, l.z)) / u;
      if (cd > 4) {
        const radius = reduced ? 1 : Math.min(1, (5.6 - cd) * 1.3);
        for (let i = 0; i < 8; i++) {
          const a = i * 2.4,
            dx = l.w * Math.cos(a) * radius,
            dy = dz * Math.sin(a) * radius;
          line(
            "#ff814e",
            0,
            0,
            dx * 0.45 + 0.16,
            dy * 0.36,
            dx * 0.65 - 0.09,
            dy * 0.62,
            dx,
            dy,
          );
        }
      } else if (cd < 1) {
        c.globalAlpha = 0.66;
        c.strokeStyle = "#92faff";
        c.strokeRect(-l.w, -dz, l.w * 2, dz * 2);
      }
    }
  c.globalAlpha = 1;
  if (s.cell > 0) {
    at(vending.x, 1.1 + 0.18 * Math.sin(t * 5), vending.z + (plan ? 1.6 : 0));
    c.lineWidth = 0.12;
    ring(0.67, 0.67, "#54ff76");
    line("#b7ff56", 0.17, -0.45, -0.2, 0, 0.2, 0, -0.15, 0.45);
  }
  if (s.relay > 7.45) {
    at(relay.x, 0.26, relay.z);
    const p = reduced ? 1 : (8 - s.relay) / 0.55;
    ring(5.4 * p, 3.1 * p, "#52eeff");
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10,
        dx = 5.4 * p * Math.cos(a),
        dy = 3.1 * p * Math.sin(a);
      line(
        "#72bdff",
        dx * 0.28,
        dy * 0.28,
        dx * 0.65 + 0.34,
        dy * 0.65 - 0.46,
        dx,
        dy,
      );
    }
  }
  if (s.burst > 0) {
    const p = reduced ? 0.55 : 1 - s.burst / 0.54;
    at(s.blastX, s.blastY, s.blastZ);
    c.globalAlpha = 1 - p;
    c.lineWidth = 0.26;
    ring(0.4 + 4.2 * p, 0.3 + 2.5 * p, "#ff6220");
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4,
        r = p * (3 + (i % 4)),
        dx = Math.cos(a) * r,
        dy = Math.sin(a) * r * 0.71 - 6 * p * (1 - p);
      line(i % 2 ? "#ffad27" : "#ff632a", dx * 0.64, dy * 0.65, dx, dy);
    }
  }
  if (reduced || !plan) {
    c.restore();
    return;
  }
  if (s.broken > 4.28) {
    const bridge = plan[4],
      p = (5 - s.broken) / 0.72;
    for (let j = 0; j < (detail ? 49 : 16); j++) {
      at(
        bridge.x + bridge.w * Math.sin(j * 8),
        6 - 8 * p * p,
        bridge.z + 2 * Math.cos(j * 2),
      );
      c.rotate(j + p * 7);
      c.globalAlpha = 1 - p;
      c.fillStyle = "#67faff";
      c.beginPath();
      c.moveTo(-0.28, 0);
      c.lineTo(0.27, 0.14);
      c.lineTo(0.12, -0.41);
      c.fill();
    }
  }
  for (let i = 0; i < 3; i++) {
    const p = (t * 1.08 + i / 3) % 1;
    at(fan.x, 3 * p, fan.z);
    c.globalAlpha = (1 - p) * 0.56;
    ring(1.15 - 0.5 * p, 0.47, glow);
  }
  if (!detail) {
    c.restore();
    return;
  }
  for (let i = 0; i < 2; i++) {
    const l = plan[i],
      a = l.x + (i ? 1 : -1) * l.w * 0.72;
    if (stage.id === 5 || stage.id === 8) {
      for (let j = 0; j < 9; j++) {
        const p = (t * 0.43 + j / 9) % 1;
        at(a + 0.35 * Math.sin(j + p * 4), l.y + p * 4, l.z);
        c.globalAlpha = 0.085 * Math.sin(Math.PI * p);
        c.fillStyle = "#b6ddff";
        c.beginPath();
        c.arc(0, 0, 0.24 + p * 0.66, 0, tau);
        c.fill();
      }
    }
    if (stage.id === 5) {
      at(a, l.y + 1.6 + 0.23 * Math.sin(t * 2), l.z);
      c.globalAlpha = Math.sin(t * 9 + i) > 0.91 ? 0.18 : 0.72;
      for (let j = 0; j < 3; j++)
        line(
          i ? "#ff39a7" : glow,
          -0.45,
          j * 0.32,
          0,
          j * 0.32 - 0.24,
          0.45,
          j * 0.32,
        );
    }
  }
  if (stage.id === 5)
    for (let j = 0; j < 28; j++) {
      const p = (t * 1.8 + j * 0.517) % 1;
      const dx =
        stage.width *
        4.3 *
        Math.sin(j * 17 + Math.floor(t * 1.8 + j * 0.517) * 7);
      at(stage.center + dx, 0.05, stage.width * 4.4 * Math.cos(j * 2.4));
      c.globalAlpha = 0.36 * (1 - p);
      c.lineWidth = 0.032;
      ring(0.05 + p * 0.38, 0.03 + p * 0.18, "#8dd7ff");
    }
  c.restore();
}

export function signature(
  c: CanvasRenderingContext2D,
  id: number,
  t: number,
  color: string,
) {
  c.save();
  c.translate(0, -1.44);
  c.lineWidth = 0.09;
  c.strokeStyle = color;
  c.fillStyle = color;
  const r = 1.28 + 3.72 * t;
  for (let j = 0; j < 8; j++) {
    c.save();
    c.rotate((j * tau) / 8 + t * (id === 3 ? 0.3 : 2));
    c.beginPath();
    if (id === 0) {
      c.moveTo(0.63, 0);
      for (let k = 1; k < 7; k++)
        c.lineTo(0.63 + (r * k) / 6, Math.sin(29 * t + j + k * 3) * 0.33);
    } else if (id === 1) {
      c.arc(0, 0, r + 0.36 * (j % 2), 0, 0.59);
      c.arc(0, 0, r - 0.54, 0.59, 0, true);
      c.fill();
    } else if (id === 2) {
      c.moveTo(0.92, 0);
      c.lineTo(r + 1.55, 0);
      c.lineTo(1.74, 0.18);
      c.lineTo(1.74, -0.18);
      c.closePath();
      c.fill();
    } else if (id === 3) {
      c.moveTo(0.73, 0);
      c.lineTo(r - 0.42, -0.3);
      c.lineTo(r + 0.76, 0);
      c.lineTo(r - 0.42, 0.3);
      c.closePath();
      c.moveTo(0.73, 0);
      c.lineTo(r + 0.76, 0);
    } else {
      c.moveTo(0.64, 0.2);
      c.bezierCurveTo(r, -0.48, r + 0.7, 1.2, r * 0.66, 2.31);
      c.quadraticCurveTo(r, 1.17, 0.64, 0.2);
      c.fill();
    }
    c.stroke();
    c.restore();
  }
  c.restore();
}
