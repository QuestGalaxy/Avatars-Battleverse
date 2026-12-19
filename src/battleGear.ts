import * as pc from "playcanvas";
import { styles } from "./duel";
import { helmet } from "./royale/armor";
import { strikePose } from "./strikePose";
import type { Sim } from "./sim";

// One segmented shell per glove. Local -Y points out of the knuckles in the GLB.
function gauntlet(device: pc.GraphicsDevice, hero: number) {
  const color = new pc.Color().fromString(styles[hero].color);
  const p: number[] = [],
    c: number[] = [],
    idx: number[] = [];
  const sides = [6, 8, 5, 10, 7][hero];
  const radius = hero === 1 ? 0.49 : 0.423;
  const bands = [
    [0.17, 0.34, 0.06],
    [0.06, 1, 0.19],
    [-0.11, 1, 0.38],
    [-0.14, 1.02, 1.3],
    [-0.19, 1, 0.89],
    [-0.21, 0.96, 0.12],
    [-0.32, 0.81, 0.32],
    [-0.365, 0.64, 0.62],
    [-0.38, 0.54, 0.07],
    [-0.395, 0.37, 0.12],
    [-0.414, 0.32, 1.55],
    [-0.442, 0, 1.9],
  ];
  for (let j = 0; j < bands.length; j++) {
    const [y, r, k] = bands[j];
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) * Math.PI * 2) / sides;
      const light = k * (0.87 + 0.22 * Math.sin(a));
      p.push(radius * r * Math.cos(a), y, radius * r * Math.sin(a));
      c.push(
        0.045 + color.r * light,
        0.055 + color.g * light,
        0.11 + color.b * light,
        Math.max(0, k - 0.6),
      );
      const u = j * sides + i,
        v = j * sides + ((i + 1) % sides);
      if (j) idx.push(u - sides, v - sides, u, u, v - sides, v);
    }
  }
  const mesh = new pc.Mesh(device);
  mesh.setPositions(p);
  mesh.setColors(c);
  mesh.setIndices(idx);
  mesh.update();
  return mesh;
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export function battleGear(
  model: pc.Entity,
  id: number,
  device: pc.GraphicsDevice,
) {
  const head = helmet(model, id, device);
  const chest = model.findByName("Chest")!;
  const mesh = gauntlet(device, id);
  const mat = new pc.ShaderMaterial({
    uniqueName: "ArenaKnuckles",
    attributes: {
      vertex_position: pc.SEMANTIC_POSITION,
      vertex_color: pc.SEMANTIC_COLOR,
    },
    vertexGLSL: `attribute vec3 vertex_position;attribute vec4 vertex_color;
 uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;uniform mat4 matrix_view;
 varying vec4 ink; varying vec3 eye; varying vec3 shell;
 void main(){shell=vertex_position;ink=vertex_color;vec4 w=matrix_model*vec4(vertex_position,1.);eye=(matrix_view*w).xyz;gl_Position=matrix_viewProjection*w;}`,
    fragmentGLSL: `varying vec4 ink; varying vec3 eye; varying vec3 shell;uniform float drive;uniform float wear;
 void main(){vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
 float key=max(dot(n,vec3(-.38,.65,.66)),0.);
 vec3 lit=ink.rgb*(.58+.62*key+ink.a*.64)+vec3(.72,.88,1.)*(.74*pow(key,16.)+.19*pow(1.-abs(n.z),3.));
 if(wear>.01){
 vec2 p=shell.xy*6.+shell.z*1.9;
 float seam=abs(sin(p.x*2.+p.y+sin(p.y*4.)*.4));
 float split=1.-smoothstep(.02,.08+.12*wear,seam);
 lit=mix(lit,vec3(.045,.024,.08)+ink.rgb*1.7*wear,split*wear);
 lit+=vec3(.37,.28,.23)*wear*step(.965,sin(p.x*4.-p.y*3.));
 }
 gl_FragColor=vec4(lit+drive*(.26+ink.a*.48)*vec3(1.,.86,.67),1.);}`,
  });
  mat.cull = pc.CULLFACE_NONE;
  mat.setParameter("drive", 0);
  mat.setParameter("wear", 0);
  const hands = ["HandL", "HandR"].map((name) => {
    const joint = model.findByName(name)!;
    const shell = new pc.Entity("Knuckles");
    joint.addChild(shell);
    shell.addComponent("render", {
      meshInstances: [new pc.MeshInstance(mesh, mat, shell)],
      castShadows: false,
    });
    return joint;
  });
  return (g: Sim, inspect = false) => {
    const phase = inspect || reduced.matches ? undefined : strikePose(g);
    const damage = inspect
      ? 0
      : Math.min(
          1,
          Math.max(0, (((g as { percent?: number }).percent ?? 0) - 35) / 95),
        );
    mat.setParameter("wear", damage);
    mat.setParameter("drive", (phase?.snap ?? 0) + damage * 0.12);
    if (!phase) {
      if (
        !inspect &&
        !reduced.matches &&
        g.beat > 0 &&
        g.span > 0 &&
        (g.hurt || g.performance === "braceHit")
      ) {
        const t = 1 - g.beat / g.span;
        const block = g.performance === "braceHit";
        const shock =
          Math.sin(Math.PI * Math.min(1, t * 2.8)) * (block ? 0.48 : 1);
        const recover = Math.sin(Math.PI * t) ** 2;
        chest.rotateLocal(
          (g.performance === "rib" ? 9 : -4) * shock,
          g.dir * (9 * shock - 4 * recover),
          g.dir * (6 * shock - 3 * recover),
        );
        head.rotateLocal(
          6 * recover - 8 * shock,
          g.dir * (10 * shock - 6 * recover),
          g.dir * (g.performance === "chin" ? 14 : 6) * shock,
        );
      }
      return;
    }
    const { load, snap, recoil, pitch } = phase,
      s = g.dir;
    // Keep the striking joint on its authored path at impact. Wind up from
    // the ribs, let the head lag, then unwind through the opposite shoulder.
    chest.rotateLocal(
      6 * load - 3 * recoil,
      s * (5 * load - 3 * recoil),
      s * (11 * load - 6 * recoil),
    );
    head.rotateLocal(
      -5 * load + 4 * recoil,
      s * (4 * snap - 4 * load),
      s * (-7 * load + (4 + 4 * pitch) * snap - 3 * recoil),
    );
    for (const hand of hands) {
      const v = hand.getLocalScale(),
        k = 1 + 0.125 * snap - 0.045 * load;
      hand.setLocalScale(v.x * k, v.y * k, v.z * k);
    }
  };
}
