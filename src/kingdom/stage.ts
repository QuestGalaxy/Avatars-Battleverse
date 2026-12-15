import { bank } from "../baked";
import clips from "./clips.json";
for (const [i, clip] of clips.entries()) Object.assign(bank[i], clip);
import * as pc from "playcanvas";
import { app, cam, load, light, skyLight, shadow, resize } from "../render";
import { rig } from "../pose";
import { Sim, clamp, smooth } from "../sim";
import { Chapter, blue, pink, gold } from "./journey";
const { sin, cos, abs, max, min, PI } = Math;
const vert = `
attribute vec3 vertex_position;attribute vec3 vertex_normal;
attribute vec4 vertex_color;
uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;
uniform float clock;
varying vec3 w,n,c;
void main(){
 c=vertex_color.rgb;
 n=normalize(mat3(matrix_model)*vertex_normal);
 w=(matrix_model*vec4(vertex_position,1.)).xyz;
 if(c.g>c.r*1.3&&c.g>c.b&&vertex_position.y>0.)w.x+=min(.16,vertex_position.y*.038)*sin(2.*clock+w.z+w.x*.84);
 gl_Position=matrix_viewProjection*vec4(w,1.);
}`;
const frag = `
varying vec3 w,n,c;
uniform vec3 mist;uniform vec3 sun;uniform vec3 heroPos;
uniform float clock;
float hash(vec2 v){vec3 p=fract(v.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){
 vec3 N=normalize(n);
 vec2 uv=w.xz+w.y*vec2(.57,1.);
 float grain=hash(uv*400.)-.5;
 float mottling=noise(uv*3.)+.4*noise(uv*18.);
 float rough=noise(uv*.51);
 float l=max(0.,dot(N,normalize(vec3(-.57,.74,-.4))));
 float fres=pow(1.-abs(N.z),3.);
 vec3 col=c*(vec3(.39,.46,.6)+sun*l*(.37+.66*rough)+.18*dot(N,vec3(.45,.36,.6)));
 col*=.62+mottling*.45+grain*.16;
 col+=sun*(.2*fres+.28*pow(l,6.))*(.35+.65*rough);
 float sheen=pow(max(0.,N.y),8.);
 col+=sheen*vec3(.075,.16,.2)*smoothstep(.69,1.04,mottling);
 col+=vec3(.1,.65,.94)*max(N.y,0.)*.95/(1.+dot(w-heroPos,w-heroPos));
 if(c.r>.97||c.g>.97)col=c*(.74+.51*max(0.,N.y)+.35*fres+.16*sin(clock*4.+w.y))+vec3(.78,.61,.41)*pow(max(N.y,0.),4.);
 col+=vec3(.85,.36,.08)*pow(max(0.,dot(N,normalize(vec3(-.73,.26,-.65)))),4.)*.44;
 if(w.z< -5.)col=mix(col,mist,.18);
 if(c.r>.8&&c.g<.75&&c.g>.4)col+=vec3(.32,.14,.04)*(.35+.65*l);
 col=mix(col,mist,smoothstep(4.,32.,-w.z)*.95);
 col*=.45+.55*smoothstep(-4.,-.1,w.y-heroPos.y+2.);
 gl_FragColor=vec4(col,1.);
}`;
const sky = document.getElementById("sky")!;
const veil = document.createElement("canvas");
veil.id = "veil";
const ctx = veil.getContext("2d")!;
export { veil };
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const colors = [
  [0.14, 0.29, 0.41],
  [0.08, 0.35, 0.34],
  [0.43, 0.21, 0.3],
];
const rays = [
  [1, 0.83, 0.59],
  [0.9, 1, 0.55],
  [1.3, 0.51, 0.26],
];
export async function stage(j: Chapter) {
  const [volt, fury, kit] = await Promise.all([
    load("volt"),
    load("fury"),
    new Promise<pc.Entity>((yes, no) =>
      app.assets.loadFromUrl("/kingdom.glb", "container", (err, a) =>
        err
          ? no(err)
          : yes(
              (a!.resource as pc.ContainerResource).instantiateRenderEntity(),
            ),
      ),
    ),
  ]);
  const guest = new Sim(),
    original = rig(volt),
    emote = rig(fury),
    girl = new Sim();
  girl.hero = 1;
  girl.dir = girl.face = -1;
  const mat = new pc.ShaderMaterial({
    uniqueName: "Kingdom",
    vertexGLSL: vert,
    fragmentGLSL: frag,
    attributes: {
      vertex_position: pc.SEMANTIC_POSITION,
      vertex_normal: pc.SEMANTIC_NORMAL,
      vertex_color: pc.SEMANTIC_COLOR,
    },
  });
  mat.cull = pc.CULLFACE_NONE;
  for (const renderer of kit.findComponents("render") as pc.RenderComponent[])
    for (const mi of renderer.meshInstances) mi.material = mat;
  const pools = new Map<string, pc.Entity[]>(),
    used: Record<string, number> = {};
  function obj(
    name: string,
    x: number,
    y: number,
    z: number,
    size = 1,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    const pool = pools.get(name) ?? [];
    pools.set(name, pool);
    const id = used[name] ?? 0;
    used[name] = id + 1;
    let e = pool[id];
    if (!e) {
      e =
        name === "shadow"
          ? shadow()
          : (kit.findByName(name) as pc.Entity).clone();
      if (!e.parent) app.root.addChild(e);
      pool.push(e);
    }
    e.enabled = true;
    e.setPosition(x, y, z);
    e.setEulerAngles(rx, ry, rz);
    e.setLocalScale(size, size, size);
    return e;
  }
  function shade(x: number, y: number, z: number, w: number) {
    obj("shadow", x, y + 0.075, z).setLocalScale(w, 1, w * 0.64);
  }
  const camera = cam.camera!;
  camera.projection = pc.PROJECTION_PERSPECTIVE;
  camera.fov = 34;
  camera.nearClip = 0.2;
  camera.farClip = 110;
  let limit = 1.65,
    slow = 0;
  const fit = () => {
    const ratio = min(
      limit,
      devicePixelRatio,
      Math.sqrt(2600000 / (innerWidth * innerHeight)),
    );
    resize(ratio);
    veil.width = innerWidth * min(1.5, ratio);
    veil.height = innerHeight * min(1.5, ratio);
  };
  fit();
  window.addEventListener("resize", fit);
  const vec = new pc.Vec3();
  function xy(x: number, y: number, z: number) {
    const v = camera.worldToScreen(vec.set(x, y, z));
    return [v.x, v.y];
  }
  let cx = 0,
    cy = 0,
    dist = 0,
    previous = -1,
    t = 0;
  function halo(x: number, y: number, r: number, color: string, k = 0.7) {
    if (!Number.isFinite(x + y + r) || r <= 0) return;
    const h = ctx.createRadialGradient(x, y, 0, x, y, r);
    h.addColorStop(0, color);
    h.addColorStop(0.28, color + "66");
    h.addColorStop(1, color + "00");
    ctx.globalAlpha = k;
    ctx.fillStyle = h;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.globalAlpha = 1;
  }
  function arc(
    x: number,
    y: number,
    X: number,
    Y: number,
    col: string,
    w: number,
    amount: number,
  ) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 1; i <= 17; i++) {
      const f = i / 17;
      ctx.lineTo(
        x + (X - x) * f + amount * sin(PI * f) * sin(i * 43 + t * 42),
        y + (Y - y) * f + amount * sin(PI * f) * cos(i * 67 + t * 43),
      );
    }
    ctx.strokeStyle = col + "48";
    ctx.lineWidth = w * 5;
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = w * 1.5;
    ctx.stroke();
    ctx.strokeStyle = "#fffc";
    ctx.lineWidth = w * 0.53;
    ctx.stroke();
  }
  function circle(
    x: number,
    y: number,
    r: number,
    c: string,
    w: number,
    a = 0,
    b = PI * 2,
  ) {
    ctx.beginPath();
    ctx.arc(x, y, r, a, b);
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
  function monster(
    x: number,
    y: number,
    z: number,
    s: number,
    king: boolean,
    wind: number,
    slam: number,
    tilt: number,
    dir: number,
  ) {
    const name = king ? "King" : "Guard",
      bob = 0.059 * sin(t * 3 + x),
      lean = (wind * 0.46 - slam * 0.8) * -dir;
    obj(name, x, y + s * (2.08 + bob), z, s, dir * 24, tilt + lean * 12);
    obj(
      name + "Head",
      x + dir * s * slam * 0.54,
      y + s * (3.6 + bob - 0.28 * slam),
      z + 0.14,
      s,
      dir * 28,
      tilt + lean * 18,
      8 + 14 * slam,
    );
    for (const k of [-1, 1]) {
      const lift = (k === dir ? 1 : 0.55) * wind;
      obj(
        name + "Arm",
        x + k * 1.51 * s,
        y + (2.6 + bob + 0.68 * lift - 0.3 * slam) * s,
        z + 0.2,
        s,
        dir * 18,
        k * (12 + 151 * lift + 41 * slam) - tilt,
        -18 - slam * 29,
      );
    }
  }
  return function draw(dt: number) {
    t += dt;
    const pose = j.memory ? emote : original,
      player = j.memory ? fury : volt;
    const g = j.g,
      x = g.x,
      y = g.y,
      z = j.z,
      age = j.filmTime,
      f = j.film,
      W = innerWidth,
      H = innerHeight,
      still = reduce.matches;
    const first = previous !== j.part;
    previous = j.part;
    if (first) {
      sky.style.backgroundImage = "url(/kingdom" + j.region + ".webp)";
      skyLight([3, 3, 1][j.region]);
    }
    let fx = x + 2.25,
      fy = (j.floor(x, z, y + 1)?.y ?? max(y - 2, cy - 3)) + 2.42,
      d = 18.1,
      yaw = -2.6,
      pitch = 4.8;
    if (!g.ground) fy = cy + clamp(y + 1.04 - cy, -2, 2);
    if (j.flying) {
      fx = x + 6;
      fy = 1.7 + y * 0.32;
      d = 24;
      pitch = 1.3;
      yaw = j.far ? -7 : -2;
    }
    if (f === "memory") {
      fx = 1.1;
      fy = 1.9;
      d = 9 + age;
      pitch = 1;
      yaw = 4;
    }
    if (j.boss) {
      fx = clamp(x + 5, 3, 32);
      fy = 5.7 + j.anchor * 0.69;
      d = 27;
      pitch = 6.3;
    }
    if (j.chase) {
      fx = x - 1.8;
      d = 24;
      yaw = 5;
    }
    if (f === "wake") {
      const k = smooth((age - 2) / 5);
      fx = x + 0.35;
      fy = 1.95 + 2 * (1 - k);
      d = 7.8 + (1 - k) * 18;
      yaw = 4 - 6 * k;
      pitch = 1.4 + 6 * (1 - k);
      if (age > 7.6) {
        fx = 8;
        fy = 4;
        d = 14;
        yaw = -1;
      }
    }
    if (f === "pursuit") {
      fx = -10;
      fy = 4.6;
      d = 22;
    }
    if (f === "titan" || f === "rise" || f === "crown") {
      fx = j.bossX;
      fy = 7.8;
      d = 18 + 7 * cos(age * 0.77);
      pitch = -1.4;
      yaw = 6 * sin(age * 0.64);
    }
    if (f === "heart") {
      const k = smooth((age - 1.4) / 2.2);
      fx = x + (j.bossX - x) * k;
      fy = 2.25 + 4 * k;
      d = 10 + 16 * k;
      pitch = 1;
      if (age > 6.1) {
        fx = 32;
        fy = 2.5;
        d = 12.2;
      }
    }
    if (j.freeze > 0 && !still) d -= 1.3;
    if (!still && !j.flying && !j.boss && !f && j.caught) d -= 1.12;
    const a =
      first || abs(fx - cx) > 55 ? 1 : 1 - Math.exp(-dt * (f ? 5.4 : 8.4));
    cx += (fx - cx) * a;
    cy += (fy - cy) * a;
    dist += (d - dist) * a;
    if (still && f) {
      yaw = 0;
      d = f === "wake" ? 16 : 24;
    }
    const shake = still ? 0 : j.shake;
    cam.setPosition(
      cx + yaw + shake * sin(173 * t),
      cy + pitch + shake * cos(137 * t),
      dist * max(1, 1.57 / (W / H)),
    );
    cam.lookAt(cx, cy, 0);
    light(1.12 + (j.rage || j.echoPulse) * 0.66);
    mat.setParameter("mist", colors[j.region]);
    mat.setParameter("sun", rays[j.region]);
    mat.setParameter("clock", still ? 0 : t);
    mat.setParameter("heroPos", [x, y + 1, z]);
    sky.style.backgroundPosition =
      50 - 38 * cos(cx * 0.008) + "% " + (54 + cy * 0.65) + "%";
    ctx.setTransform(veil.width / W, 0, 0, veil.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const u = (H / dist) * 1.6;
    for (const k of pools.keys()) used[k] = 0;
    for (const b of j.map) {
      if (abs(b.x - cx) > 38 || b.drop > 2.5) continue;
      const X = b.x,
        Y = b.y,
        Z = b.z,
        i = Math.round(X / 10) + j.part * 7;
      obj(
        "Road" + (b.type === "!" ? 2 : j.region),
        X,
        Y,
        Z,
        1,
        0,
        b.drop > 1.5 ? -(b.drop - 1.5) * 36 : 0,
      ).setLocalScale(
        b.w / 5,
        b.type === "loft" || b.type === "arm" ? 0.25 : 1,
        b.d / 4.5,
      );
      if (b.type === "loft" || b.type === "arm") continue;
      if (i > 2 && !j.boss && !j.chase && (i % 6 === 2 || i % 5 === 1)) {
        const tree =
          j.region === 1 ? "Cedar" : j.region === 2 ? "Spire" : "Maple";
        obj(
          tree,
          X,
          Y - 4.7,
          -14 - abs(7 * sin(i)),
          1.02 + 0.25 * cos(i),
          i * 17,
        );
      }
      if (i !== 0 && (i % 4 === 0 || i % 5 === 3) && !j.boss)
        obj(
          j.region === 2 || i % 3 === 0 ? "Ruin" : "Cloister",
          X,
          Y - 2,
          -7,
          1.07,
          15 * cos(i),
        );
      if ((i % 2 === 0 && !j.boss) || (j.boss && i % 3 === 0)) {
        obj("Beacon", X - 3, Y, -3.7, 0.95);
        const [lx, ly] = xy(X - 3, Y + 2.87, -3.7);
        halo(lx, ly, u * (1.97 + 0.16 * sin(t * 6)), gold, 0.75);
      }
      if (
        (b.type === "*" && (j.time + X) % 3.6 > 2.53) ||
        (b.drop >= 0 && b.drop < 1.52)
      ) {
        const [bx, by] = xy(X, Y + 0.14, Z);
        halo(bx, by, 3.6 * u, pink, 0.67);
        if (b.type === "*" && (j.time + X) % 3.6 > 3.37)
          arc(bx, 0, bx, by, blue, 2, u * 0.65);
      }
    }
    if (j.flying) {
      for (const d of j.debris)
        if (abs(d.x - cx) < 40) {
          if (!d.collected) {
            obj("Wisp", d.x, d.y + 1.6, 0, 1.3, -15, t * 62);
            const [wx, wy] = xy(d.x, d.y + 1.6, 0);
            halo(wx, wy, 2 * u, pink, 0.74);
          }
          obj(j.far ? "Spire" : "Ruin", d.x, -12, -11, 1.46, 18);
        }
    }
    for (const e of j.echoes)
      if (abs(e.x - cx) < 25) {
        const Y = e.y + sin(t * 2.4) * 0.28;
        if (j.flying) obj("Halo", e.x, Y, -1.5, 1, 48, 8 * t);
        obj("Echo", e.x, Y, e.z, 0.69, 24 * sin(t * 2), 7 * cos(t * 2));
        const [ex, ey] = xy(e.x, Y, e.z);
        halo(ex, ey, u * 1.4, blue);
      }
    if (!j.flying && !j.boss && abs(j.end - cx) < 31) {
      const Y = j.map.at(-1)!.y;
      obj("Cloister", j.end, Y, -3.5, 0.9);
      const [ax, ay] = xy(j.end, Y, 0);
      halo(ax, ay - u * 2, u * 4, blue, 0.84);
      for (let m = -2; m < 3; m++)
        arc(
          ax + m * u * 0.4,
          ay,
          ax + m * u * 0.4,
          ay - u * (4 + cos(t * 2 + m)),
          blue,
          1,
          u * 0.06,
        );
    }
    for (const e of j.foes) {
      if (abs(e.x - cx) > 24 || (e.hp <= 0 && e.t <= 0)) continue;
      const wind = e.mode === "wind" ? 1 - clamp(e.t / e.wind) : 0,
        smash = e.mode === "rush" ? 1 : 0;
      const a = e.x,
        b = e.y,
        c = e.z,
        dir = e.dir,
        tilt = e.hp <= 0 ? (e.t - 0.65) * 230 : e.flash * 138 * dir;
      shade(a, e.base, c, 3);
      if (e.kind === "Hound") {
        obj(
          "Hound",
          a,
          b + 1.22 + 0.09 * sin(t * 12) - wind * 0.25,
          c,
          1,
          dir === 1 ? -14 : 194,
          tilt + 12 * smash - 9 * wind,
        );
        for (const k of [-1, 1])
          for (const l of [-1, 1])
            obj(
              "Paw",
              a + k * 0.78,
              b + 1.17 - wind * 0.22,
              c + l * 0.39,
              1,
              dir === 1 ? 0 : 180,
              tilt + k * l * 29 * sin(t * 11) * Number(e.t <= 0),
            );
      } else if (e.kind === "Wisp")
        obj("Wisp", a, b + 1.24, c, 0.9, dir * 26, t * 48);
      else monster(a, b, c, 0.96, false, wind, smash, tilt, dir);
      const [X, Y] = xy(a, b + (e.kind === "Guard" ? 5.1 : 3.1), c);
      if (e.hp > 0 && (wind || e.hp < e.max)) {
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "#160e23";
        ctx.fillRect(X - u, Y, 2 * u, 4);
        ctx.fillStyle = pink;
        ctx.fillRect(X - u, Y, (2 * u * e.hp) / e.max, 3);
        ctx.globalCompositeOperation = "lighter";
      }
      if (wind) {
        circle(X, Y - u * 0.52, u * (0.63 - 0.31 * wind), pink, 2.5);
        halo(X, Y - u * 0.52, u, pink);
      }
      if (e.mode === "rush") {
        arc(
          X - dir * u * 2,
          Y + u * 1.7,
          X + dir * u * 1.6,
          Y + u * 2.2,
          pink,
          2,
          u * 0.12,
        );
      }
      if (e.flash) halo(X, Y + 1.6 * u, u * 2, gold, e.flash * 5);
    }
    if (j.boss || j.chase || (f === "wake" && age > 7.6)) {
      const king = j.boss
        ? j.bossX
        : f === "wake"
          ? 11
          : f === "pursuit"
            ? -13
            : j.trail;
      const dead = f === "heart" ? smooth((age - 4.3) / 2) : 0;
      const s = j.boss ? 2.52 : 2.22,
        ky = j.boss ? 0 : f === "wake" ? -2 : (j.floor(x, 0)?.y || 0) - 1.7;
      const wind = j.boss
        ? smooth((1.52 - j.clock) / 1.43) * smooth(j.clock / 0.17)
        : 0.45 + 0.39 * sin(t * 4);
      const slam = j.boss
        ? smooth((0.29 - j.clock) / 0.29) * smooth((j.clock + 1.18) / 1.12)
        : 1 - wind;
      monster(
        king,
        ky - 13 * dead + (f === "titan" ? 8 * (1 - smooth(age / 1.4)) : 0),
        -3.95,
        s,
        true,
        wind,
        slam,
        j.bossFlash * 48,
        j.boss || f === "wake" ? -1 : 1,
      );
      if (j.boss) shade(king, 0.03, -2.4, 11);
      const [kx, ky2] = xy(king - 0.65, ky + 2.16 * s, -1.2);
      halo(kx, ky2, 2.5 * u, pink, 0.52 + j.bossFlash);
      if (!f && j.boss && j.clock < 1.1 && j.clock > -0.32 && !j.finishing) {
        const sx = j.move === 0 ? j.target : j.move === 1 ? king - 12 : x;
        const [X, Y] = xy(sx, j.anchor, 0);
        const r = j.move === 0 ? 3.7 * u : 13 * u;
        ctx.beginPath();
        ctx.ellipse(X, Y, r, u * (j.move === 2 ? 0.48 : 1.1), 0, 0, 2 * PI);
        ctx.fillStyle = "#ff203955";
        ctx.fill();
        ctx.strokeStyle = "#ff566f";
        ctx.lineWidth = 2;
        ctx.stroke();
        if (j.move === 1 && j.clock < 0.08) {
          for (let i = 0; i < 5; i++) {
            const a = smooth((0.08 - j.clock) * 2.6 - i * 0.044);
            circle(X, Y, Math.max(1, a * W * 0.66), "#ffb885b0", 3);
          }
        }
        if (!still && j.clock < 0.08)
          for (let i = -2; i <= 2; i++)
            arc(X + i * u, 0, X + i * u, Y, pink, 3, u * 0.55);
      }
    }
    girl.t = t;
    girl.preview = f === "heart" ? "together" : "tether";
    girl.phase = (t / 1.74) % 1;
    fury.enabled =
      (f === "wake" && age > 7.5) ||
      (j.boss && (f === "heart" || f === "titan" || j.finishing));
    if (fury.enabled) {
      emote(girl, true, -29);
      fury.setPosition(
        f === "wake"
          ? 7 + smooth((age - 8) / 3) * 7
          : f === "heart" && age > 5
            ? 33
            : 37,
        f === "wake"
          ? 3 + sin(t) * 0.34
          : f === "heart" && age > 5
            ? 6 * (1 - smooth((age - 5) / 1.5))
            : 8,
        0.7,
      );
      fury.setLocalScale(0.84, 0.84, 0.84);
    }
    g.roll = j.dash * 1.38;
    g.preview = j.flying
      ? "windRider"
      : f === "memory"
        ? "together"
        : f === "wake"
          ? "wakeStorm"
          : f === "heart"
            ? age > 5
              ? "together"
              : "ultimate"
            : j.rage
              ? "ultimate"
              : j.land
                ? "touchHeavy"
                : "";
    g.phase = j.flying
      ? (t / 1.16) % 1
      : f === "memory"
        ? clamp(age / 3)
        : f === "wake"
          ? smooth((age - 2) / 5)
          : f === "heart"
            ? clamp(age > 5 ? (age - 5) / 4 : age / 3)
            : j.rage
              ? 1 - j.rage / 0.78
              : 1 - j.land / 0.19;
    pose(g);
    const drop = f === "wake" ? 13 * (1 - smooth(age / 1.14)) : 0;
    const vy = drop + (f === "heart" ? 6 * sin(PI * clamp((age - 1) / 4)) : 0);
    const vx = f === "heart" ? x + (31 - x) * smooth((age - 1.3) / 1.9) : x;
    volt.enabled = !j.memory;
    player.setPosition(vx, y + vy, z);
    player.enabled = !(f === "wake" && age > 7.55);
    if (j.memory && !f && vx > j.end - 20) {
      volt.enabled = true;
      const endY = j.map.at(-1)!.y;
      guest.preview = "wakeStorm";
      guest.phase = 0.03;
      guest.t = t;
      original(guest, true, -18);
      volt.rotate(0, 0, 68);
      volt.setPosition(j.end + 1, endY - 0.55, 1);
      shade(j.end + 1, endY, 1, 4);
    }
    if (j.flying) {
      player.rotate(0, 0, -18 + g.vy * 0.75);
      const flap = sin(t * 5.4);
      obj("Pinion", vx - 0.45, y + 1.42, -0.73, 1.05, -14, -8 + flap * 17);
      obj("Pinion", vx - 0.45, y + 1.42, -0.73, 0.95, 12, 87 - flap * 15);
    } else shade(vx, j.floor(x, z, y + 0.15)?.y ?? y - 2, z, 4.3);
    if (j.chase) {
      const [tx, ty] = xy(j.trail + 3, y + 1, -1);
      halo(tx, ty, 5 * u, gold, 0.51);
    }
    const [px, py] = xy(vx, y + vy + 1.71, z + 0.91);
    if (j.flying && j.rage > 0.1) {
      arc(px, py, W, py - u, blue, 4, u * 0.29);
    }
    if (f === "wake") {
      const m = smooth((age - 1.04) / 0.78);
      player.rotate(
        0,
        0,
        (-78 + 2 * sin(age * 3)) * (1 - smooth((age - 2.6) / 2.8)),
      );
      const skull = player.findByName("Head")!.getPosition();
      player.translate(0, max(0, 1.24 + drop - skull.y), 0);
      if (age > 1.04 && age < 1.82) {
        circle(px, H * 0.7, u * 7 * m, "#ffedad80", u * 0.09);
        halo(px, H * 0.67, u * 5, gold, 1 - m);
      }
      if (age > 4 && age < 7.5) {
        halo(px, py, u * 1.61, pink, 0.64 + 0.33 * sin(age * 9));
        if (!still && age > 5.3 && age < 5.76)
          arc(px, 0, px, py, blue, 2.4, u * 0.4);
      }
    }
    if (fury.enabled && !j.memory && f !== "heart") {
      const p = fury.getPosition(),
        [X, Y] = xy(p.x, p.y + 1.62, p.z);
      circle(X, Y, u * 2.29, pink, 2);
      halo(X, Y, u * 3, pink, 0.31);
    }
    if (j.rage || (f === "heart" && age > 1 && age < 5)) {
      const size = f === "heart" ? smooth(age - 1) : smooth(1 - j.rage);
      ctx.beginPath();
      for (let k = 0; k <= 140; k++) {
        const a = (PI * k) / 70;
        ctx.lineTo(
          px + size * u * 3.37 * sin(a) ** 3,
          py -
            size *
              u *
              0.206 *
              (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)),
        );
      }
      ctx.strokeStyle = "#27ebff87";
      ctx.lineWidth = u * 0.26;
      ctx.stroke();
      ctx.strokeStyle = "white";
      ctx.lineWidth = u * 0.068;
      ctx.stroke();
    }
    if (j.dash || j.rage || g.guard || j.inv > 0.5 || f === "heart") {
      halo(px, py, 3.6 * u, blue, 0.4);
      if (g.guard) circle(px, py, 2.42 * u, blue, 2);
      if (j.dash)
        for (let k = 0; k < 4; k++)
          arc(
            px,
            py + k * u * 0.35,
            px - 6 * u * g.dir,
            py + k * u * 0.48,
            blue,
            1.3,
            u * 0.13,
          );
      if (!still && (j.rage || (f === "heart" && age < 5))) {
        for (let k = 0; k < 7; k++)
          arc(
            px,
            py,
            px + u * 8 * cos(t * 6 + k),
            py + u * 8 * sin(t * 6 + k),
            blue,
            2,
            u * 0.42,
          );
        if (f === "heart" && age > 2) {
          const [bx, by] = xy(j.bossX, 6, 0);
          for (let k = 0; k < 4; k++)
            arc(px, py, bx, by, k % 2 ? pink : blue, 4, u * 0.92);
        }
      }
    }
    if (j.freeze > 0 && g.connected && !still) {
      const [hx, hy] = xy(vx + g.dir * 2.55, y + 1.83, z + 1.25);
      halo(hx, hy, 3.18 * u, gold, 0.91);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4,
          rad = u * (i % 2 ? 2.46 : 1.25);
        arc(
          hx,
          hy,
          hx + rad * cos(a),
          hy + rad * sin(a),
          i % 3 ? gold : blue,
          2.14,
          u * 0.034,
        );
      }
    }
    if (g.punch > 0.044 && g.punch < 0.24) {
      const a = g.dir === 1 ? 0 : PI,
        front = a + g.dir * (g.punch * 10 - 1.45);
      for (let i = 0; i < 5; i++) {
        ctx.globalAlpha = 1 - i * 0.18;
        circle(
          px,
          py - u * 0.1,
          (2.46 + i * 0.088) * u,
          g.action === "finish" ? gold : j.memory ? pink : blue,
          u * 0.062,
          front - 0.97 + i * 0.13,
          front + 0.52,
        );
      }
      ctx.globalAlpha = 1;
    }
    for (const p of j.sparks) {
      const [X, Y] = xy(p.x, p.y, p.z);
      ctx.globalAlpha = clamp(p.life * 4);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.lineTo(X - p.vx * u * 0.027, Y + p.vy * u * 0.027);
      ctx.stroke();
      if (p.life / p.max > 0.69) halo(X, Y, u * 0.65, p.color, 0.5);
    }
    ctx.globalAlpha = 1;
    if (!still) {
      if (j.region !== 0)
        for (let i = 0; i < 14; i++) {
          const X = W * ((i * 0.27 + t * 0.033 + cx * 0.003) % 1),
            Y = H * (0.54 + 0.28 * sin(i * 2 + t * 0.33));
          halo(
            X,
            Y,
            u * (2.5 + cos(t + i)),
            j.region === 1 ? "#9bffe0" : "#ff9870",
            0.062,
          );
        }

      for (let k = 0; k < 135; k++) {
        const X =
            (W *
              (((k * 0.61803399 - t * 0.061 + 0.012 * sin(t + k) - cx * 0.004) %
                1) +
                1)) %
            W,
          Y =
            (H *
              (((k * 0.3325 + t * (j.region === 0 ? 0.86 : -0.09)) % 1) + 1)) %
            H;
        ctx.fillStyle =
          j.region === 0
            ? "#abdeff42"
            : j.region === 1
              ? "#bbff96aa"
              : "#ffad51cc";
        if (j.region === 0) {
          ctx.beginPath();
          ctx.moveTo(X, Y);
          ctx.lineTo(X - 3, Y + 14);
          ctx.strokeStyle = "#a1d9ff36";
          ctx.lineWidth = 1;
          ctx.stroke();
        } else ctx.fillRect(X, Y, 1 + (k % 3), 1 + (k % 3));
      }
    }
    for (const [name, pool] of pools)
      for (let i = used[name]; i < pool.length; i++) pool[i].enabled = false;
  };
}
