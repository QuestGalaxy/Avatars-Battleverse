import * as pc from "playcanvas";
import { styles } from "../duel";
import { clip } from "../motion";
import type { Actor } from "./game";

type Point = [number, number, number];
// Each side of the helmet is a set of swept, faceted vanes. Stations specify
// distance from centre, height above the neck, depth and half-width.
type Station = [number, number, number, number];
const crests: Station[][][] = [
  [
    [
      [1.1, 1.18, 0.38, 0.25],
      [1.43, 1.55, 0.07, 0.19],
      [1.55, 1.69, -0.27, 0.11],
      [1.69, 2.4, -1.02, 0.01],
    ],
    [
      [1.24, 1.13, 0.11, 0.17],
      [1.54, 1.27, -0.58, 0.13],
      [1.6, 1.55, -1.32, 0.01],
    ],
  ],
  [
    [
      [0.94, 1.68, 0.12, 0.36],
      [1.39, 1.82, 0.22, 0.29],
      [1.66, 2.1, 0.3, 0.2],
      [1.74, 2.43, 0.5, 0.11],
      [1.62, 2.66, 0.72, 0.01],
    ],
  ],
  [
    [
      [1.06, 1.29, 0.06, 0.22],
      [1.44, 1.57, -0.37, 0.22],
      [1.73, 2.19, -1.29, 0.01],
    ],
    [
      [1.14, 1.19, 0.02, 0.19],
      [1.52, 1.35, -0.61, 0.17],
      [1.74, 1.68, -1.53, 0.01],
    ],
    [
      [1.1, 1.05, 0, 0.16],
      [1.51, 1.08, -0.7, 0.12],
      [1.62, 1.21, -1.48, 0.01],
    ],
  ],
  [
    [
      [1.04, 1.36, 0, 0.28],
      [1.38, 1.66, -0.16, 0.29],
      [1.44, 2.48, -0.52, 0.01],
    ],
    [
      [1.16, 1.27, -0.16, 0.19],
      [1.48, 1.41, -0.57, 0.21],
      [1.5, 1.87, -1.23, 0.01],
    ],
  ],
  [
    [
      [0.65, 1.81, 0.03, 0.31],
      [0.83, 2.22, -0.28, 0.22],
      [0.64, 2.68, -0.99, 0.01],
    ],
    [
      [1, 1.55, -0.1, 0.31],
      [1.28, 1.95, -0.6, 0.19],
      [1.35, 2.18, -1.47, 0.01],
    ],
  ],
];
export function helmet(
  model: pc.Entity,
  hero: number,
  device: pc.GraphicsDevice,
) {
  const pos: number[] = [],
    colors: number[] = [];
  const accent = new pc.Color().fromString(styles[hero].color);
  function face(a: Point, b: Point, c: Point, light: number) {
    for (const [x, y, z] of [a, b, c]) {
      pos.push(x, -z, y);
      colors.push(
        0.07 + light * accent.r,
        0.08 + light * accent.g,
        0.14 + light * accent.b,
        1,
      );
    }
  }
  for (const side of [-1, 1])
    for (const path of crests[hero]) {
      let prev: Point[] = [];
      for (const [x, y, z, w] of path) {
        const ring: Point[] = [];
        for (let i = 0; i < 8; i++) {
          const t = (i * Math.PI) / 4,
            u = w * Math.cos(t),
            v = w * Math.sin(t);
          ring.push([side * (x + u), y + v * 0.82 - u * 0.38, z + v * 0.84]);
        }
        if (prev.length)
          for (let i = 0; i < 8; i++) {
            const j = (i + 1) % 8,
              shade = [0.35, 1.25, 0.56, 0.12, 0.04, 0.27, 0.93, 0.09][i];
            face(prev[i], prev[j], ring[i], shade);
            face(ring[i], prev[j], ring[j], shade);
            // Inset luminous spline on each vane, following the tapered profile.
            if (i === 1 || i === 5) {
              const edge = (a: Point, b: Point, t: number): Point => [
                a[0] + (b[0] - a[0]) * t + side * 0.009,
                a[1] + (b[1] - a[1]) * t + 0.007,
                a[2] + (b[2] - a[2]) * t + 0.012,
              ];
              const a = edge(prev[i], prev[j], 0.18),
                b = edge(prev[i], prev[j], 0.45);
              const c = edge(ring[i], ring[j], 0.18),
                d = edge(ring[i], ring[j], 0.45);
              face(a, b, c, 1.8);
              face(c, b, d, 1.8);
            }
          }
        prev = ring;
      }
    }
  const mesh = new pc.Mesh(device);
  mesh.setPositions(pos);
  mesh.setColors(colors);
  mesh.update();
  const mat = new pc.ShaderMaterial({
    uniqueName: "RoyaleCrest",
    attributes: {
      vertex_position: pc.SEMANTIC_POSITION,
      vertex_color: pc.SEMANTIC_COLOR,
    },
    vertexGLSL: `attribute vec3 vertex_position;attribute vec4 vertex_color;
   uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec3 pigment;
   void main(){pigment=vertex_color.rgb;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.);}`,
    fragmentGLSL: `varying vec3 pigment;uniform float localRim;
   void main(){gl_FragColor=vec4(pigment*(.84+localRim),1.);}`,
  });
  mat.setParameter("localRim", 0);
  mat.cull = pc.CULLFACE_NONE;
  const crest = new pc.Entity("Crest");
  crest.addComponent("render", {
    meshInstances: [new pc.MeshInstance(mesh, mat, crest)],
    castShadows: false,
  });
  const head = model.findByName("Head")!;
  head.addChild(crest);
  return head;
}
export function equip(
  model: pc.Entity,
  hero: number,
  device: pc.GraphicsDevice,
) {
  const head = helmet(model, hero, device);
  const hands = ["HandL", "HandR"].map((k) => model.findByName(k)!);
  // Apply accents after the authored skeleton resets its local transforms.
  return (a: Actor, reduce: boolean) => {
    const scale = head.getLocalScale();
    head.setLocalScale(scale.x * 0.88, scale.y * 0.9, scale.z * 0.9);
    let drive = 0,
      brace = 0;
    if (a.punch >= 0) {
      const [start, active] = clip(a),
        contact = (start + active * 0.5) / 60;
      const phase = a.punch / contact;
      brace = Math.sin(Math.PI * Math.min(1, phase));
      drive = Math.max(
        0,
        1 -
          Math.abs(a.punch - contact) /
            (phase < 1
              ? contact * 0.56
              : Math.max(0.08, a.strikeLength - contact)),
      );
    } else if (a.storm >= 0) {
      brace = Math.sin(Math.PI * Math.min(1, a.storm / 0.65));
      drive = Math.max(0, 1 - Math.abs(a.storm - 0.65) / 0.33);
    }
    const force = reduce ? 0 : drive * drive * (3 - 2 * drive);
    const size = (hero === 1 ? 1.28 : 1.13) + force * 0.18;
    for (const hand of hands) hand.setLocalScale(size, size, size);
    if (reduce) return 0;
    head.rotateLocal(7 * brace - 5 * force, 0, 0);
    return (
      force * (a.storm >= 0 ? 0.83 : a.cadence === 2 ? 0.74 : 0.52) -
      brace * 0.14
    );
  };
}
