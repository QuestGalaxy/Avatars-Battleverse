import { bank } from "../baked";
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
uniform float clock;uniform float route;uniform float cloth;
varying vec3 w,n,c;
void main(){
 c=vertex_color.rgb;
 n=normalize(mat3(matrix_model)*vertex_normal);
 w=(matrix_model*vec4(vertex_position,1.)).xyz;
 if(c.g>c.r*1.3&&c.g>c.b&&vertex_position.y>0.)w.x+=min(.16,vertex_position.y*.038)*sin(2.*clock+w.z+w.x*.84);
 w.z+=route*sin(w.x*.069);
 if(cloth>0.){
   float f=clamp(-vertex_position.y*.16,0.,1.);
   w.z+=f*(.54+.5*sin(w.y*1.9+clock*4.+w.x));
   w.x+=f*.32*sin(w.y+clock*3.);
 }
 gl_Position=matrix_viewProjection*vec4(w,1.);
}`;
const frag = `
varying vec3 w,n,c;
uniform vec3 strikePoint;
uniform vec3 spill;
uniform float thunder;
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
 if(abs(c.b-.69)<.005&&abs(c.r-.133)<.005){
    float streak=noise(vec2(w.x*1.7+w.z*.61,w.z*.3+clock*.22));
    col=mix(vec3(.036,.085,.29),vec3(.23,.83,1.),streak*streak+.11*sheen);
    col+=vec3(.1,.37,.55)*pow(max(0.,cos(w.x*2.1+w.z+streak*7.+clock)),16.)*sheen;
 }
 if(abs(c.r-.071)<.009&&abs(c.g-.616)<.009){
   float foam=noise(vec2(w.x*7.,w.y*.52+clock*6.));
   col=mix(vec3(.02,.33,.53),vec3(.72,.98,1.),foam*foam+.17);
 }
 if(w.z< -5.)col=mix(col,mist,.18);
 if(c.r>.8&&c.g<.75&&c.g>.4)col+=vec3(.32,.14,.04)*(.35+.65*l);
 col=mix(col,mist,smoothstep(4.,32.,-w.z)*.95);
 col*=.45+.55*smoothstep(-4.,-.1,w.y-heroPos.y+2.);
 vec3 toLight=w-strikePoint;
 float hit=1./(1.+.68*dot(toLight,toLight));
 col+=spill*hit*(.6+max(0.,dot(N,-normalize(toLight+vec3(.001)))));
 col+=thunder*vec3(.35,.57,.82)*(.25+.75*max(0.,N.y));
 float wet=smoothstep(.49,.73,mottling)*sheen;
 col+=vec3(.12,.23,.29)*wet*(1.+thunder);
 col+=wet*spill*1.4/(1.+toLight.x*toLight.x+.26*toLight.z*toLight.z);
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
  const bend = (x: number) => (j.part < 4 ? 3.6 * sin(x * 0.069) : 0);
  mat.setParameter("cloth", 0);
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
      if (name === "Silk")
        for (const mi of e.render!.meshInstances) mi.setParameter("cloth", 1);
      pool.push(e);
    }
    e.enabled = true;
    e.setPosition(x, y, z + (name === "shadow" ? bend(x) : 0));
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
    const v = camera.worldToScreen(vec.set(x, y, z + bend(x)));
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
  function duetPhase(hero: number, remaining: number) {
    const [start, , rows] = bank[hero].duet;
    const contact = start / (rows.length - 1);
    return remaining > 0.52
      ? (contact * (0.78 - remaining)) / 0.26
      : contact + (1 - contact) * (1 - remaining / 0.52);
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
    if (j.part < 4 && !still && !f) {
      yaw = -1.7 + 3.1 * sin(x * 0.058);
      pitch += 1.05 * cos(x * 0.09);
      d += 1.3 * sin(x * 0.066) - 1.4;
      if (j.foes.some((e) => e.hp > 0 && abs(x - e.x) < 6)) d -= 1;
      if (j.contact.strong) d -= j.contact.life * 9;
    }
    if (j.part === 1 && f === "cross") {
      fx = 6;
      fy = 4;
      pitch = 1.5;
      d = 20;
    }
    if (j.part === 2 && f === "cross") {
      fx = x + 0.7;
      fy = 2;
      d = 10 + 7 * smooth(age / 2);
      pitch = 1 + 3 * smooth(age / 2);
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
    const regent = j.regent;
    if (regent && (j.showdown || j.finishTime)) {
      const intro = f === "gate",
        end = j.finishTime > 0;
      fx = intro
        ? regent.x - 1
        : end
          ? x + g.dir * 1.07
          : x + clamp((regent.x - x) * 0.5, -4, 4);
      fy = regent.base + (intro ? 4.7 : end ? 2.35 : 3.65);
      d = intro
        ? 21 - 5 * smooth(age / 2)
        : end
          ? 12 + 6 * (1 - smooth(j.finishTime))
          : 20 + abs(x - regent.x) * 0.39;
      yaw = still
        ? 0
        : intro
          ? sin(age * 1.7) * 4
          : end
            ? g.dir * 3.2 * sin(j.finishTime * 2)
            : 1.2;
      pitch = intro ? -1.3 : end ? 1.8 : 3.8;
    }
    if (!still && !f && j.duo) {
      const beat = sin((PI * j.duo) / 0.78);
      d += (19 - d) * beat;
      yaw += beat * 6 * g.dir;
      fx += (x - g.dir * 1.25 - fx) * beat;
      fy += (y + 2.35 - fy) * beat;
    }
    if (j.freeze > 0 && !still) d -= j.contact.strong ? 1.65 : 0.55;
    if (!still && !f && j.contact.life) {
      fx += g.dir * j.contact.life * (j.contact.strong ? 3.2 : 1.5);
      fy += j.contact.life * (g.action === "upper" ? 4 : -0.8);
    }
    if (still && f) {
      yaw = 0;
      d = f === "wake" ? 16 : 24;
    }

    if (!still && !j.flying && !j.boss && !f && j.caught) d -= 1.12;
    const a =
      first || abs(fx - cx) > 55 ? 1 : 1 - Math.exp(-dt * (f ? 5.4 : 8.4));
    cx += (fx - cx) * a;
    cy += (fy - cy) * a;
    dist += (d - dist) * a;

    const shake = still ? 0 : j.shake;
    cam.setPosition(
      cx + yaw + shake * sin(173 * t),
      cy + pitch + shake * cos(137 * t),
      bend(cx) + dist * max(1, 1.57 / (W / H)),
    );
    cam.lookAt(cx, cy, bend(cx));
    mat.setParameter("route", j.part < 4 ? 3.6 : 0);
    const pulse = still ? 0 : j.contact.life * (j.contact.strong ? 5 : 2);
    const storm =
      still || j.part >= 4
        ? 0
        : Math.pow(max(0, cos((t - 5.4) * 0.77)), 74) * 0.49;
    light(1.08 + storm + pulse * 0.23 + min(1, j.rage || j.echoPulse) * 0.66);
    const hit = j.contact;
    mat.setParameter("thunder", storm);
    mat.setParameter("strikePoint", [hit.x, hit.y, hit.z + bend(hit.x)]);
    mat.setParameter(
      "spill",
      j.memory
        ? [pulse, 0.09 * pulse, 0.29 * pulse]
        : [0.12 * pulse, 0.68 * pulse, pulse],
    );

    mat.setParameter("mist", colors[j.region]);
    mat.setParameter("sun", rays[j.region]);
    mat.setParameter("clock", still ? 0 : t);
    mat.setParameter("heroPos", [x, y + 1, z + bend(x)]);
    sky.style.backgroundPosition =
      50 - 38 * cos(cx * 0.008) + "% " + (54 + cy * 0.65) + "%";
    ctx.setTransform(veil.width / W, 0, 0, veil.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const u = (H / dist) * 1.6;
    for (const k of pools.keys()) used[k] = 0;
    if (regent && abs(cx - regent.home) < 36) {
      obj("LastGate", regent.home, regent.base, -9);
      for (const k of [-1, 1])
        obj("Silk", regent.home + k * 6.8, regent.base + 10, -7, 1.3);
    }
    for (const m of j.markers)
      if (!m.broken && abs(m.x - cx) < 24)
        obj("Reliquary", m.x, m.y, -3.35, 0.84);
    for (const orb of j.bolts) {
      obj("Sigil", orb.x, orb.y, orb.z, 0.84, 0, t * 240);
      const [sx, sy] = xy(orb.x, orb.y, orb.z);
      halo(sx, sy, u * 1.64, "#b36aff");
      arc(sx, sy, sx - u * 1.7 * Math.sign(orb.vx), sy, "#f4b9ff", 2, 0.11 * u);
    }
    for (const q of j.shocks) {
      const k = 1 - q.life / 0.74;
      const [sx, sy] = xy(q.x, q.y, q.z);
      if (q.type === "ground" || q.type === "stone") {
        obj("Rift", q.x, q.y + 0.092, q.z, min(1, k * 8, q.life * 5));
        if (!still)
          for (let i = 0; i < 10; i++) {
            const a = i * 2.4,
              r = k * (2 + (i % 4));
            obj(
              "Chip",
              q.x + cos(a) * r,
              q.y + max(0, k * (1 - k) * (6 + (i % 6))),
              q.z + sin(a) * r * 0.61,
              ((i % 3) + 1) * q.life * 0.32,
              i * 52,
              k * 301,
              i * 68,
            );
          }
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(1, 0.24);
        ctx.globalAlpha = (1 - k) ** 2;
        circle(0, 0, (0.44 + 4.5 * k) * u, gold, 3);
        ctx.restore();
      }
      if (q.type === "chain" && k < 0.62 && !still) {
        const [ox, oy] = xy(x, y + 1.44, z);
        arc(ox, oy, sx, sy, blue, 3 * (1 - k), u * 0.27);
        halo(sx, sy, 2 * u, blue, 1 - k);
      }
    }
    for (const b of j.map) {
      if (abs(b.x - cx) > 38 || b.drop > 2.5) continue;
      const X = b.x,
        Y = b.y,
        Z = b.z,
        i = Math.round(X / 10) + j.part * 7;
      obj(
        j.part === 2
          ? b.type === "!"
            ? "Fracture"
            : "Glass"
          : "Road" + (b.type === "!" ? 2 : j.region),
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
      if (j.part < 4) {
        const n = Math.round(X / 10);
        if (n % 2 === 0 && b.type !== "!") obj("Vault", X, Y, 1.55);
        const tower =
          (j.part === 0 && X === j.end - 10) || (j.part === 1 && n % 10 === 1);
        if (tower) {
          obj("Belfry", X, Y, -10);
          obj("Chime", X, Y + 9, -10, 1, 0, still ? 0 : sin(t * 4.34) * 24);
          for (const side of [-1, 1]) obj("Silk", X + 4.8 * side, Y + 8, -8);
        } else if ((n + j.part * 2) % 8 === 0) {
          const x = X - 5;
          obj("Rose", x, Y + 4.2, -11, 0.95);
          obj("Frame", x, Y + 4.2, -11.7, 0.95);
          const [rx, ry] = xy(x, Y + 4.2, -11);
          halo(rx, ry, u * 3, blue, 0.46);
        } else if ((n + j.part) % 6 === 3) {
          obj("Sluice", X, Y + 2, -20, 0.76);
          obj("Cascade", X, Y + 1.4, -19.41, 0.75);
          obj("Ruin", X, Y + 2, -20, 0.88);
        }
        if (j.part === 3 && n % 2 === 0)
          obj("Cedar", X, Y - 3, -10, 1.17, i * 41);
        if (j.part === 2 && n % 3 === 1) obj("Spire", X, Y - 4, -10, 1.24);
      }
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
      if (
        (j.part >= 4 || (X % 80 !== 0 && !(j.part === 1 && X % 100 === 10))) &&
        i !== 0 &&
        (i % 4 === 0 || i % 5 === 3) &&
        !j.boss
      )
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
        tilt =
          e.hp <= 0
            ? (e.t - 0.65) * 230
            : e.flash * (136 + 55 * (e.wound ?? 0)) * dir;
      if (e.mode === "hide") continue;
      shade(a, e.base, c, 3);
      if (e.kind === "Regent") {
        const bob = 0.12 * sin(t * 3) - wind * 0.38;
        const lift = e.hp <= 0 ? -min(2, (1.42 - e.t) * 2) : 0;
        const root = b + lift + bob;
        monster(a, root, c, 1.58, false, wind, smash, tilt * 0.48, dir);
        obj("Regalia", a, root + 3.29, c, 1.58, dir * 24, tilt * 0.4);
        obj(
          "SunDial",
          a,
          root + 5.35,
          c - 0.94,
          1.12,
          0,
          still ? 0 : sin(t * 1.8) * 12 + wind * 29,
        );
        const [rx, ry] = xy(a, root + 3.28, c + 1.8);
        halo(
          rx,
          ry,
          u * (1.82 + wind),
          e.hp < e.max * 0.5 ? pink : gold,
          0.42 + wind * 0.4,
        );
      } else if (e.kind === "Oracle" || e.kind === "Phantom") {
        const phantom = e.kind === "Phantom";
        obj("Oracle", a, b + 1.38, c, 1, dir * 28, tilt - 12 * wind);
        for (const k of [-1, 1]) {
          obj(
            "Sigil",
            a + 1.1 * k,
            b + 1.37 + wind + 0.21 * sin(t * 4 + k),
            c + 0.34,
            0.73,
            0,
            k * t * 96,
          );
          if (phantom && wind && k === 1) {
            const mirage = a + dir * 5;
            obj(
              "Oracle",
              mirage,
              b + 1.4,
              c - 1,
              0.88,
              -dir * 26,
              6 * sin(t * 6),
            );
            const [mx, my] = xy(mirage, b + 2, c);
            halo(mx, my, u * 2.4, "#9779ff", 0.68);
          }
        }
      } else if (["Hound", "Kite", "Lynx", "Scarab"].includes(e.kind)) {
        const bird = e.kind === "Kite",
          beetle = e.kind === "Scarab",
          cat = e.kind === "Lynx";
        const run =
          (e.mode === "idle" && e.t <= 0 && abs(x - a) < 16) ||
          e.mode === "retreat";
        const phase = t * (cat ? 17 : 12) + e.home;
        const bounce = run ? 0.16 * abs(sin(phase)) : 0.045 * sin(t * 5);
        const body = obj(
          e.kind,
          a,
          b + 1.17 + bounce - 0.32 * wind,
          c,
          cat ? 0.9 : 1,
          dir === 1 ? -14 : 194,
          tilt,
        );
        body.rotateLocal(
          0,
          0,
          smash * (beetle ? 0 : bird ? -32 : 12) -
            wind * 12 +
            sin(phase) * (run ? 6 : 1),
        );
        // Socket transforms follow the same recoil, bank and death tumble as the torso.
        function joint(
          name: string,
          dx: number,
          dy: number,
          dz: number,
          roll: number,
          scale = 1,
          flap = 0,
        ) {
          const point = body
            .getWorldTransform()
            .transformPoint(vec.set(dx, dy, dz));
          const limb = obj(name, point.x, point.y, point.z, scale);
          limb.setRotation(body.getRotation());
          limb.rotateLocal(flap, 0, roll);
        }
        joint(
          e.kind + "Mask",
          0.91,
          0.04,
          0,
          wind * 28 - smash * 16 + sin(t * 5) * 4,
          cat ? 0.94 : 1,
        );
        for (const side of [-1, 1]) {
          if (bird)
            joint(
              "Quill",
              0.3,
              0.37,
              side * 0.43,
              wind * 25,
              1,
              side * (47 + sin(t * 12) * 36 + smash * 22),
            );
          else
            for (const k of beetle ? [-1, 0, 1] : [-1, 1]) {
              const stride = sin(phase + (k < 0 ? PI : 0) + side * 1.57);
              joint(
                beetle ? "Claw" : "Paw",
                k * 0.75,
                -0.04 + (run ? 0.2 * max(0, stride) : wind * 0.2),
                side * 0.47,
                run ? stride * 34 : smash ? k * 27 : wind * k * 16,
                cat ? 0.88 : 1,
                side * (beetle ? -24 : -6),
              );
            }
        }
        if (!beetle && !bird)
          joint("Barb", -1, 0.1, 0, 16 * sin(t * 7) - wind * 41);
      } else if (e.kind === "Wisp")
        obj("Wisp", a, b + 1.24, c, 0.9, dir * 26, t * 48);
      else monster(a, b, c, 0.96, false, wind, smash, tilt, dir);
      const [X, Y] = xy(
        a,
        b + (e.kind === "Regent" ? 8.4 : e.kind === "Guard" ? 5.1 : 3.48),
        c,
      );
      if (e.kind !== "Regent" && e.hp > 0 && (wind || e.hp < e.max)) {
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "#160e23";
        ctx.fillRect(X - u, Y, 2 * u, 4);
        ctx.fillStyle = pink;
        ctx.fillRect(X - u, Y, (2 * u * e.hp) / e.max, 3);
        ctx.globalCompositeOperation = "lighter";
      }
      if (wind && (e.kind === "Regent" || e.kind === "Oracle")) {
        const [mx, my] = xy(e.aim ?? a, e.base + 0.14, e.lane ?? 0);
        const r = e.kind === "Oracle" ? 1.24 : (e.cast ?? 0) % 2 ? 4.2 : 2.2;
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(1, 0.27);
        ctx.fillStyle = "#f12f6444";
        ctx.beginPath();
        ctx.arc(0, 0, r * u, 0, 2 * PI);
        ctx.fill();
        circle(0, 0, r * u, pink, 4);
        circle(0, 0, (1 - wind) * r * u, gold, 3);
        ctx.restore();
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
      fury.translate(0, 0, bend(fury.getPosition().x));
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
    if (j.part === 2 && f === "cross") {
      g.preview = "breakChains";
      g.phase = clamp(age / 1.52);
      if (age < 0.84) {
        const [hx, hy] = xy(x, y + 1.6, z);
        circle(hx, hy, u * (2.2 + smooth((age - 0.42) / 0.42) * 3), pink, 3);
        halo(hx, hy, u * 3, pink, 0.43);
      }
    } else if (
      !f &&
      !j.flying &&
      !j.rage &&
      g.punch < 0 &&
      !g.hurt &&
      !j.dash
    ) {
      if (j.counter > 0.6) {
        g.preview = "brace";
        g.phase = 1 - (j.counter - 0.6) / 0.24;
      } else if (j.land) g.preview = "stoneLand";
      else if (
        g.ground &&
        !g.guard &&
        abs(g.vx) < 0.3 &&
        j.age % 6 > 4.8 &&
        !j.caught
      ) {
        g.preview = "listen";
        g.phase = ((j.age % 6) - 4.8) / 1.2;
      }
    }
    if (f === "gate" || (j.finishTime && g.punch < 0)) {
      g.preview = f === "gate" ? "duelCall" : "celebrate";
      g.phase = f === "gate" ? clamp(age / 2.25) : 1 - j.finishTime / 1.68;
    } else if (!f && !j.flying && g.punch < 0 && !j.rage) {
      if (g.hurt) {
        g.preview = g.vy > 0 ? "shockHigh" : "shockBody";
        g.phase = 1 - g.hurt / 0.32;
      } else if (j.dash) {
        g.preview = j.memory ? "airBreak" : "slipBack";
        g.phase = 1 - j.dash / 0.22;
      } else if (!g.ground && !j.land && !g.guard) {
        g.preview =
          g.vy > 4
            ? g.jumps === 2
              ? "doubleRise"
              : "toeOff"
            : g.vy < -4
              ? "diveFast"
              : "apex";
        g.phase = clamp(
          g.vy > 4
            ? (15 - g.vy) / 11
            : g.vy < -4
              ? (-g.vy - 4) / 12
              : (4 - g.vy) / 8,
        );
      }
    }
    if (j.duo && !f) {
      g.preview = "duet";
      g.phase = duetPhase(g.hero, j.duo);
    }
    pose(g);
    const drop = f === "wake" ? 13 * (1 - smooth(age / 1.14)) : 0;
    const vy = drop + (f === "heart" ? 6 * sin(PI * clamp((age - 1) / 4)) : 0);
    const duetWeight = still || f ? 0 : sin((PI * j.duo) / 0.78);
    const front = z + duetWeight * 2.6;
    const vx =
      f === "heart"
        ? x + (31 - x) * smooth((age - 1.3) / 1.9)
        : x - g.dir * duetWeight * 1.52;
    volt.enabled = !j.memory;
    player.setPosition(vx, y + vy, front + bend(vx));
    if (["stoneLand", "brace", "breakChains"].includes(g.preview)) {
      const rows = bank[g.hero][g.preview][2];
      player.translate(
        0,
        rows[Math.round(clamp(g.phase) * (rows.length - 1))][2] * 0.001,
        0,
      );
    }
    if (f === "cross" && j.part === 2 && age < 1.25) {
      const release = clamp((age - 0.45) / 0.8);
      for (const side of [-1, 1]) {
        const wrist = player
          .findByName(side === 1 ? "HandL" : "HandR")!
          .getPosition();
        for (let i = 0; i < 12; i++) {
          const dx = side * (0.34 * i + release * 3);
          obj(
            "Link",
            wrist.x + dx,
            wrist.y + i * 0.17 + release * (3 * sin(i) - 5 * release),
            wrist.z - bend(wrist.x),
            1,
            60 * (i % 2),
            side * (24 + release * i * 60),
          );
        }
      }
    }
    player.setLocalScale(1, 1, 1);
    player.enabled = !(f === "wake" && age > 7.55);
    if (j.part === 8 && !f && vx > j.end - 20) {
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
    const [px, py] = xy(
      vx + g.dir * duetWeight * 2.85,
      y + vy + 1.71,
      front + 0.91,
    );
    if (
      (j.memory && j.furyTime) ||
      (!j.memory && j.sparksHeld === 3) ||
      j.dodge ||
      j.finishTime
    ) {
      const accent = j.memory && j.furyTime ? pink : blue;
      halo(px, py, 3.3 * u, accent, 0.24);
      if (!still)
        for (let i = 0; i < 8; i++) {
          const a = t * 3 + (i * PI) / 4;
          circle(
            px,
            py,
            u * (2.04 + 0.23 * sin(a * 3)),
            accent,
            u * 0.032,
            a,
            a + 0.29,
          );
        }
    }
    if (j.finishTime && !still) {
      const edge = H * 0.067 * min(1, j.finishTime * 4);
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#060718";
      ctx.fillRect(0, 0, W, edge);
      ctx.fillRect(0, H - edge, W, edge);
      ctx.restore();
    }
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
    for (const actor of [volt, fury])
      if (actor.enabled) {
        for (const side of ["L", "R"]) {
          const hand = actor.findByName("Hand" + side)!,
            point = hand.getPosition();
          const cuff = obj(
            actor === volt ? "StormCuff" : "EmberCuff",
            point.x,
            point.y,
            point.z - bend(point.x),
            actor === volt ? 0.84 : 0.72,
          );
          cuff.setRotation(hand.getRotation());
          cuff.rotateLocal(90, 0, 0);
        }
      }
    if (!f && (j.duo || j.relay)) {
      const duo = j.duo > 0,
        phase = clamp(1 - (duo ? j.duo / 0.78 : j.relay / 0.41));
      const mate = j.memory ? volt : fury,
        partner = j.memory ? guest : girl;
      const tint = j.memory ? blue : pink;
      partner.dir = partner.face = g.dir;
      partner.t = t;
      partner.preview = duo ? "duet" : "handoff";
      partner.phase = duo ? duetPhase(partner.hero, j.duo) : phase;
      mate.enabled = true;
      if (j.memory) original(partner);
      else emote(partner);
      const gap = duo ? 2.55 + 1.4 * cos(phase * PI) : 1.2 + phase * 3.2;
      const mx = vx - g.dir * gap,
        my = y + (still ? 0 : sin(phase * PI) * (duo ? 1.65 : 0.96));
      const size = duo
        ? smooth(phase * 6) * smooth((1 - phase) * 5)
        : 1 - smooth(phase);
      mate.setLocalScale(size, size, size);
      mate.setPosition(mx, my, front + bend(mx) - 0.75);
      const [sx, sy] = xy(mx, my + size * 1.6, front - 0.75);
      halo(sx, sy, u * (duo ? 3.3 : 2.8 * size), tint, 0.48);
      if (!still) {
        arc(sx, sy, px, py, tint, 3, u * 0.27);
        if (duo)
          arc(
            sx,
            sy,
            px + g.dir * 3 * u,
            py,
            phase > 0.32 ? blue : pink,
            4,
            u * 0.54,
          );
      }
    } else if (fury.enabled && !j.memory && f !== "heart") {
      const p = fury.getPosition(),
        [X, Y] = xy(p.x, p.y + 1.62, p.z - bend(p.x));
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
        for (let k = 0; k < (j.duo ? 3 : 7); k++)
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
    if (j.contact.life > 0 && !still) {
      const hit = j.contact,
        k = 1 - hit.life / 0.17;
      const [hx, hy] = xy(hit.x, hit.y, hit.z);
      ctx.globalAlpha = 1 - k;
      circle(
        hx,
        hy,
        (0.41 + k * (hit.strong ? 3.2 : 1.9)) * u,
        j.memory ? pink : blue,
        u * 0.095 * (1 - k),
      );
      if (hit.strong) circle(hx, hy, (0.85 + k * 3.5) * u, gold, u * 0.052);

      halo(
        hx,
        hy,
        (hit.strong ? 2.18 : 1.76) * u,
        hit.strong ? gold : j.memory ? pink : blue,
        (1 - k) * 0.54,
      );
      ctx.globalAlpha = (1 - k) ** 2;
      for (let i = 0; i < (hit.strong ? 12 : 7); i++) {
        const a = i * 2.4,
          rad = u * (i % 2 ? 2.46 : 1.25);
        arc(
          hx + 0.39 * u * cos(a),
          hy + 0.39 * u * sin(a),
          hx + rad * cos(a),
          hy + rad * sin(a),
          i % 3 ? gold : blue,
          2.14,
          u * 0.034,
        );
      }
    }
    ctx.globalAlpha = 1;
    if (g.punch >= 0) {
      const [start, length] = bank[g.hero][g.action];
      const phase = (g.punch * 60 - start + 2) / (length + 4);
      if (phase > 0 && phase < 1) {
        const a = g.dir === 1 ? 0 : PI,
          front =
            a +
            g.dir * ((g.action === "upper" ? 1 : -1) * (1.36 - phase * 2.35));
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
      if (!still && p.life / p.max > 0.69)
        halo(X, Y, u * 0.49, p.color, j.duo ? 0.12 : 0.29);
    }
    ctx.globalAlpha = 1;
    if (!still && j.part < 4) {
      if (storm > 0.08) halo(W * 0.66, 0, W * 0.78, "#74d9ff", storm * 0.38);
      for (let i = 0; i < 4; i++) {
        const ox = W * ((i * 0.37 + 0.12 - cx * 0.004 + 12) % 1);
        const gradient = ctx.createLinearGradient(ox, 0, ox, H * 0.77);
        gradient.addColorStop(0, "#a3ddff16");
        gradient.addColorStop(1, "#76efff00");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(ox, 0);
        ctx.lineTo(ox + u * 1.1, 0);
        ctx.lineTo(ox - u * 2, H * 0.78);
        ctx.lineTo(ox - u * 5, H * 0.78);
        ctx.fill();
      }
      for (let i = 0; i < 17; i++) {
        const ax = W * ((i * 0.274 + t * 0.013 - cx * 0.016 + 16) % 1),
          ay = H * (0.81 + 0.16 * sin(t * 0.66 + i * 2.41));
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(i + t * 2);
        ctx.fillStyle = i % 2 ? "#ffbf666a" : "#ff874994";
        ctx.beginPath();
        ctx.ellipse(0, 0, u * 0.14, u * 0.052, 0, 0, 2 * PI);
        ctx.fill();
        ctx.restore();
      }
    }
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
