import * as pc from "playcanvas";
import { Fractures, surface } from "./fracture";
import type { Brawl } from "./brawl";

// Eight corners per tapered shard + four for a contact shadow, one draw call.
// Topology is fixed, so only positions and colours change between frames.
export function fragmentMesh(app: pc.Application, q: Brawl) {
  const sim = new Fractures(),
    capacity = 104,
    stride = 12;
  const mesh = new pc.Mesh(app.graphicsDevice);
  const pos = new Float32Array(capacity * stride * 3),
    color = new Float32Array(capacity * stride * 4);
  const indices: number[] = [];
  for (let i = 0; i < capacity; i++) {
    const base = i * stride;
    for (const [a, b, c, d] of [
      [0, 1, 3, 2],
      [4, 6, 7, 5],
      [0, 4, 5, 1],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 5, 7, 3],
      [8, 9, 11, 10],
    ])
      indices.push(base + a, base + b, base + c, base + a, base + c, base + d);
  }
  mesh.clear(true, false, capacity * stride, indices.length);
  mesh.setPositions(pos);
  mesh.setColors(color);
  mesh.setIndices(indices);
  mesh.update();
  const mat = new pc.ShaderMaterial({
    uniqueName: "ArenaFragments",
    attributes: {
      vertex_position: pc.SEMANTIC_POSITION,
      vertex_color: pc.SEMANTIC_COLOR,
    },
    vertexGLSL: `attribute vec3 vertex_position; attribute vec4 vertex_color;
 uniform mat4 matrix_viewProjection; varying vec3 world; varying vec4 paint;
 void main(){world=vertex_position;paint=vertex_color;gl_Position=matrix_viewProjection*vec4(world,1.);}`,
    fragmentGLSL: `varying vec3 world; varying vec4 paint;
 void main(){
 if(paint.a<0.){gl_FragColor=vec4(.035,.024,.085, .46);return;}
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 float shine=max(dot(n,vec3(-.37,.84,.39)),0.);
 vec3 lit=paint.rgb*(.54+.59*shine+paint.a*.45);
 lit+=vec3(.62,.84,1.)*(.46*pow(shine,10.)+.2*max(n.x,0.));
 gl_FragColor=vec4(lit,1.);}`,
  });
  mat.cull = pc.CULLFACE_NONE;
  mat.blendType = pc.BLEND_NORMAL;
  const node = new pc.Entity("Debris");
  const instance = new pc.MeshInstance(mesh, mat, node);
  instance.cull = false;
  node.addComponent("render", {
    meshInstances: [instance],
    castShadows: false,
  });
  app.root.addChild(node);
  node.enabled = false;
  return {
    node,
    step(level: number, reduce: boolean) {
      sim.step(q, level, reduce);
      const list = sim.pieces;
      node.enabled = !!list.length;
      if (!node.enabled) return;
      let vertex = 0;
      for (const p of list) {
        const ca = Math.cos(p.roll),
          sa = Math.sin(p.roll),
          cb = Math.cos(p.yaw),
          sb = Math.sin(p.yaw);
        const fade = Math.min(1, (p.life - p.age) * 3.2);
        const floor = surface(q.stage!, p.x, p.y + 0.02, p.z);
        const shadow = Number.isFinite(floor)
          ? fade / (1 + (p.y - floor) * 0.45)
          : 0;
        for (let i = 0; i < stride; i++, vertex++) {
          const a = vertex * 3,
            b = vertex * 4;
          const x = i & 1 ? 1 : -1,
            z = i & 2 ? 1 : -1;
          if (i >= 8) {
            pos[a] = p.x + x * p.w * shadow;
            pos[a + 1] = shadow ? floor + 0.024 : p.y;
            pos[a + 2] = p.z + z * p.d * shadow;
            color[b + 3] = -1;
            continue;
          }
          const u = x * p.w * fade * (z > 0 ? 0.53 : 1),
            v = (i & 4 ? 1 : -1) * p.h * fade,
            w = z * p.d * fade;
          const rx = ca * u - sa * v;
          pos[a] = p.x + cb * rx - sb * w;
          pos[a + 1] = p.y + sa * u + ca * v;
          pos[a + 2] = p.z + sb * rx + cb * w;
          color[b] = (p.shade >> 16) / 255;
          color[b + 1] = ((p.shade >> 8) & 255) / 255;
          color[b + 2] = (p.shade & 255) / 255;
          color[b + 3] = Math.max(0, 1 - p.age * 2.7);
        }
      }
      mesh.setPositions(pos, 3, vertex);
      mesh.setColors(color, 4, vertex);
      mesh.update(pc.PRIMITIVE_TRIANGLES, false);
      mesh.primitive[0].count = list.length * 42;
    },
    destroy() {
      node.destroy();
      mat.destroy();
    },
  };
}
