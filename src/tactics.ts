import { district } from "./worlds";
import { districtMap } from "./radar";
import { Stage } from "./stage";
import { scaleArena, type Brawl } from "./brawl";
import { stages, worlds } from "./arcade";
const $ = (id: string) => document.getElementById(id)!;
export const sizes = ["Small", "Medium", "Large", "Massive"];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export function routes(
  c: CanvasRenderingContext2D,
  stage: Stage,
  sx: (x: number) => number,
  sy: (y: number) => number,
  u: number,
) {
  if (!stage.live || stage.width === 1) return;
  c.save();
  for (const dir of [-1, 1]) {
    const x = stage.center + dir * stage.gate;
    c.save();
    c.translate(sx(x), sy(1.54));
    c.scale(u, u);
    c.globalAlpha = 0.68;
    c.lineWidth = 0.13;
    c.strokeStyle = "#04294a";
    c.fillStyle = "#37198225";
    c.beginPath();
    c.ellipse(0, 0, 1.03, 1.57, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = "#67ffff";
    c.lineWidth = 0.08;
    c.stroke();
    c.strokeStyle = "#ed9aff";
    c.lineWidth = 0.14;
    for (let j = 0; j < 3; j++) {
      const a = j * 2.094 + (reduced.matches ? 0 : stage.time * 2);
      c.beginPath();
      c.ellipse(0, 0, 1.17, 1.69, 0, a, a + 1.2);
      c.stroke();
    }
    c.fillStyle = "#fff";
    c.font = "bold .7px Arial";
    c.textAlign = "center";
    c.fillText("↓", 0, 1.36);
    c.restore();
    c.save();
    c.translate(sx(stage.center + dir * stage.pad), sy(0));
    c.scale(u, u);
    const grad = c.createLinearGradient(0, 0, 0, -6);
    grad.addColorStop(0, "#00ffe879");
    grad.addColorStop(1, "#00abff00");
    c.fillStyle = grad;
    c.fillRect(-1.24, -6, 2.48, 6);
    c.fillStyle = "#ffe273";
    c.fillRect(-1.32, -0.15, 2.64, 0.18);
    c.strokeStyle = "#eaffff";
    c.lineWidth = 0.13;
    for (let i = 0; i < 5; i++) {
      const h = (i + (reduced.matches ? 0 : stage.time * 2.8)) % 5;
      c.globalAlpha = 1 - h / 5;
      c.beginPath();
      c.moveTo(-0.48, -h);
      c.lineTo(0, -h - 0.36);
      c.lineTo(0.48, -h);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}
export function preview(id: number, n: number, size: number, live: boolean) {
  const d = $("scout") as HTMLDialogElement,
    c = $("routeView") as HTMLCanvasElement,
    ctx = c.getContext("2d")!;
  const stage = new Stage(id, live, scaleArena(n, size, id), n);
  const accents = ["#77f8ff", "#ffbc43", "#ff7047", "#b0feff", "#ce97ff"];
  const accent = accents[id] ?? "#63faff";
  $("scoutTitle").textContent =
    (stages[id] ?? district(id).name) +
    " · " +
    sizes[size] +
    " · " +
    n +
    " fighters · " +
    (stage.plan
      ? 8 + stage.plan.filter((l) => l.extension).length
      : stage.lifts.length) +
    " platforms";
  $("scoutHint").textContent = stage.plan
    ? district(id).hint +
      " · Hit the vending machine for energy. Use Guard + Punch to lift cargo."
    : live
      ? "Hold ↑ on a gold pad to rise. Hold ↓ in a portal to cross the map."
      : "Events off · Double jump between tiers. Push down to drop through a platform.";
  c.style.backgroundImage =
    "linear-gradient(#0d174533,#10113c55),url(/" +
    (worlds[id] ?? district(id).backdrop) +
    ".webp)";
  d.showModal();
  $("scoutClose").onclick = () => d.close();
  let prev = performance.now();
  function draw(now: number) {
    if (!d.open) return;
    stage.step(Math.min(0.1, (now - prev) / 1000), []);
    prev = now;
    const u = Math.min(940 / (18.42 * stage.width), 324 / (stage.ceiling - 7)),
      x = (v: number) => 500 + (v - stage.center) * u,
      y = (v: number) => 365 - v * u;
    ctx.clearRect(0, 0, 1000, 400);
    const shade = ctx.createLinearGradient(0, 0, 0, 400);
    shade.addColorStop(0, "#0811312b");
    shade.addColorStop(1, "#0811319e");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1000, 400);
    const depth = (v: number) => 200 + (v * 182) / (9.21 * stage.width);
    if (stage.plan) {
      ctx.lineWidth = 3;
      districtMap(ctx, stage, x, depth);
    } else
      for (const [l, r, h] of stage.surfaces) {
        ctx.fillStyle = "#142451";
        ctx.fillRect(x(l), y(h), u * (r - l), 12);
        ctx.fillStyle = "#ffce67";
        ctx.fillRect(x(l), y(h) + 9, u * (r - l), 3);
        ctx.fillStyle = accent;
        ctx.fillRect(x(l), y(h) - 3, u * (r - l), 5);
      }
    if (!stage.plan) routes(ctx, stage, x, y, u);
    for (let i = 0; i < n; i++) {
      const pos = stage.spawn(i, n);
      const px = x(pos.x);
      ctx.beginPath();
      ctx.arc(
        px,
        stage.plan ? depth(pos.z ?? 0) : y(pos.y) - 14,
        10,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = i ? "#fa6689" : "#00edff";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    }
    if (live && !reduced.matches) requestAnimationFrame(draw);
  }
  draw(prev);
}
export function recap(q: Brawl, names: string[]) {
  const scores = q.fighters.map(
    (f, i) =>
      (f.result ? 200 : 0) + q.kos[i] * 70 + q.dealt[i] + q.control[i] * 9,
  );
  const mvp = scores.indexOf(Math.max(...scores));
  $("recap").textContent =
    "MVP  " +
    names[q.fighters[mvp].hero].toUpperCase() +
    " · " +
    (mvp === q.local ? "YOU" : "P" + (mvp + 1)) +
    "   /   " +
    q.player.hits +
    " hits · " +
    Math.round(q.dealt[q.local]) +
    "% dealt · " +
    q.falls[q.local] +
    " falls";
}
export function controls() {
  const ids = ["pad", "jump", "strike", "guard", "special"];
  let key = "battle-controls-7";
  const dialog = $("layout") as HTMLDialogElement;
  const board = $("placements");
  let saved: Record<string, number[]> = {};
  function apply() {
    const mirror = document.documentElement.dataset.hand === "1";
    key =
      "battle-controls-7" +
      (Math.min(innerWidth, innerHeight) >= 620
        ? innerWidth / innerHeight < 1.5
          ? "-tablet"
          : "-wide"
        : "") +
      (mirror ? "-right" : "");
    try {
      saved = JSON.parse(localStorage.getItem(key) || "{}") ?? {};
    } catch {
      saved = {};
    }
    ids.forEach((id, i) => {
      const el = $(id);
      el.style.removeProperty("left");
      el.style.removeProperty("top");
      const point =
        saved[id] ??
        (mirror
          ? [
              [89, 77],
              [11, 55],
              [10, 78],
              [23, 63],
              [24, 84],
            ][i]
          : undefined);
      // Read the unmodified CSS centre so custom size and handedness stay
      // inside the safe-area inset HUD even after rotation or a toolbar resize.
      const hud = el.offsetParent as HTMLElement | null;
      if (!hud || !el.offsetWidth) return;
      const rect = el.getBoundingClientRect();
      const margin = Math.ceil(rect.width / 2) + 6;
      for (const [j, k] of ["left", "top"].entries()) {
        const length = j ? hud.clientHeight : hud.clientWidth;
        const target = point
          ? (length * point[j]) / 100
          : j
            ? el.offsetTop
            : el.offsetLeft;
        const safe = Math.max(margin, Math.min(length - margin, target));
        if (point || safe !== target)
          el.style.setProperty(k, safe + "px", "important");
      }
    });
  }
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(apply);
    for (const id of ids) observer.observe($(id));
  }
  window.addEventListener("resize", apply);
  window.addEventListener("layoutchange", apply);
  apply();
  $("arrange").onclick = () => {
    const draft = structuredClone(saved);
    board.replaceChildren();
    dialog.showModal();
    ids.forEach((id, i) => {
      const b = document.createElement("button");
      b.textContent = ["MOVE", "JUMP", "HIT", "BLOCK", "POWER"][i];
      board.append(b);
      const rect = $(id).getBoundingClientRect(),
        bounds = board.getBoundingClientRect();
      const point = (draft[id] ??= [
        rect.width
          ? (100 * (rect.left + rect.width / 2 - bounds.left)) / bounds.width
          : [12, 85, 92, 75, 81][i],
        rect.width
          ? (100 * (rect.top + rect.height / 2 - bounds.top)) / bounds.height
          : [76, 51, 77, 58, 84][i],
      ]);
      b.style.width =
        (rect.width ||
          bounds.height * (i === 0 ? 0.27 : i === 2 ? 0.24 : 0.16)) + "px";
      function place(x: number, y: number) {
        const a = board.getBoundingClientRect(),
          r = b.offsetWidth / 2 + 3;
        const cx = Math.min((100 * r) / a.width, 48),
          cy = Math.min((100 * r) / a.height, 42);
        point[0] = Math.max(cx, Math.min(100 - cx, x));
        point[1] = Math.max(22 + cy, Math.min(100 - cy, y));
        b.style.left = point[0] + "%";
        b.style.top = point[1] + "%";
      }
      place(point[0], point[1]);
      let dx = 0,
        dy = 0;
      b.onpointerdown = (e) => {
        if (e.button !== 0) return;
        b.setPointerCapture(e.pointerId);
        const r = b.getBoundingClientRect();
        dx = e.clientX - r.left - r.width / 2;
        dy = e.clientY - r.top - r.height / 2;
      };
      b.onpointermove = (e) => {
        if (b.hasPointerCapture(e.pointerId)) {
          const r = board.getBoundingClientRect();
          place(
            (100 * (e.clientX - dx - r.left)) / r.width,
            (100 * (e.clientY - dy - r.top)) / r.height,
          );
        }
      };
      b.onkeydown = (e) => {
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          place(
            point[0] +
              Number(e.key === "ArrowRight") -
              Number(e.key === "ArrowLeft"),
            point[1] +
              Number(e.key === "ArrowDown") -
              Number(e.key === "ArrowUp"),
          );
        }
      };
    });
    function finish(next: typeof draft) {
      saved = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {}
      apply();
      dialog.close();
    }
    $("layoutReset").onclick = () => finish({});
    $("layoutSave").onclick = () => finish(draft);
    $("layoutClose").onclick = () => dialog.close();
  };
}
