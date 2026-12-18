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
    if(ink.a>1.5 && ink.a<3.5)gl_Position.z+=.002*gl_Position.w;}`,
    fragmentGLSL: `uniform vec3 localFighter; varying vec4 ink; varying vec3 world; varying vec3 local;
  void main(){
    vec3 c=ink.rgb;
    // Cut away foreground walls directly between the camera and the local fighter.
    vec3 delta=world-localFighter;
    if(ink.a>=2. && ink.a<4. && delta.z>.7 && delta.y>-.6 &&
      length(vec2(delta.x,.8165*delta.y-.57735*delta.z))<2.18 &&
      mod(gl_FragCoord.x+gl_FragCoord.y,3.)>0.5)discard;
    if(mod(ink.a,2.)<.5){
      float cell=fract(world.x*.56);
      float rib=smoothstep(.0,.032,cell)-smoothstep(.966,1.,cell);
      c*=.72+.28*rib;
      c+=vec3(.033,.023,.067)*(.5+.5*sin(world.x*2.8+world.y*.41));
    }
    if(ink.a>=4.){
      float fog=smoothstep(14.,53.,-world.z);
      c=mix(c*vec3(.69,.49,.9),vec3(.19,.048,.36),fog*.65);
      c+=vec3(.26,.012,.39)*exp(-abs(world.y+11.)*.12);
      c=mix(c,vec3(.105,.026,.22),smoothstep(11.,31.,-world.y)*.84);
    }else if(mod(ink.a,2.)<.5 && abs(local.y)<.006){
      vec2 cell=abs(fract(local.xz*.75)-.5);
      float grid=smoothstep(.455,.5,max(cell.x,cell.y));
      float ripple=.72+.28*sin(87.*world.z+sin(world.x*43.));
      float streak=pow(.5+.5*sin(world.x*1.51+sin(world.z*39.)*.16),8.);
      vec3 neon=mix(vec3(.02,.57,1.),vec3(1.,.035,.53),smoothstep(-3.,1.,world.x));
      c=c*.66+(.18+.48*streak)*ripple*neon*exp(-abs(world.z)*.088);
      c+=vec3(1.,.38,.025)*pow(.5+.5*cos(world.x*1.13),14.)*.41*ripple;
      c*=1.-.54*grid;
    }
    gl_FragColor=vec4(c,1.);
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
            +lit + (name === "Ledge" ? 2 : name === "Skyline" ? 4 : 0),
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
    skyline.setLocalPosition(layer * 1.9, -8, -half - 5 - layer * 8);
  }
  // Stagger lower towers around the deck to give the skyline depth below the rail.
  body("Skyline", (box) => {
    for (let i = -19; i <= 19; i++) {
      const x = stage.center + i * 1.92;
      const z = -half + Math.min(half, Math.abs(i) * 1.92) - 1.6;
      const y = -7 + Math.sin(i * 57) * 3.8;
      const color = [0xf030a4, 0x53aeff, 0x8245ff][Math.abs(i) % 3];
      box(x, y - 11, z, 1.72, 22, 1.76, dark);
      box(x, y - 0.18, z, 1.77, 0.23, 1.84, color, true);
      box(x, y + 0.25, z, 0.85, 0.52, 0.94, steel);
      box(x, y + 1, z, 0.06, 1.66, 0.06, steel);
      box(x, y + 1.82, z, 0.11, 0.16, 0.11, pink, true);
      for (let j = 0; j < 17; j++) {
        if ((i + j) % 4)
          box(
            x - 0.39,
            y - 0.82 - j * 0.69,
            z + 0.89,
            0.25,
            0.18,
            0.05,
            color,
            true,
          );
        if ((i * 7 + j) % 3)
          box(
            x + 0.25,
            y - 0.82 - j * 0.69,
            z + 0.89,
            0.55,
            0.15,
            0.05,
            color,
            true,
          );
      }
    }
  });
  const plan = stage.plan!;
  function deck(i: number) {
    const base = i < 0;
    const l = base ? { w: half, depth: 0, y: 0 } : plan[i];
    const a = l.depth ? l.w : l.w * Math.SQRT1_2,
      b = l.depth || a;
    const light = [cyan, pink, 0xff6234, gold, cyan, gold][i] ?? gold;
    const node = body(base ? "Base" : "Ledge", (box) => {
      const h = base ? 2.1 : i === 4 ? 0.81 : l.y;
      box(0, -h * 0.5, 0, a * 2, h, b * 2, dark);
      box(0, -0.075, 0, a * 2, 0.15, b * 2, 0x262246);
      // Recessed vents, hazard striping and luminous trim on all four walls.
      for (const flip of [false, true])
        for (const s of [-1, 1]) {
          const w = flip ? b : a,
            d = flip ? a : b;
          function panel(
            x: number,
            y: number,
            z: number,
            u: number,
            v: number,
            t: number,
            color: number,
            lit = false,
          ) {
            const edge = s * (d + z);
            if (flip) box(edge, y, x, t, v, u, color, lit);
            else box(x, y, edge, u, v, t, color, lit);
          }
          panel(0, -0.31, 0, 2 * w, 0.4, 0.22, steel);
          panel(0, -0.12, 0.11, 2 * w, 0.13, 0.11, light, true);
          panel(0, -0.018, -0.06, 2 * w, 0.05, 0.095, light, true);
          panel(0, -h + 0.15, 0.09, w * 2, 0.14, 0.16, steel);
          const n = Math.ceil(w / 1.45);
          for (let k = 0; k < n; k++) {
            const x = w * (((k + 0.5) * 2) / n - 1);
            panel(x, -0.39, 0.13, 0.53, 0.065, 0.08, light, true);
            if (i === 4) continue;
            panel(
              x,
              -h * 0.54,
              0.06,
              (2 * w) / n - 0.2,
              h - 0.76,
              0.12,
              0x292444,
            );
            panel(x - 0.93, -h * 0.52, 0.19, 0.18, h - 0.42, 0.27, steel);
            panel(
              x - 0.93,
              -h * 0.55,
              0.34,
              0.072,
              h * 0.46,
              0.07,
              k % 2 ? gold : light,
              true,
            );
            for (let j = 0; j < (h > 3 ? 5 : 2); j++)
              panel(
                x + 0.22,
                -0.82 - j * 0.28,
                0.13,
                1.17,
                0.12,
                0.08,
                (j + k) % 3 === 0 ? light : dark,
                (k + j) % 3 === 0,
              );
            if (h > 3) {
              panel(x + 0.16, -2.84, 0.17, 1.55, 0.72, 0.25, dark);
              panel(x + 0.16, -2.84, 0.32, 1.34, 0.5, 0.07, steel);
              panel(x + 0.16, -2.84, 0.37, 0.87, 0.12, 0.05, gold, true);
            }
          }
        }
      if (i <= 1 && i >= 0) {
        // Vent banks and safety lighting along the far roof edge.
        for (const k of [-1, 0, 1]) {
          const x = k * 1.08;
          box(x, 0.41, -b + 0.67, 1.03, 0.82, 1.12, steel);
          for (let j = 0; j < 4; j++)
            box(x, 0.17 + j * 0.16, -b + 0.1 + 1.16, 0.78, 0.08, 0.06, dark);
          box(x, 0.84, -b + 0.64, 0.7, 0.04, 0.74, dark);
          box(x, 0.87, -b + 0.64, 0.14, 0.04, 0.74, light, true);
        }
      }
      if (i === 4) {
        for (const s of [-1, 1]) {
          box(s * (a - 0.5), -3, 0, 1, 6, b * 2, steel);
          box(s * (a - 0.5), -3, b, 0.2, 5.92, 0.14, pink, true);
          box(s * (a - 0.5), 0.55, 0, 0.15, 1.1, 2 * b, dark);
          box(s * (a - 0.5), 1.12, 0, 0.17, 0.08, 2 * b, gold, true);
        }
      }
      if (i === 5) {
        const z = -b + 0.36;
        box(0, 1.55, z, 6.6, 3.1, 2.5, dark);
        box(0, 1.55, z + 1.3, 5.8, 1.55, 0.1, 0xfc6927, true);
        box(0, 0.96, z + 1.57, 6.2, 0.16, 0.68, gold, true);
        for (let k = -2; k <= 2; k++) {
          box(k * 1.2, 1.76, z + 1.41, 0.13, 1.49, 0.12, dark);
          box(k * 1.2, 0.44, z + 2.1, 0.55, 0.18, 0.55, 0xf23e3a);
          box(k * 1.2, 0.2, z + 2.1, 0.12, 0.4, 0.12, steel);
        }
        box(0, 3.07, z, 7.3, 0.44, 3.25, steel);
        box(0, 2.84, z + 1.65, 7.28, 0.09, 0.08, pink, true);
        box(0, 3.69, z + 0.8, 3.6, 1.96, 0.32, dark);
        for (let j = 0; j < 4; j++)
          box(
            0,
            3.16 + j * 0.13,
            z + 1,
            0.8 + 0.31 * j,
            0.085,
            0.09,
            gold,
            true,
          );
        for (const s of [-1, 0, 1])
          box(0.39 * s, 4.04, z + 1, 0.075, 0.57, 0.1, 0xff6627, true, -0.35);
      }
    });
    if (!l.depth) node.setLocalEulerAngles(0, 45, 0);
    return node;
  }
  deck(-1).setLocalPosition(stage.center, 0, 0);
  const lifts = plan.slice(0, 6).map((_, i) => deck(i));
  body("Ledge", (box) => {
    for (const { x, y, z, w, depth } of plan.slice(6)) {
      box(x, y - 0.2, z, 2 * w, 0.4, depth * 2, dark);
      box(x, y - 0.045, z + depth, 2 * w, 0.07, 0.045, steel);
      for (const s of [-1, 1])
        box(
          x + s * (w - 0.09),
          y - 0.025,
          z,
          0.12,
          0.09,
          depth * 2,
          gold,
          true,
        );
    }
  });
  if (stage.live)
    body("Pads", (box) => {
      for (const sign of [-1, 1]) {
        const x = stage.center + sign * stage.width * 1.95,
          z = stage.width * 2.62;
        box(x, 0.04, z, 2.35, 0.08, 2.35, steel);
        box(x, 0.1, z, 2.12, 0.05, 2.12, dark);
        for (const s of [-1, 1]) {
          box(x + s * 0.95, 0.14, z, 0.06, 0.04, 2, cyan, true);
          for (let j = 0; j < 3; j++)
            box(
              x + s * 0.31,
              0.15,
              z + 0.55 - j * 0.56,
              0.63,
              0.05,
              0.21,
              cyan,
              true,
            );
        }
      }
    });
  const local = new Float32Array(3);
  material.setParameter("localFighter", local);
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
      local[0] = q.player.x;
      local[1] = q.player.y + 1.8;
      local[2] = q.player.z;
      boxes.forEach((node, i) => {
        const c = q.cargo[i];
        node.enabled = !c.reset;
        node.setLocalPosition(c.x, c.y + 0.74, c.z);
        node.setLocalEulerAngles(0, 18, c.angle);
      });
    },
    destroy() {
      nodes.forEach((n) => n.destroy());
      material.destroy();
    },
  };
}
