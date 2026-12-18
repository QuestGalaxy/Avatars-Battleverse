import * as pc from "playcanvas";
import type { Brawl } from "./brawl";

// Batch the architecture by rigid body so each moving roof has one draw call.
export function buildRooftop(
  root: pc.Entity,
  q: Brawl,
  device: pc.GraphicsDevice,
) {
  const stage = q.stage!,
    nodes: pc.Entity[] = [];
  const material = new pc.ShaderMaterial({
    uniqueName: "NeonDistrict",
    attributes: {
      vertex_position: pc.SEMANTIC_POSITION,
      vertex_color: pc.SEMANTIC_COLOR,
    },
    vertexGLSL: `attribute vec3 vertex_position; attribute vec4 vertex_color;
  uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection; varying vec4 ink; varying vec3 world; varying vec3 local;
  void main(){local=vertex_position;ink=vertex_color;vec4 p=matrix_model*vec4(vertex_position,1.);world=p.xyz;gl_Position=matrix_viewProjection*p;
    // Let fighters pass in front of one-way ledges on both ascent and descent.
    if(ink.a>1.5)gl_Position.z+=.009*gl_Position.w;}`,
    fragmentGLSL: `varying vec4 ink; varying vec3 world; varying vec3 local;
  void main(){
    vec3 c=ink.rgb;
    if(mod(ink.a,2.)<.5){
      float cell=fract(world.x*.56);
      float rib=smoothstep(.0,.032,cell)-smoothstep(.966,1.,cell);
      c*=.72+.28*rib;
      c+=vec3(.033,.023,.067)*(.5+.5*sin(world.x*2.8+world.y*.41));
    }
    if(ink.a>1.5){
      vec3 edge=mix(vec3(.08,.6,1.),vec3(1.,.08,.52),step(.5,fract(world.y*.129)));
      c+=edge*(.47*exp(-abs(local.y+.1)*5.)+.12*exp(-abs(local.y+.89)*6.));
    }
    if(world.z< -6.){
      c*=vec3(.62,.49,.84);
      c+=vec3(.19,.03,.28)*exp(-abs(world.y-5.)*.12);
    }
    float fog=smoothstep(6.,36.,-world.z);
    gl_FragColor=vec4(mix(c,vec3(.19,.073,.36),fog*.69),1.);
  }`,
  });
  material.cull = pc.CULLFACE_NONE;
  const cyan = 0x41faff,
    pink = 0xff429f,
    gold = 0xffb435,
    steel = 0x414673,
    dark = 0x141535;
  function body(
    name: string,
    draw: (
      box: (
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        col: number,
        glow?: boolean,
        angle?: number,
      ) => void,
    ) => void,
  ) {
    const p: number[] = [],
      color: number[] = [],
      indices: number[] = [];
    draw((x, y, z, w, h, d, col, lit = false, angle = 0) => {
      const sn = Math.sin(angle),
        cs = Math.cos(angle);
      const faces = [
        [4, 5, 7, 6],
        [2, 3, 7, 6],
        [0, 4, 6, 2],
        [1, 5, 7, 3],
        [0, 1, 3, 2],
        [0, 1, 5, 4],
      ];
      for (const [i, face] of faces.entries()) {
        const k = p.length / 3;
        indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
        const shade = lit ? 1 : [0.86, 1.38, 0.72, 0.53, 0.45, 0.38][i];
        for (const j of face) {
          const u = (j & 1 ? 0.5 : -0.5) * w,
            v = (j & 2 ? 0.5 : -0.5) * h;
          p.push(
            x + cs * u - sn * v,
            y + sn * u + cs * v,
            z + (j & 4 ? 0.5 : -0.5) * d,
          );
          color.push(
            ...[16, 8, 0].map((s) => (((col >> s) & 255) * shade) / 255),
            +lit + (name === "Ledge" ? 2 : 0),
          );
        }
      }
    });
    const mesh = new pc.Mesh(device);
    mesh.setPositions(p);
    mesh.setColors(color);
    mesh.setIndices(indices);
    mesh.update();
    const node = new pc.Entity(name);
    node.addComponent("render", {
      meshInstances: [new pc.MeshInstance(mesh, material, node)],
      castShadows: false,
    });
    root.addChild(node);
    nodes.push(node);
    return node;
  }
  const half = 9.21 * stage.width;
  for (const layer of [0, 1, 2]) {
    const skyline = body("Skyline", (box) => {
      for (let i = -15; i <= 15; i++) {
        const n = i + 42 * layer,
          x = i * 5.6,
          top = 3 + layer * 6 + 6 * Math.sin(n * 53.5) + 3 * Math.cos(n * 7.3),
          ink = n % 2 ? 0x684399 : 0x255886;
        box(x, top - 21, 0, 5.35, 42, 3, dark);
        box(x - 0.6, top + 0.42, 0, 2.5, 0.84, 2, steel);
        box(x - 0.65, top + 1.6, 0, 0.09, 2.8, 0.1, steel);
        box(x - 0.65, top + 3, 0, 0.18, 0.18, 0.1, pink, true);
        box(x + 2.1, top - 5, 1.55, 0.12, 9, 0.1, ink, true);
        if (i % 3 === 0) {
          box(x + 1, top - 3, 1.82, 1.16, 5, 0.34, dark);
          box(
            x + 0.4,
            top - 3,
            2.04,
            0.068,
            5,
            0.13,
            n % 2 ? pink : cyan,
            true,
          );
          for (let k = 0; k < 4; k++) {
            box(
              x + 1,
              top - 1.26 - k * 1.12,
              2.04,
              0.63,
              0.14,
              0.09,
              pink,
              true,
              0.35,
            );
            box(
              x + 1,
              top - 1.57 - k * 1.12,
              2.04,
              0.14,
              0.69,
              0.09,
              gold,
              true,
              -0.43,
            );
          }
        }
        for (let j = 0; j < 13; j++) {
          box(
            x - 1.55,
            top - 1 - j * 1.47,
            1.58,
            0.56,
            0.19,
            0.12,
            j % 5 ? ink : 0xae538f,
            true,
          );
          if ((n + j) % 3)
            box(x + 0.23, top - 1 - j * 1.47, 1.58, 1.06, 0.2, 0.12, ink, true);
        }
      }
    });
    skyline.setLocalPosition(layer * 1.9, 0, -11 - layer * 10);
  }
  function roof(w: number, i: number) {
    const light = i < 0 ? gold : [cyan, pink, 0xb78aff][i % 3],
      base = i < 0;
    return body(base ? "Base" : "Ledge", (box) => {
      box(0, base ? -2.4 : -0.48, 0, 2 * w, base ? 4.8 : 0.96, 2.3, dark);
      box(0, -0.11, 0, 2 * w, 0.22, 2.46, steel);
      box(0, -0.095, 1.25, 2 * w, 0.12, 0.08, light, true);
      box(0, -0.037, 1.3, 2 * w, 0.043, 0.03, 0xffffff, true);
      box(0, -0.89, 1.16, 2 * w - 0.16, 0.06, 0.08, light, true);
      const count = Math.max(1, Math.floor(w / 1.36)),
        s = (w * 2) / count;
      for (let j = 0; j < count; j++) {
        const x = -w + (j + 0.5) * s;
        box(x, -0.55, 1.16, s - 0.14, 0.49, 0.1, steel);
        box(x, -0.55, 1.23, s - 0.32, 0.32, 0.09, dark);
        box(x, -0.54, 1.3, 0.42, 0.073, 0.06, light, true);
        for (const d of [-1, 1])
          box(
            x + d * (s * 0.5 - 0.35),
            -0.54,
            1.29,
            0.11,
            0.38,
            0.08,
            0x657697,
            false,
            -0.42,
          );
        if (base) {
          box(x, -2.9, 1.16, s - 0.27, 3.5, 0.14, steel);
          for (let k = 0; k < 4; k++)
            box(
              x,
              -1.6 - 0.73 * k,
              1.28,
              s - 0.58,
              0.42,
              0.1,
              (j + k) % 4 ? dark : 0x964fa6,
            );
          box(
            x + s * 0.5,
            -2.84,
            1.29,
            0.06,
            3,
            0.08,
            j % 2 ? cyan : pink,
            true,
          );
        }
      }
      for (const d of [-1, 1]) {
        box(d * (w - 0.14), -0.51, 1.27, 0.21, 0.68, 0.21, light, true);
        box(d * (w - 0.31), -1.08, 0, 0.43, 0.26, 1.6, steel);
      }
    });
  }
  roof(half, -1).setLocalPosition(stage.center, 0, 0);
  const lifts = stage.lifts.map((l, i) => roof(l.w, i));
  const boxes = q.cargo.map(() =>
    body("Cargo", (box) => {
      box(0, 0, 0, 1.38, 1.38, 1.38, 0xa34822);
      for (let k = -2; k <= 2; k++)
        box(k * 0.24, 0, 0.7, 0.217, 1.18, 0.04, k % 2 ? 0xc5682d : 0xdf8340);
      for (const s of [-1, 1]) {
        box(0, s * 0.65, 0, 1.5, 0.2, 1.49, steel);
        box(s * 0.65, 0, 0, 0.19, 1.45, 1.49, steel);
        box(0, 0, 0.76, 1.55, 0.14, 0.07, 0xffbb58, false, s * 0.785);
        for (const t of [-1, 1])
          box(s * 0.63, t * 0.63, 0.77, 0.16, 0.16, 0.1, gold, true);
      }
      box(0, 0, 0.83, 0.44, 0.44, 0.08, dark, false, 0.785);
      box(0, 0, 0.89, 0.24, 0.24, 0.05, cyan, true, 0.785);
    }),
  );
  return {
    lifts,
    boxes,
    step() {
      boxes.forEach((node, i) => {
        const c = q.cargo[i];
        node.enabled = !c.reset;
        node.setLocalPosition(c.x, c.y + 0.74, c.owner >= 0 ? 0.7 : -0.12);
        node.setLocalEulerAngles(0, 18, c.angle);
      });
    },
    destroy() {
      nodes.forEach((n) => n.destroy());
      material.destroy();
    },
  };
}
