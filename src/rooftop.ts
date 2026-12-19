import { throwables } from "./cargo";
import { batchKit } from "./streetkit";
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
    fragmentGLSL: `uniform vec3 localFighter; uniform float radius,centerX,detail;uniform vec3 powerTint;
    float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} varying vec4 ink; varying vec3 world; varying vec3 local;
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
      float fog=.35+.4*smoothstep(12.,42.,-world.z);
      c=mix(c*vec3(.59,.37,.94),vec3(.155,.022,.33),fog*.59);
      c+=vec3(.17,.014,.35)*exp(-abs(world.y+12.)*.19);
      c=mix(c,vec3(.082,.019,.19),smoothstep(11.,29.,-world.y)*.92);
      if(ink.a>4.5)c*=1.32;
    }else if(mod(ink.a,2.)<.5 && abs(local.y)<.001 && world.y>=-.001){
      vec2 coord=local.xz*.87;
      vec2 cell=abs(fract(coord)-.5);
      float edge=max(cell.x,cell.y);
      float id=hash(floor(coord));
      float gutter=smoothstep(.431,.497,edge);
      float bevel=smoothstep(.407,.46,edge)*(1.-gutter);
      float pin=(1.-smoothstep(.017,.054,length(cell-.347)));
      float grit=hash(floor(world.xz*11.));
      float wave=sin(world.z*29.+sin(world.x*16.));
      float puddle=smoothstep(-.35,.55,sin(world.x*1.7+sin(world.z*1.41))+sin(world.z*1.6)+grit*.14);
      float x=world.x+wave*.061+(grit-.5)*.103;
      float dx=x-centerX;
      vec3 blue=vec3(.015,.64,1.),rose=vec3(1.,.014,.46),amber=vec3(1.,.36,.025);
      vec3 lamp=mix(blue,rose,smoothstep(-1.,2.,dx));
      float band=abs(abs(dx)-radius*.44);
      float led=exp(-abs(band-1.98)*2.4)+exp(-abs(band-.33)*3.3);
      vec3 reflections=lamp*(led+.26*exp(-band*.32))+amber*(exp(-abs(dx)*1.1)+exp(-abs(band-3.2)*3.));
      float back=exp(-abs(world.z+radius*.13)*.095);
      c=vec3(.09,.074,.175)+vec3(.027,.033,.077)*id;
      c+=lamp*.09+reflections*(.36+.66*puddle)*(.75+.17*grit+.105*wave)*back;
      if(detail>0.5){
        c+=vec3(.23,.16,.32)*bevel*(.3+.7*grit);
        c=mix(c,vec3(.047,.03,.11),pin*.82);
        c+=vec3(.03,.027,.045)*pow(grit,6.);
      }
      c*=1.-gutter*.63;
      if(world.y<.01){
        vec2 off=vec2(abs(dx),world.z);
        float roof=dot(abs(off-vec2(.44,-.31)*radius),vec2(1.))-radius*.28;
        float block=dot(abs(off-vec2(.49,.245)*radius),vec2(1.))-radius*.165;
        c*=.43+.57*smoothstep(-.17,.92,min(roof,block));
        c+=lamp*.43*exp(-abs(roof)*1.9)+amber*.35*exp(-abs(block)*2.4);
      }
      float lip=radius-abs(dx)-abs(world.z);
      if(world.y<.01)c+=vec3(.48,.11,.88)*exp(-abs(lip)*2.9);
    }else if(ink.a<3.5){
      vec3 wash=mix(vec3(.03,.52,.96),vec3(1.,.01,.49),step(centerX,world.x));
      if(mod(ink.a,2.)<.5)c=c*vec3(.93,.88,1.18)+wash*.105+vec3(.08,.028,.09);
      else c*=1.24;
    }
    if(detail>1.5 && abs(local.y)<.001){
      vec3 offset=world-localFighter;
      float ghost=exp(-abs(offset.x+.035*sin(world.z*51.))*2.5-abs(offset.z-1.4)*.68);
      c+=vec3(.09,.41,.53)*ghost*exp(-abs(offset.y+1.8));
    }
    c+=powerTint*exp(-length(world-localFighter)*.31);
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
    return meshNode(name, p, color, indices);
  }
  function kit(
    name: string,
    draw: (place: ReturnType<typeof batchKit>) => void,
  ) {
    const g = {
      positions: [] as number[],
      colors: [] as number[],
      indices: [] as number[],
    };
    draw(batchKit(g, name === "Ledge" ? 2 : 0));
    return meshNode(name, g.positions, g.colors, g.indices);
  }
  function meshNode(
    name: string,
    p: number[],
    color: number[],
    indices: number[],
  ) {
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
  // Stagger lower towers around the deck to give the skyline depth below the rail.
  body("Skyline", (box) => {
    for (let i = -19; i <= 19; i++) {
      const x = stage.center + i * 2.12;
      const z = -half + Math.min(half, Math.abs(i) * 1.92) - 1.6;
      const y = -13 + Math.sin(i * 5.43) * 4.6;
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
  const lights = [cyan, pink, 0xff5b23, gold, cyan, gold];
  function deck(i: number) {
    const l = i < 0 ? { w: half, depth: 0, y: 0 } : plan[i];
    const a = l.depth ? l.w : l.w * Math.SQRT1_2,
      b = l.depth || a;
    const light = lights[i] ?? 0x9a70ff;
    const h = i < 0 ? 2.1 : i === 4 ? 0.86 : l.y;
    const node = kit(i < 0 ? "Base" : "Ledge", (place) => {
      place("deck", 0, 0, 0, 0, [a / 3, h / 3, b / 3], light);
      const rail = (x: number, z: number, yaw: number, length: number) => {
        const n = Math.max(1, Math.round(length / 3));
        for (let j = 0; j < n; j++) {
          const t = ((j + 0.5) / n - 0.5) * length;
          place("rail", x + t * Math.cos(yaw), 0, z - t * Math.sin(yaw), yaw, [
            length / (n * 2.95),
            0.77,
            1,
          ]);
        }
      };
      if (i < 0) {
        for (const s of [-1, 1]) {
          rail(a - 0.2, s * b * 0.76, Math.PI / 2, b * 0.41);
          rail(s * a * 0.76, -b + 0.2, 0, a * 0.41);
          place("truss", a * 0.5 * s, -1, b, 0, [a * 0.163, 1, 1]);
          place("truss", -a, -1, b * 0.5 * s, -Math.PI / 2, [b * 0.163, 1, 1]);
        }
      } else if (i < 2) {
        for (const s of [-1, 1]) {
          place("vent", s * 0.97, 0, -b + 0.79);
          place("conduit", a * 0.84 * s, -h, b, 0, [1, h / 2.8, 1]);
          place("conduit", -a, -h, b * 0.84 * s, -Math.PI / 2, [1, h / 2.8, 1]);
        }
        for (let j = -1; j <= 1; j++) {
          place(
            j === 0 ? "arcadeRose" : "arcade",
            j * 1.42,
            -h,
            b + 0.29,
            0,
            1,
            light,
          );
          place(
            j === 0 ? "sign" : "louver",
            -a,
            -h,
            b * 0.48 * j,
            -Math.PI / 2,
            [0.82, 1.08, 0.8],
            light,
          );
        }
        rail(a - 0.14, 0, Math.PI / 2, b * 1.65);
        place("sign", a - 0.36, 0, -b + 0.45, -Math.PI / 4, 0.67, light);
      } else if (i < 4) {
        rail(0, -b + 0.13, 0, a * 1.66);
        for (const s of [-1, 1]) {
          place(
            "louver",
            s * a * 0.48,
            -h,
            b,
            0,
            [a * 0.51, 0.54, 0.63],
            light,
          );
          place(
            "conduit",
            -a,
            -h,
            s * b * 0.53,
            -Math.PI / 2,
            [0.9, 0.6, 1],
            light,
          );
        }
      } else if (i === 4) {
        for (const s of [-1, 1]) {
          place("truss", s * a * 0.5, -0.71, b, 0, [a / 6, 0.92, 1]);
          place("sign", s * (a - 0.58), -4, b, 0, 1, light);
          place("conduit", s * (a - 0.58), -6, b - 0.5, 0, [1.5, 1.97, 1]);
          rail(s * (a - 0.17), 0, Math.PI / 2, b * 1.98);
        }
      } else {
        place("ramen", 0, 0, -b + 0.43, 0, Math.min(1, a / 3.8));
        place("vending", a - 0.51, 0, -b + 1.95, -0.38, 0.78);
        place("vent", -a + 0.47, 0, -b + 1.84, 0, 0.7);
        for (const s of [-1, 1])
          rail(s * (a - 0.14), b * 0.51, Math.PI / 2, b * 0.84);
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
  material.setParameter("radius", half);
  material.setParameter("centerX", stage.center);
  const tint = new Float32Array(3);
  material.setParameter("powerTint", tint);
  const boxes = q.cargo.map((c) =>
    kit("Cargo", (put) =>
      put(c.kind, 0, -0.69, 0, 0, throwables[c.kind].scale),
    ),
  );
  return {
    angles: new Float32Array(q.fighters.length),
    lifts,
    boxes,
    step(level: number, flash: number) {
      material.setParameter("detail", level);
      tint[0] = flash * 0.46;
      tint[1] = flash * 0.63;
      tint[2] = flash;

      local[0] = q.player.x;
      local[1] = q.player.y + 1.8;
      local[2] = q.player.z;
      boxes.forEach((node, i) => {
        const c = q.cargo[i];
        node.enabled = !c.reset;
        node.setLocalPosition(c.x, c.y + 0.69, c.z);
        node.setLocalEulerAngles(0, 18, c.angle);
      });
    },
    destroy() {
      nodes.forEach((n) => n.destroy());
      material.destroy();
    },
  };
}
