import { styles } from "./duel";
import { district } from "./worlds";
import { sockets } from "./scenery";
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
  const theme = district(stage.id);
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
    fragmentGLSL: `uniform float rainTime;uniform vec2 projection; uniform vec3 localFighter;uniform vec3 accent;uniform vec3 roofFoot;uniform vec3 kioskFoot; uniform float biome;uniform float damage;uniform float bridgeZ; uniform float radius;uniform float centerX;uniform float detail;uniform vec3 powerTint;
    uniform vec4 blastSource;
    uniform vec4 echoA;
    uniform vec4 echoB;
    uniform vec3 colorA;
    uniform vec3 colorB;
    uniform vec4 fracturePoint;
    uniform float weatherStrength;
    float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} varying vec4 ink; varying vec3 world; varying vec3 local;
  // A distorted reflection of the two focal fighters. Local coordinates
  // are evaluated on the actual receiver, so the image stops at its edges.
  vec3 mirrorFighter(vec3 col,vec4 feet,vec3 aura,float drift){
    vec3 d=world-feet.xyz;
    if(abs(d.x)>2.5 || d.z<-.6 || d.z>6. || abs(d.y)>.38 || feet.w<=0.)return col;
    vec2 uv=vec2(d.x+drift,d.z*(-projection.y)/projection.x)/feet.w;
    float head=1.-smoothstep(.72,1.42,length((uv-vec2(0.,2.54))*vec2(.87,1.)));
    float chest=1.-smoothstep(.41,.91,length(uv-vec2(0.,.95)));
    float edge=4.*head*(1.-head);
    float shadow=1.-smoothstep(.08,1.34,length(d.xz*vec2(.75,1.45)));
    return mix(col,vec3(.033,.025,.09),.44*max(chest,head)+.36*shadow)
      +aura*(.118*edge+.16*chest+.08*shadow);
  }
  void main(){
    vec3 c=ink.rgb;
    // Cut away foreground walls directly between the camera and the local fighter.
    vec3 delta=world-localFighter;
    if(ink.a>=2. && ink.a<4. && delta.z>.7 && delta.y>-.6 &&
      length(vec2(delta.x,dot(projection,delta.yz)))<2.18 &&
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
      float wave=sin(world.z*29.+sin(world.x*16.)+rainTime*2.2);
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
      if(biome<5.5){
        vec2 spot=vec2(abs(dx),world.z);
        vec2 kiosk=abs(spot-kioskFoot.xy);
        float rim=abs(kiosk.x+kiosk.y-kioskFoot.z);
        float border=abs(spot.x+abs(world.z)-radius);
        float banks=abs(abs(dx)-roofFoot.x);
        float spill=exp(-banks*1.35)+exp(-abs(banks-1.6)*3.);
        float trace=.66+.24*wave+.36*grit;
        vec3 stripe=lamp*(.12+.94*spill)+amber*.48*exp(-abs(dx)*.84);
        c+=stripe*puddle*trace*.69;
        c+=lamp*exp(-border*1.75)*.84;
        if(world.y<.05)c+=amber*exp(-rim*2.5)*.36;
        if(world.y>1.)c+=lamp*.27*(.21+id);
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
    if(biome>5.5 && ink.a<4.){
      vec2 uv=local.xz;
      float grain=hash(floor(uv*13.));
      if(abs(local.y)<.001 && mod(ink.a,2.)<.5){
        vec2 tile=abs(fract(uv*.62)-.5);
        float lines=smoothstep(.436,.49,max(tile.x,tile.y));
        float n=hash(floor(uv*.62));
        float ring=length(world.xz-vec2(centerX,0.));
        if(biome<6.5){
          float row=floor(uv.y*1.35);
          vec2 plank=abs(fract(vec2(uv.x*.18+hash(vec2(row)),uv.y*1.35))-.5);
          float fibre=sin(uv.y*64.+3.*sin(uv.y*8.+uv.x*.92)+grain*.82);
          c=vec3(.52,.255,.119)*(.86+.27*hash(vec2(row))+.08*fibre+.14*grain);
          c*=1.-.54*max(smoothstep(.473,.495,plank.x),smoothstep(.42,.495,plank.y));
          c+=vec3(.95,.69,.24)*.48*step(abs(ring-4.8),.064);
        }else if(biome<7.5){
          c=vec3(.49,.37,.48)*(.91+n*.23)+vec3(.12,.06,.015)*grain;
          c*=1.-.27*lines;
          float stamp=abs(ring-4.42-.49*cos(atan(world.z,world.x-centerX)*8.));
          c+=vec3(.54,.35,.15)*step(min(stamp,abs(ring-5.3)),.08);
        }else if(biome<8.5){
          c=vec3(.21,.125,.136)*(.84+.4*n)+vec3(.056,.042,.04)*grain;
          c+=vec3(.78,.16,.01)*lines*(.19+.32*n);
          c+=vec3(1.,.29,.04)*exp(-abs(abs(world.x-centerX)-6.)*.63)*.47;
          if(abs(ring-5.7)<.36)c+=vec3(.71,.42,.04)*step(.48,fract(atan(uv.x,uv.y)*7.));
        }else if(biome<9.5){
          float vein=abs(sin(uv.x*1.74+uv.y+.36*sin(uv.y*3.21)+grain*.15));
          c=vec3(.11,.4,.63)+vec3(.12,.24,.29)*(.52+.5*cos(uv.y*.56+sin(uv.x*.63)))+grain*.042;
          c+=vec3(.32,.47,.62)*exp(-vein*14.)*n;
          c+=vec3(.22,.26,.3)*pow(max(0.,cos(uv.x*1.22+uv.y*.17)),16.);
        }else{
          float moss=smoothstep(.39,.82,n*.71+grain*.21+lines*.27);
          c=mix(vec3(.38,.35,.22),vec3(.18,.38,.15),moss)*(.82+.24*grain);
          c*=1.-.38*lines;
          c+=vec3(.42,.56,.09)*step(abs(abs(world.x-centerX)+abs(world.z)-6.),.1);
        }
        if(world.y<.02){
          vec2 d=vec2(abs(world.x-centerX),world.z);
          float shadow=min(dot(abs(d-roofFoot.xy),vec2(1.))-roofFoot.z,dot(abs(d-kioskFoot.xy),vec2(1.))-kioskFoot.z);
          c*=.48+.52*smoothstep(-.2,1.43,shadow);
        }
      }else if(mod(ink.a,2.)<.5){
        c=mix(c,accent*.54+vec3(.018),.28);
      }
    }
    if(world.y>5.94 && world.y<6.03 && abs(world.z-bridgeZ)<=2.15 && abs(local.y)<.001){
      float seam=abs(fract(world.x*.39)-.5);
      c=mix(c,vec3(.03,.43,.61),.38)+vec3(.18,.53,.73)*smoothstep(.449,.5,seam);
      if(damage>.5){
        vec2 p=world.xz-vec2(centerX,bridgeZ);
        float crack=abs(sin(atan(p.y,p.x)*5.+sin(length(p)*6.)*.26));
        c+=vec3(1.,.63,.25)*step(crack,.048*damage);
      }
    }
    // Recessed light channels and running glints along the platform edges.
    if(ink.a<4. && world.y>=0. && abs(local.y)<.001){
      vec2 pos=vec2(abs(world.x-centerX),world.z);
      float rail=abs(radius-pos.x-abs(pos.y));
      vec3 led=accent;
      if(abs(world.y-3.6)<.01){
        rail=abs(dot(abs(pos-roofFoot.xy),vec2(1.))-roofFoot.z);
        if(biome<5.5)led=world.x<centerX?vec3(.04,.83,1.):vec3(1.,.02,.51);
      }else if(abs(world.y-1.8)<.01){
        rail=abs(dot(abs(pos-kioskFoot.xy),vec2(1.))-kioskFoot.z);
        if(biome<5.5)led=world.x<centerX?vec3(1.,.16,.03):vec3(1.,.56,.03);
      }
      float lane=abs(rail-.36);
      float sweep=pow(.5+.5*cos(world.x*.83+world.z*.53-rainTime*1.65),8.);
      c+=led*(.38+sweep*.56)*exp(-rail*1.67);
      c+=(led+.3)*(1.-smoothstep(.03,.12,lane))*(.64+sweep*.58);
    }
    if(detail>.5 && abs(local.y)<.001 && world.y>=-.01){
      float streak=sin(world.z*44.+rainTime*2.3)*.076+(hash(floor(world.xz*19.))-.5)*.15;
      c=mirrorFighter(c,echoA,colorA,streak);
      c=mirrorFighter(c,echoB,colorB,streak);
      if(biome<5.5){
        float smear=abs(world.x-centerX+streak);
        float shine=exp(-abs(smear-radius*.425)*1.38)+.47*exp(-smear);
        c+=mix(vec3(.0,.47,1.),vec3(1.,.03,.31),step(centerX,world.x))*shine*(.21+.15*weatherStrength+streak);
      }
    }
    if(blastSource.w>0.){
      vec3 separation=world-blastSource.xyz;
      c+=vec3(1.,.245,.032)*blastSource.w/(1.+dot(separation,separation)*.22);
    }
    if(fracturePoint.w>0. && ink.a<4.){
      vec3 p=world-fracturePoint.xyz;
      float r=length(p);
      if(r<2.24){
        float a=atan(p.y+p.z*.45,p.x+p.z*.61);
        float split=abs(sin(5.*a+.48*sin(r*11.+a*2.)+.17*sin(r*24.)));
        float scar=(1.-smoothstep(.02,.19,split))*(1.-smoothstep(.24,2.24,r))*fracturePoint.w;
        c=mix(c,vec3(.028,.012,.069),scar);
        c+=vec3(1.,.41,.052)*scar*smoothstep(.68,1.,fracturePoint.w);
      }
    }
    if(detail>.5 && world.z<localFighter.z-2.){
      float veil=clamp((localFighter.z-world.z-2.)*.018,0.,.37);
      float layer=.52+.21*sin(world.x*.53+rainTime*.46+world.z*.3)+.18*cos(world.y*.96+rainTime*.25);
      c=mix(c,accent*.48+vec3(.093,.046,.187),veil*layer*(.5+weatherStrength));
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
  if (stage.id === 5)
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
  const lights = [
    theme.accent,
    theme.alt,
    theme.alt,
    theme.accent,
    theme.accent,
    gold,
  ];
  material.setParameter("biome", stage.id);
  material.setParameter("bridgeZ", plan[4].z);
  material.setParameter(
    "accent",
    new Float32Array(
      [theme.accent >> 16, (theme.accent >> 8) & 255, theme.accent & 255].map(
        (v) => v / 255,
      ),
    ),
  );
  for (const [i, key] of ["roofFoot", "kioskFoot"].entries()) {
    const l = plan[i * 2];
    material.setParameter(
      key,
      new Float32Array([Math.abs(l.x - stage.center), l.z, l.w]),
    );
  }
  function deck(i: number) {
    const l = i < 0 ? { w: half, depth: 0, y: 0 } : plan[i];
    const a = l.depth ? l.w : l.w * Math.SQRT1_2,
      b = l.depth || a;
    const light = lights[i] ?? theme.accent;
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
      if (stage.id !== 5 && i >= 0 && i !== 4) {
        const k = stage.id - 6;
        if (i === 5) {
          const landmark = (
            ["galleon", "pagoda", "furnace", "shards", "idol"] as const
          )[k];
          place(landmark, 0, 0, -b * 0.34, 0, Math.min(0.91, a / 3.9));
          if (k === 3)
            for (const s of [-1, 1])
              place("fir", s * a * 0.71, 0, -b * 0.36, 0, 0.75);
        } else {
          const prop = (["cannon", "gate", "furnace", "fir", "palm"] as const)[
            k
          ];
          place(prop, 0, 0, -b * 0.67, -0.62, i < 2 ? 0.86 : 0.55);
          if (i < 2)
            place(
              (["barrel", "gate", "conduit", "shards", "vines"] as const)[k],
              -a * 0.72,
              k === 4 ? -0.14 : 0,
              k === 4 ? b : -b * 0.64,
              0.32,
              k === 4 ? 1 : 0.55,
            );
          rail(a - 0.12, 0, Math.PI / 2, b * 1.67);
          if (k === 4) place("vines", a * 0.42, -0.12, b + 0.14);
          if (k === 2) place("louver", 0, -h, b, 0, [1.4, h / 3, 1], theme.alt);
        }
        return;
      }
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
  const extensions = plan.filter((l) => l.extension);
  const extra: pc.Entity[] = [];
  for (const { x, y, z, w, depth } of extensions) {
    const node = kit("Ledge", (put) => {
      put(
        "deck",
        0,
        0,
        0,
        0,
        [w / 3, stage.id === 7 ? 0.24 : 0.36, depth / 3],
        theme.alt,
      );
      if (stage.id === 6)
        put(
          "rail",
          Math.sign(x - stage.center) * (w - 0.1),
          0,
          0,
          Math.PI / 2,
          [depth * 0.62, 0.72, 0.78],
        );
      if (stage.id === 10) put("vines", 0, 0, depth, 0, 0.68);
      if (stage.id === 9) put("shards", 0, 0, -depth * 0.82, 0, 0.36);
    });
    extra.push(node);
    node.setLocalPosition(x, y, z);
  }
  body("Ledge", (box) => {
    for (const { x, y, z, w, depth, extension } of plan.slice(8)) {
      if (extension) continue;
      box(x, y - 0.2, z, 2 * w, 0.4, depth * 2, dark);
      box(x, y - 0.045, z + depth, 2 * w, 0.07, 0.045, steel);
      // Recessed step lights and copper handrails are batched with each tread.
      box(
        x,
        y - 0.112,
        z + depth + 0.012,
        w * 1.46,
        0.045,
        0.034,
        theme.accent,
        true,
      );
      for (const side of [-1, 1]) {
        const edge = x + side * (w - 0.064);
        box(edge, y + 0.34, z, 0.065, 0.68, 0.065, steel);
        box(edge, y + 0.68, z, 0.113, 0.115, depth * 2.04, gold, true);
        box(edge, y + 0.49, z, 0.075, 0.054, depth * 2.04, theme.alt, true);
      }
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
  const props = sockets(stage);
  const container = kit("Ledge", (put) => {
    put("container", 0, 0, 0);
    put("louver", -0.91, -1.92, 1.17, 0, [0.61, 0.57, 0.48], theme.accent);
    put("louver", 0.91, -1.92, 1.17, 0, [0.61, 0.57, 0.48], theme.alt);
  });
  container.setLocalPosition(plan[6].x, plan[6].y, plan[6].z);
  const elevator = kit("Ledge", (put) => {
    const l = plan[7];
    put("taxi", 0, -1.15, 0, 0, [1.43, 0.96, 1.72], theme.alt);
    put("deck", 0, 0, 0, 0, [l.w / 3, 0.082, l.depth / 3], theme.accent);
  });
  const objects = interactiveKit(q, kit, theme);
  const fan = kit("Base", (put) => put("fan", 0, 0, 0));
  fan.setLocalPosition(props.fan.x, 0, props.fan.z);
  const traffic =
    stage.id === 5
      ? ["taxi", "droneKit", "taxi"].map((name, i) =>
          kit("City", (put) =>
            put(
              name as "taxi" | "droneKit",
              0,
              0,
              0,
              i % 2 ? 0.32 : -0.27,
              0.78,
            ),
          ),
        )
      : [];
  if (stage.id !== 5)
    kit("Vista", (put) => {
      for (const side of [-1, 1]) {
        const x = stage.center + side * half * 1.22;
        if (stage.id === 6) put("galleon", x, -7, -10, side * -0.48, 1.4);
        if (stage.id === 7) {
          put("deck", x, -3, -10, 0.78, [1.48, 0.75, 1.48], theme.accent);
          put("pagoda", x, -3, -10, side * -0.46, 1.14);
        }
        if (stage.id === 8)
          for (let k = 0; k < 3; k++) {
            put(
              "deck",
              x + side * k * 5,
              -6 + k,
              -10 + k * 3,
              0,
              [0.94, 2, 0.92],
              theme.accent,
            );
            put(
              "furnace",
              x + side * k * 5,
              -6 + k,
              -10 + k * 3,
              side * 0.35,
              1.4,
            );
          }
        if (stage.id >= 9) {
          put(
            "deck",
            x + side * 4,
            -6,
            -6,
            0.35 * side,
            [1.68, 2.4, 3.25],
            theme.accent,
          );
          if (stage.id === 10)
            for (let i = 0; i < 4; i++)
              put("vines", x + side * i * 2.3, -6, -0.25, 0, 1.45);
        }
        if (stage.id === 9)
          for (let k = 0; k < 6; k++)
            put(
              k % 2 ? "shards" : "fir",
              x + side * k * 1.82,
              -6,
              -12 + k * 3,
              side * 0.54,
              1.9,
            );
        if (stage.id === 10)
          for (let k = 0; k < 5; k++)
            put("palm", x + side * k * 2, -6, -12 + k * 3, side * 0.48, 2.3);
      }
    });
  const blast = new Float32Array(4),
    mark = new Float32Array(4);
  const echoes = [new Float32Array(4), new Float32Array(4)];
  const palettes = styles.map((s) => new pc.Color().fromString(s.color));
  const glows = [new Float32Array(3), new Float32Array(3)];
  material.setParameter("echoA", echoes[0]);
  material.setParameter("echoB", echoes[1]);
  material.setParameter("colorA", glows[0]);
  material.setParameter("colorB", glows[1]);
  material.setParameter("fracturePoint", mark);
  const source = device.scope.resolve("blastSource");
  let markedAt = -10;
  const cameraProjection = new Float32Array(2);
  const local = new Float32Array(3);
  material.setParameter("localFighter", local);
  material.setParameter("radius", half);
  material.setParameter("centerX", stage.center);
  const tint = new Float32Array(3);
  material.setParameter("powerTint", tint);
  return {
    angles: new Float32Array(q.fighters.length),
    lifts,
    boxes: objects.boxes,
    moving: [...objects.moving, elevator, fan, ...extra, ...traffic],
    step(
      level: number,
      flash: number,
      reduced = false,
      pitch = Math.asin(1 / Math.sqrt(3)),
    ) {
      cameraProjection[0] = Math.cos(pitch);
      cameraProjection[1] = -Math.sin(pitch);
      material.setParameter("projection", cameraProjection);
      const scene = q.scenery;
      blast[0] = scene.blastX;
      blast[1] = scene.blastY + 0.94;
      blast[2] = scene.blastZ;
      blast[3] = reduced ? 0 : 1.32 * (scene.burst / 0.54) ** 2;
      source.setValue(blast);
      for (let i = 0; i < 2; i++) {
        const f = i ? q.player.rival : q.player,
          pos = echoes[i],
          color = palettes[f.hero],
          rgb = glows[i];
        pos[0] = f.x;
        pos[1] = f.y;
        pos[2] = f.z;
        pos[3] = f.lives && f.ground ? f.size : 0;
        rgb[0] = color.r;
        rgb[1] = color.g;
        rgb[2] = color.b;
      }
      const wall = q.fighters.find(
        (f) => f.performance === "wallHit" && f.beat > 0.26,
      );
      if (wall && q.elapsed - markedAt > 0.26) {
        markedAt = q.elapsed;
        mark[0] = wall.x;
        mark[1] = wall.y + 0.77;
        mark[2] = wall.z;
      }
      mark[3] = reduced ? 0 : Math.max(0, 1 - (q.elapsed - markedAt) / 2.25);
      material.setParameter(
        "weatherStrength",
        reduced ? 0 : 0.55 + 0.42 * Math.sin(q.elapsed * 0.29 + stage.id),
      );
      const t = reduced ? 0 : q.elapsed;
      material.setParameter("rainTime", t);
      traffic.forEach((n, i) => {
        n.enabled = level > 0;
        const x = (((t * (4 + i) + i * 27) % 84) - 42) * (i % 2 ? 1 : -1);
        n.setLocalPosition(
          x,
          -5 - i * 1.7 + Math.sin(t + i),
          -half * 0.74 - i * 1.5,
        );
      });
      extra.forEach((node, i) => (node.enabled = !extensions[i].hidden));
      objects.step();
      elevator.setLocalPosition(plan[7].x, plan[7].y, plan[7].z);
      fan.setLocalEulerAngles(0, t * 240, 0);
      material.setParameter("damage", q.scenery.cracks);
      material.setParameter("detail", level);
      tint[0] = flash * 0.46;
      tint[1] = flash * 0.63;
      tint[2] = flash;

      local[0] = q.player.x;
      local[1] = q.player.y + 1.8;
      local[2] = q.player.z;
    },
    destroy() {
      blast.fill(0);
      source.setValue(blast);
      nodes.forEach((n) => n.destroy());
      material.destroy();
    },
  };
}

// The simulation owns every socket and cooldown in both camera projections.
function interactiveKit(
  q: Brawl,
  kit: (
    name: string,
    draw: (place: ReturnType<typeof batchKit>) => void,
  ) => pc.Entity,
  theme: { accent: number; alt: number },
) {
  const props = sockets(q.stage!);
  const billboard = kit("Ledge", (put) =>
    put("sign", props.sign.x, 0, props.sign.z, 0.28, 0.89, theme.alt),
  );
  const valve = kit("Ledge", (put) => {
    put(
      "conduit",
      props.pipe.x,
      0,
      props.pipe.z,
      -0.46,
      [1.35, 0.62, 1.21],
      theme.accent,
    );
    put("vent", props.pipe.x, 0, props.pipe.z, 0, 0.67, theme.alt);
  });
  const machine = kit("Ledge", (put) =>
    put("vending", props.vending.x, 0, props.vending.z, -0.38, 0.81),
  );
  const switchbox = kit("Ledge", (put) =>
    put("relay", props.relay.x, 0, props.relay.z, 0.42),
  );
  const boxes = q.cargo.map((c) =>
    kit("Cargo", (put) =>
      put(c.kind, 0, -0.69, 0, 0, throwables[c.kind].scale),
    ),
  );

  return {
    boxes,
    moving: [machine, switchbox, billboard, valve],
    step() {
      billboard.enabled = !q.scenery.sign;
      valve.enabled = !q.scenery.pipe;
      machine.enabled = q.scenery.vending < 9.74;
      switchbox.enabled = q.scenery.relay < 0.01;
      boxes.forEach((node, i) => {
        const c = q.cargo[i];
        node.enabled = !c.reset;
        node.setLocalPosition(c.x, c.y + 0.69, c.z);
        node.setLocalEulerAngles(0, 18, c.angle);
      });
    },
  };
}
export function classicKit(q: Brawl, app: pc.Application) {
  const device = app.graphicsDevice;
  const mat = new pc.ShaderMaterial({
    uniqueName: "ClassicKit",
    attributes: {
      vertex_position: pc.SEMANTIC_POSITION,
      vertex_color: pc.SEMANTIC_COLOR,
    },
    vertexGLSL: `attribute vec3 vertex_position;attribute vec4 vertex_color;
 uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;
 varying vec4 pigment;varying vec3 world;
 void main(){pigment=vertex_color;world=(matrix_model*vec4(vertex_position,1.)).xyz;
 gl_Position=matrix_viewProjection*vec4(world,1.);}`,
    fragmentGLSL: `varying vec4 pigment;varying vec3 world;uniform vec4 blastSource;
 void main(){vec3 d=world-blastSource.xyz;
 vec3 lit=pigment.rgb*(1.04+.38*pigment.a)+vec3(.042,.048,.095);
 gl_FragColor=vec4(lit+vec3(1.,.31,.06)*blastSource.w/(1.+dot(d,d)*.2),1.);}`,
  });
  mat.cull = pc.CULLFACE_NONE;
  const props = interactiveKit(
    q,
    (name, draw) => {
      const g = {
        positions: [] as number[],
        colors: [] as number[],
        indices: [] as number[],
      };
      draw(batchKit(g, 0));
      const mesh = new pc.Mesh(device);
      mesh.setPositions(g.positions);
      mesh.setColors(g.colors);
      mesh.setIndices(g.indices);
      mesh.update();
      const node = new pc.Entity(name);
      node.addComponent("render", {
        meshInstances: [new pc.MeshInstance(mesh, mat, node)],
        castShadows: false,
      });
      app.root.addChild(node);
      if (name === "Ledge") node.setLocalPosition(0, 0, -1.36);
      return node;
    },
    { accent: 0x45faff, alt: 0xff5b98 },
  );
  const blast = new Float32Array(4),
    source = device.scope.resolve("blastSource");
  return {
    ...props,
    step(reduced: boolean) {
      props.step();
      const s = q.scenery;
      blast[0] = s.blastX;
      blast[1] = s.blastY + 0.94;
      blast[2] = s.blastZ;
      blast[3] = reduced ? 0 : 1.32 * (s.burst / 0.54) ** 2;
      source.setValue(blast);
    },
    destroy() {
      blast.fill(0);
      source.setValue(blast);
      for (const node of [...props.boxes, ...props.moving]) node.destroy();
      mat.destroy();
    },
  };
}
