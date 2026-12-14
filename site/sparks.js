// Layered ion trails, contact sparks and branching arcs in the key art.
export function sparks(canvas) {
  const ctx = canvas.getContext("2d");
  let frame = 0,
    last = 0;
  const resize = () => {
    const scale = Math.min(1.5, devicePixelRatio);
    canvas.width = canvas.clientWidth * scale;
    canvas.height = canvas.clientHeight * scale;
  };
  new ResizeObserver(resize).observe(canvas);
  function tick(ms) {
    frame = requestAnimationFrame(tick);
    if (ms - last < 32) return;
    last = ms;
    const t = ms / 1000,
      w = canvas.width,
      h = canvas.height;
    const x = w * 0.71,
      y = h * 0.614;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(x, y, 0, x, y, h * 0.22);
    glow.addColorStop(0, "#ffffdb");
    glow.addColorStop(0.28, "#ffa64566");
    glow.addColorStop(1, "#ff498000");
    ctx.globalAlpha = 0.67 + 0.28 * Math.sin(5 * t);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 75; i++) {
      const phase = (i * 0.832 + t * (0.27 + 0.05 * (i % 7))) % 1;
      const angle = i * 13.26;
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.9;
      ctx.strokeStyle = i % 3 ? "#ffcf83" : "#72ecff";
      ctx.lineWidth = h * 0.002;
      ctx.beginPath();
      for (const d of [phase, phase + 0.036]) {
        ctx.lineTo(
          x + Math.cos(angle) * d * h * 0.45,
          y + Math.sin(angle) * d * h * 0.36 + d * d * h * 0.16,
        );
      }
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      for (let j = 0; j < 26; j++) {
        const f = j / 25;
        const noise = Math.sin(j * 87 + i * 24 + Math.floor(t * 12)) * 0.017;
        ctx.lineTo(
          x - f * w * 0.21,
          y +
            Math.sin(f * Math.PI) *
              (noise + 0.048 * Math.sin(f * 6 + t * 4 + i)) *
              h,
        );
      }
      ctx.globalAlpha = 0.45 + 0.3 * Math.sin(6 * t + i);
      ctx.strokeStyle = "#19ceff";
      ctx.lineWidth = 0.009 * h;
      ctx.stroke();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 0.002 * h;
      ctx.stroke();
    }
  }
  return (on) => {
    if (on && !frame) frame = requestAnimationFrame(tick);
    if (!on) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
}

// A different charge silhouette for each fighter, behind the live 3D model.
export function aura(canvas) {
  const c = canvas.getContext("2d");
  let clean = true;
  return (id, t) => {
    if (!t && clean) return;
    clean = !t;
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (!t) return;
    const size = Math.min(canvas.width, canvas.height);
    const color = getComputedStyle(canvas).getPropertyValue("--accent").trim();
    const peak = Math.exp(-(((t - 0.61) * 10) ** 2));
    const ramp = Math.min(1, t * 4, (1 - t) * 4);
    c.save();
    c.translate(canvas.width / 2, canvas.height * 0.48);
    c.scale(size, size);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.85 * ramp;
    c.strokeStyle = color;
    c.shadowColor = color;
    c.shadowBlur = 16;
    const radius = 0.34 + 0.04 * Math.sin(5 * t) + 0.1 * peak;
    const tau = 2 * Math.PI;
    c.beginPath();
    for (let j = 0; j <= 240; j++) {
      const a = (j * tau) / 240;
      const r =
        radius *
        (1 +
          [
            0.026 * Math.sin(a * 35 + t * 14),
            0.05 * Math.cos(a * 15 - t * 4),
            0,
            0.17 * Math.cos(6 * a),
            0.08 * Math.sin(9 * a - t * 7),
          ][id]);
      if (id === 0)
        c.lineTo(
          r * Math.sin(a) ** 3,
          (-r *
            (13 * Math.cos(a) -
              5 * Math.cos(a * 2) -
              2 * Math.cos(a * 3) -
              Math.cos(a * 4))) /
            16 -
            0.025,
        );
      else c.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    for (const w of [0.012, 0.004]) {
      c.lineWidth = w;
      c.stroke();
      c.strokeStyle = "white";
    }
    c.shadowBlur = 0;
    for (let i = 0; i < 76; i++) {
      const phase = (i * 0.618 + t * 1.6) % 1;
      const a = i * 13.12 + t * 0.4;
      const d = radius * (1.25 - phase * 0.7) + peak * 0.2;
      c.globalAlpha = ramp * Math.sin(phase * Math.PI);
      c.strokeStyle = i % 3 ? color : "white";
      c.lineWidth = 0.002 + (i % 4) * 0.0007;
      c.beginPath();
      c.moveTo(d * Math.cos(a), d * Math.sin(a));
      c.lineTo(
        (d + 0.02 + peak * 0.12) * Math.cos(a),
        (d + 0.02 + peak * 0.12) * Math.sin(a),
      );
      c.stroke();
    }
    c.restore();
  };
}
