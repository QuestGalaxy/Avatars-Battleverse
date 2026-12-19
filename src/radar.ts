import type { Stage } from "./stage";
export function districtMap(
  c: CanvasRenderingContext2D,
  stage: Stage,
  x: (v: number) => number,
  z: (v: number) => number,
) {
  const r = 9.21 * stage.width;
  [
    { x: stage.center, z: 0, w: r, depth: 0 },
    ...stage.plan!.slice(0, 8),
    ...stage.plan!.filter((l) => l.extension),
  ].forEach((l, i) => {
    if (i === 5 && stage.plan![4].hidden) return;
    const color =
      [
        "#aaabdf",
        "#32efff",
        "#ff5eb7",
        "#ff6940",
        "#ffc75b",
        "#66ecff",
        "#ffc75b",
        "#ffbd50",
        "#75ffb9",
      ][i] ?? "#f8cc96";
    const corners = l.depth
      ? [
          [-l.w, -l.depth],
          [l.w, -l.depth],
          [l.w, l.depth],
          [-l.w, l.depth],
        ]
      : [
          [0, -l.w],
          [l.w, 0],
          [0, l.w],
          [-l.w, 0],
        ];
    c.beginPath();
    for (const [a, b] of corners) c.lineTo(x(l.x + a), z(l.z + b));
    c.closePath();
    c.strokeStyle = color;
    c.fillStyle = color + "44";
    c.fill();
    c.stroke();
  });
}
import type { Brawl } from "./brawl";
export function radar(
  q: Brawl,
  c: CanvasRenderingContext2D,
  inks: string[],
  focus: number,
  halfView: number,
) {
  const h = c.canvas.height,
    w = c.canvas.width;
  const center = w * 0.5,
    base = h * 0.956,
    s = Math.min(
      (w * 0.24) / (18.42 * q.width + 4),
      (h * 0.115) / (q.stage!.ceiling - 6),
    );
  const px = (x: number) => center + (x + 0.54 * q.width) * s;
  c.save();
  if (q.stage!.plan) {
    c.translate(center, base);
    c.scale(0.69, 0.73);
    c.translate(-center, -base);
  }
  c.fillStyle = "#061132ba";
  c.strokeStyle = "#99cfff80";
  c.lineWidth = h * 0.002;
  c.beginPath();
  const panel =
    typeof c.roundRect === "function" ? c.roundRect.bind(c) : c.rect.bind(c);
  panel(center - w * 0.133, base - h * 0.134, w * 0.266, h * 0.164, h * 0.026);
  c.fill();
  c.stroke();
  const depth = (v: number) =>
    base - h * 0.055 + (v * h * 0.068) / (9.21 * q.width);
  if (q.stage!.plan) districtMap(c, q.stage!, px, depth);
  else {
    const a = px(Math.max(-9.75 * q.width, focus - halfView)),
      b = px(Math.min(8.67 * q.width, focus + halfView));
    c.fillStyle = "#47d6ff22";
    c.fillRect(a, base - h * 0.123, b - a, h * 0.139);
    c.strokeStyle = "#b5f6ff90";
    c.strokeRect(a, base - h * 0.123, b - a, h * 0.139);
    if (q.stage!.live) {
      c.fillStyle = "#e8aaff";
      for (const side of [-1, 1])
        c.fillRect(
          px(q.stage!.center + side * q.stage!.gate) - h * 0.003,
          base - h * 0.017,
          h * 0.006,
          h * 0.017,
        );
    }
    c.fillStyle = "#c7e7ffae";
    for (const [a, b, y] of q.stage!.surfaces)
      c.fillRect(px(a), base - y * s, (b - a) * s, h * 0.004);
    if (q.king) {
      c.fillStyle = "#ffd928";
      c.fillRect(px(q.hill - 3.3), base - h * 0.012, 6.6 * s, h * 0.016);
    }
    const p = q.mayhem?.drop;
    if (p) {
      c.fillStyle = "#ffdc51";
      c.fillRect(
        px(p.x) - h * 0.009,
        base - p.y * s - h * 0.009,
        h * 0.018,
        h * 0.018,
      );
    }
  }
  for (let k = 1; k <= q.fighters.length; k++) {
    const i = (q.local + k) % q.fighters.length,
      f = q.fighters[i];
    if (!f.lives) continue;
    c.beginPath();
    c.arc(
      px(f.x),
      q.stage!.plan
        ? depth(f.z)
        : base - Math.min(q.stage!.ceiling - 6, f.y + 1.5) * s,
      i === q.local ? h * 0.013 : h * 0.008,
      0,
      Math.PI * 2,
    );
    c.fillStyle = inks[i];
    c.fill();
    c.strokeStyle = i === q.local ? "white" : "#000";
    c.lineWidth = h * 0.003;
    c.stroke();
  }
  c.restore();
}
