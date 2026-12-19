import { realmFragment } from "./realms";
import { courtVertex, courtFragment } from "./sunCourt";
import * as pc from "playcanvas";
const vertexGLSL = `
attribute vec3 vertex_position;
attribute vec3 vertex_normal;
uniform mat4 matrix_model;
uniform float stageDepth;uniform float breeze;uniform float sway;
uniform mat4 matrix_viewProjection;
#ifdef SKIN
#include "skinVS"
#endif
varying float depthZ;
varying vec3 arenaPos;
varying vec3 N;
varying vec3 P;
void main(){
mat4 m=matrix_model;
#ifdef SKIN
m=m*getSkinMatrix(vertex_boneIndices,vertex_boneWeights);
#endif
N=mat3(m)*vertex_normal;
P=vertex_position;
vec4 world=m*vec4(P,1.);
 if(sway>0.) world.x+=sway*(.068*sin(world.x*1.37+breeze*2.8+world.y)+.028*sin(breeze*4.+world.y*3.));
 arenaPos=world.xyz;depthZ=world.z;
 gl_Position=matrix_viewProjection*world;
 // Push elevated scenery behind the fighters in depth only.
 if(stageDepth>.5 && world.z > -3. && world.y>1.) gl_Position.z+=.009*gl_Position.w;
}`;
const fragmentGLSL = `
varying float depthZ;
varying vec3 arenaPos;
varying vec3 N;
varying vec3 P;
uniform mat4 matrix_view;
uniform vec3 tint;
uniform vec4 surface;uniform float localRim;uniform float districtLight;
uniform float island;uniform float flow;uniform float breeze;
uniform float power;uniform float ultra;
uniform vec3 skyLight;
uniform vec3 stageFlash;uniform vec4 blastSource;
float hash(vec3 v){
 v=fract(v*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
}
void main(){
 vec3 n=normalize(N);
 if(!gl_FrontFacing)n=-n;
 #ifdef ROOFTOP
 n=mat3(matrix_view)*n;
 #else
 if(districtLight>.5)n=mat3(matrix_view)*n;
 #endif
 float grain=(hash(floor(P*158.))-.5)*(1.-districtLight*.72);
 #ifdef SKIN
 grain*=.65-.38*smoothstep(.005,.025,length(fwidth(P)));
 #endif
 float metal=surface.x, silk=surface.y, lens=surface.z, glow=surface.w;
 vec3 key=normalize(vec3(.72,.89,.58));
 float l=dot(n,key);
 float rim=pow(1.-max(0.,n.z),3.);
 float ao=smoothstep(-.9,.75,n.y);
 vec3 c=tint*(vec3(.51,.46,.56)+.17*ao+vec3(.48,.4,.32)*max(l,0.));
 c+=vec3(.27,.41,.82)*pow(max(0.,dot(n,normalize(vec3(-1.,.6,.05)))),4.)*.46;
 c+=tint*grain*silk;
 #ifdef SKIN
 float occlusion=1.-.34*smoothstep(.92,1.46,P.y)*(1.-smoothstep(1.47,1.68,P.y));
 c*=occlusion;
 if(silk>.1){
 float weave=sin((P.y+P.x)*326.)*sin((P.y-P.x)*313.);
 float detail=1.-smoothstep(.003,.017,length(fwidth(P)));
 float thread=sin(172.*P.x+14.*sin(P.y*21.)+P.z*72.);
 c+=detail*(.029*weave+.019*thread)+grain*.042;
 c+=skyLight*rim*(.12+.09*thread)*silk;
 c+=vec3(.15,.19,.31)*pow(1.-abs(n.z),2.)*ao;
 }
 if(metal>.5){
 c+=vec3(.11,.18,.3)*smoothstep(.0,.5,n.y);
 }
 if(silk>.24)c+=vec3(.2,.38,.63)*pow(max(0.,n.y),4.)*.56;
 #endif
 vec3 R=reflect(vec3(0.,0.,-1.),n);
 float sun=pow(max(dot(R,key),0.),24.);
 c+=vec3(1.,.88,.7)*sun*(.065+metal*.74+lens*.5);
 vec3 edge=mix(vec3(.25,.64,1.),vec3(1.,.59,.38),smoothstep(-.45,.55,n.x));
 c+=edge*(rim*.92+.24*pow(max(n.y,0.),5.))*(.4+ao*.7+silk*.45);
 if(metal>0.){
 float band=smoothstep(.08,.13,R.y)-smoothstep(.17,.36,R.y);
 c*=.68+.27*sin(R.y*9.+R.x*3.);
 c+=metal*(.22*band+pow(abs(R.x),10.)*.39+.32*pow(max(R.y,0.),5.));
 }
 if(lens>0.){
 vec2 streak=R.xy-vec2(-.28,.51);
 c+=vec3(.34,.56,.99)*exp(-13.*length(streak*vec2(.88,1.6)));
 c+=vec3(.2,.34,.45)*pow(1.-abs(n.z),4.);
 c+=lens*(vec3(.16,.37,.57)*smoothstep(.45,.79,R.y)*(.65+.35*sin(R.x*9.))+.18*pow(abs(R.x),9.));
 }
 #ifdef SKIN
 if(P.y>1.5&&P.y<2.45&&P.z>.6&&tint.r>.95&&tint.b<.29)c+=vec3(.38,.23,0.);
 if(lens>.1&&tint.r>.6)c*=.69+.31*smoothstep(.0,.81,n.z);
 if(P.y<1.56&&P.z>.1){
 c*=1.-.4*smoothstep(1.08,1.54,P.y);
 c+=vec3(1.,.015,.055)*power*exp(-6.*distance(P,vec3(0.,1.,.63)));
 }
 #endif
 if(island>0.5){
 float grass=step(tint.r,tint.g)*step(tint.b,.4);
 float h=P.y>1.?P.y-3.52:P.y;
 float shade=.78+.21*smoothstep(-2.75,0.,h);
 float grain2=hash(floor(P*39.))-.5;
 vec3 stone=tint*(.62+.2*ao+.19*max(0.,l))+.069*grain+.041*grain2;
 stone*=.955+.045*cos(P.x*7.+sin(P.y*14.))*.9;
 stone=mix(stone,stone*vec3(.92,.86,1.02),1.-smoothstep(-.55,-.05,h));
 stone+=vec3(.19,.13,.17)*pow(max(0.,n.y),4.);
 vec3 lawn=tint*(.54+smoothstep(-.11,.16,h)*.57)+vec3(.16,.11,.02)*max(l,0.)+.12*grain;
 c=mix(mix(stone*shade,lawn,grass),c*.56+tint*(.65+.25*cos(37.*P.y)+.075*sin(14.*P.x)),metal);
 if(tint.b>tint.r*1.4)c=c*.66+tint*.57;
}
if(island<-.5){
 float topPanel=smoothstep(.66,.96,n.y);
 vec3 enamel=tint*(.72+.24*ao)+vec3(.037,.042,.072)+grain*.031;
 float inlay=sin(P.x*4.75+sin(P.z*2.7)*.14);
 enamel*=.93+.037*inlay+.03*cos(P.z*8.);
 c=mix(c,enamel,topPanel*.92);
 c*=.83+.17*smoothstep(-1.8,-.22,P.y);
 c+=vec3(.08,.04,.015)*pow(abs(n.x),6.);
}
c=mix(c,tint*1.14,glow);
 #ifdef SKIN
 if(P.z>1.15&&P.y>1.88){
 vec2 sparkle=vec2(abs(P.x)-.57,P.y-2.38);
 c+=vec3(.12,.46,.74)*exp(-14.*length(sparkle));
 }
 #endif
 #ifdef SKIN
 if(silk>.23)c+=vec3(.17,.21,.32)*pow(1.-abs(n.z),3.)*(.75+grain*.25);
 if(lens>.1)c+=vec3(.32,.39,.5)*pow(max(dot(R,normalize(vec3(-.39,.58,.76))),0.),96.);
 if(tint.r>.65&&tint.g<.4&&tint.b>.18&&glow==0.)c+=vec3(.12,.025,.011)*max(0.,-l);
 float facing=clamp(n.z,0.,1.);
 float fres=pow(1.-facing,3.);
 if(ultra>.5){
   // Filter subpixel fabric at a distance to avoid shimmering on moving rigs.
   vec2 weave=vec2(P.x+P.z,P.y)*310.;
   float vis=1.-smoothstep(.7,3.,length(fwidth(weave)));
   c+=silk*vis*vec3(.09,.12,.16)*sin(weave.x)*cos(weave.y);
   vec3 kicker=normalize(vec3(-.64+.15*sin(breeze*.82),.58,.47));
   c+=vec3(.37,.66,1.)*(.075+metal*.34+lens*.32)*pow(max(dot(R,kicker),0.),48.);
   c+=(.13+.15*silk)*fres*mix(skyLight,vec3(.98,.54,.32),max(n.x,0.));
 }
 // A cool edge on the shaded side and warm overhead bounce separate overlapping rigs.
 c+=fres*mix(vec3(.022,.089,.135),vec3(.14,.06,.027),smoothstep(-.6,.7,n.x))*(.53+.47*ao);
 c+=max(n.y,0.)*vec3(.036,.023,.012)*(.35+silk);
 c+=skyLight*(.06*ao+.14*fres);
 c+=stageFlash*(.075+.67*fres+.17*max(-n.y,0.));
 if(silk>.23)c+=vec3(.17,.19,.26)*fres*(.43+grain)*max(n.y+.35,0.);
 if(silk>.11&&silk<.2)c+=vec3(.06,.07,.09)*fres*(.7+.3*sin((P.y+P.x)*125.));
 if(lens>.1){
   vec2 glint=R.xy-vec2(-.26+.09*power,.38);
   c+=(vec3(.22,.34,.48)+.24*skyLight)*exp(-260.*dot(glint,glint));
   c+=skyLight*.095*pow(max(R.y,0.),3.)+stageFlash*.12;
   c+=vec3(.18,.32,.48)*fres+vec3(.09,.11,.17)*smoothstep(.55,.92,R.y);
   vec2 reflected=R.xy-vec2(.23,.66);
   c+=vec3(.48,.65,.97)*exp(-125.*dot(reflected,reflected));
   c+=vec3(.6,.41,.38)*max(0.,-R.y)*.16;
 }
 if(silk>.23){
  float strand=hash(floor(vec3(P.x*510.,P.y*91.,P.z*485.)))-.5;
  c+=vec3(.13,.18,.26)*strand*(.26+rim);
 }
 if(lens>.1)c+=vec3(.13,.25,.39)*pow(max(0.,dot(n,normalize(vec3(.5,-.63,.56)))),18.);
 if(silk>.23)c+=vec3(.16,.14,.18)*grain*ao+vec3(.34,.3,.36)*pow(max(0.,dot(n,normalize(vec3(.34,.91,-.17)))),6.);
 if(silk>.11&&silk<.2)c*=.98+.033*sin(P.y*122.)*sin(P.x*137.);
 if(metal>0.)c+=vec3(.52,.68,.92)*pow(max(0.,1.-abs(R.y-.24)),28.);
 float fiber=dot(P,vec3(67.,-93.,46.));
 if(silk>.1)c+=silk*(.14+.08*sin(fiber)*(1.-smoothstep(.6,3.,fwidth(fiber))))*vec3(.66,.86,1.)*pow(1.-abs(n.z),2.);
 if(lens>.1)c+=vec3(.7,.96,1.)*pow(max(0.,dot(n,normalize(vec3(-.23,.5,.86)))),145.);
 if(metal>.4)c+=vec3(.29,.14,.065)*pow(max(0.,1.-abs(R.y+.36)),17.);
 c=mix(c,vec3(.02,.07,.21),localRim*.53*(1.-smoothstep(.26,.53,abs(n.z))));
 c=mix(c,vec3(.21,1.19,1.32),localRim*(1.-smoothstep(.13,.33,abs(n.z))));
 if(districtLight>.5){
    vec3 neon=mix(vec3(.04,.73,1.),vec3(1.,.075,.41),smoothstep(-.56,.56,n.x));
    float contour=pow(1.-clamp(abs(n.z),0.,1.),2.);
    float kicker=pow(max(0.,dot(n,normalize(vec3(-.72,.61,-.27)))),3.);
    c=c*.87+neon*contour*.54+vec3(.08,.23,.43)*kicker+vec3(.17,.028,.094)*max(-n.y,0.);
    c+=vec3(.21,.84,1.)*localRim*contour*.27;
 }
 if(blastSource.w>0.){
   vec3 reach=blastSource.xyz-arenaPos;
   float falloff=blastSource.w/(1.+dot(reach,reach)*.135);
   c+=vec3(1.,.345,.055)*falloff*(.21+max(0.,dot(normalize(N),normalize(reach))));
 }
 #else
 if(island>.5)c+=stageFlash*(.07+.19*max(n.y,0.));
 #endif
 c+=skyLight*(.09+.58*rim+.12*max(n.y,0.))*(island<-.5?.31:1.);
 #ifndef SKIN
 if(flow>1.5){float current=sin(P.y*3.+breeze*6.+sin(P.x*11.)*2.);c=tint*(1.24+.21*current)+vec3(.09,.06,.035)*pow(.5+.5*sin(P.x*46.+current),3.);}
 else if(flow>.5)c+=vec3(.13,.25,.33)*pow(.5+.5*sin(P.y*4.1+P.x*6.+breeze*12.),4.);
 if(island<-.5 && depthZ < -4.){
  float mist=.31+.38*smoothstep(4.,15.,-depthZ);
  float diffuseLight=.68+.24*smoothstep(-1.,10.,P.y)+.12*sin(P.x*.86+P.y*.17);
  float bevel=pow(max(0.,dot(n,normalize(vec3(.62,.41,.63)))),12.);
  c=c*diffuseLight + vec3(.23,.18,.14)*bevel+grain*.045;
  vec3 air=vec3(.38,.395,.58)+.34*skyLight;
  c=mix(c*.82,air,mist);
  c+=glow*tint*.16*(.84+.16*sin(breeze*2.+P.y));
 }
 if(island==0. && depthZ < -2.){
 float haze=smoothstep(2.,6.,-depthZ)*.42+smoothstep(6.,15.,-depthZ)*.39;
 c=mix(c,vec3(.38,.505,.805)+.06*skyLight,haze);
 }
 #endif
 #ifdef ROOFTOP
 // Dual neon softboxes and the purple bounce from the district floor.
 vec3 strip=mix(vec3(.06,.71,1.),vec3(1.,.12,.51),smoothstep(-.3,.3,n.x));
 float fresnel=pow(1.-abs(n.z),2.);
 c=c*.74+tint*.11+strip*(.34*fresnel+.085*metal);
 c+=vec3(.16,.04,.21)*max(-n.y,0.);
 c+=vec3(.55,.85,1.)*pow(max(0.,1.-abs(R.y-.43)),24.)*(.25*metal+.44*lens);
 #endif
 gl_FragColor=vec4(c,1.);
}`;
export const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
export const app = new pc.Application(canvas, {
  graphicsDeviceOptions: {
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  },
});
export const cam = new pc.Entity();
app.root.addChild(cam);
cam.addComponent("camera", {
  projection: pc.PROJECTION_ORTHOGRAPHIC,
  orthoHeight: 2.45,
  clearColor: new pc.Color(0, 0, 0, 0),
});
export function resize(dpr = 1.5, ultra = false) {
  app.graphicsDevice.scope.resolve("ultra").setValue(ultra ? 1 : 0);
  if (ultra) {
    // Supersample standard displays, with a 4K pixel budget on high DPI panels.
    const factor = Math.min(
      Math.max(1.5, devicePixelRatio),
      dpr,
      Math.sqrt(8294400 / (innerWidth * innerHeight)),
      app.graphicsDevice.maxTextureSize / Math.max(innerWidth, innerHeight),
    );
    if (innerWidth && innerHeight)
      app.graphicsDevice.setResolution(
        Math.floor(innerWidth * factor),
        Math.floor(innerHeight * factor),
      );
    return;
  }
  app.graphicsDevice.maxPixelRatio = Math.min(devicePixelRatio, dpr);
  app.graphicsDevice.resizeCanvas(innerWidth, innerHeight);
}
resize();
export async function load(name: string, echo = false, overhead = false) {
  const asset = await new Promise<pc.Asset>((resolve, reject) =>
    app.assets.loadFromUrl("/" + name + ".glb", "container", (e, a) =>
      e ? reject(e) : resolve(a!),
    ),
  );
  const model: pc.Entity = (
    asset.resource as pc.ContainerResource
  ).instantiateRenderEntity();
  app.root.addChild(model);
  if (name === "sanctuary")
    app.graphicsDevice.scope.resolve("sunrise").setValue(0);
  for (const render of model.findComponents("render") as pc.RenderComponent[]) {
    for (const mi of render.meshInstances) {
      const orig = mi.material as pc.StandardMaterial,
        k = orig.name;
      if (k === "SunCourt" || /^Realm[1-4]$/.test(k)) {
        const realm = k !== "SunCourt";
        if (realm) app.graphicsDevice.scope.resolve("weather").setValue(0);
        const mat = new pc.ShaderMaterial({
          uniqueName: k,
          vertexGLSL: realm ? "#define REALM\n" + courtVertex : courtVertex,
          fragmentGLSL: realm
            ? realmFragment(Number(k.slice(-1)))
            : courtFragment,
          attributes: {
            vertex_position: pc.SEMANTIC_POSITION,
            vertex_normal: pc.SEMANTIC_NORMAL,
            vertex_color: pc.SEMANTIC_COLOR,
          },
        });
        mat.cull = pc.CULLFACE_NONE;
        mi.material = mat;
        mi.cull = true;
        continue;
      }
      const mat = new pc.ShaderMaterial({
        uniqueName: echo ? "VoltEcho" : overhead ? "Rooftop" : "Storm",
        vertexGLSL,
        fragmentGLSL: echo
          ? fragmentGLSL.replace(
              "gl_FragColor=vec4(c,1.);",
              "gl_FragColor=vec4(c*.4+vec3(.07,.6,.89)*(.63+rim)+.12*sin(P.y*92.),.67);",
            )
          : overhead ? "#define ROOFTOP\n"+fragmentGLSL : fragmentGLSL,
        attributes: {
          vertex_position: pc.SEMANTIC_POSITION,
          vertex_normal: pc.SEMANTIC_NORMAL,
          vertex_boneWeights: pc.SEMANTIC_BLENDWEIGHT,
          vertex_boneIndices: pc.SEMANTIC_BLENDINDICES,
        },
      });
      mat.setParameter(
        "sway",
        name === "story-skyfall" && /grass|leaf/.test(k) ? 1 : 0,
      );
      mat.setParameter(
        "flow",
        k === "cascade"
          ? 2
          : name === "story-skyfall" && k === "neonPool"
            ? 1
            : 0,
      );
      mat.cull = pc.CULLFACE_NONE;
      if (echo) {
        mat.blendType = pc.BLEND_NORMAL;
        mat.depthWrite = false;
      }
      const c = orig.diffuse;
      mat.setParameter(
        "stageDepth",
        [
          "sanctuary",
          "factory",
          "citadel",
          "magma",
          "frozen",
          "arena",
          "tokyo",
          "inferno",
          "crystal",
        ].includes(name)
          ? 1
          : 0,
      );
      mat.setParameter(
        "island",
        name === "arena" || name === "podium"
          ? 1
          : /^(factory|magma|citadel|frozen|sanctuary)$/.test(name)
            ? -1
            : 0,
      );
      const original = new Float32Array([c.r, c.g, c.b]);
      mat.setParameter("tint", original);
      if (/^(suit|cape|gold|trim|shell|silver|candy|berry|edge)$/.test(k)) {
        const gold = /gold|trim|edge/.test(k);
        const hair = /shell|silver|candy|berry/.test(k);
        const set = (variant: number) =>
          mat.setParameter(
            "tint",
            variant === 0
              ? original
              : new Float32Array(
                  variant === 3
                    ? gold
                      ? [1, 0.92, 0.45]
                      : hair
                        ? [1, 0.37, 0.1]
                        : [0.35, 0.025, 0.065]
                    : variant === 2
                      ? gold
                        ? [1, 0.72, 0.18]
                        : hair
                          ? [0.49, 0.14, 0.82]
                          : [0.11, 0.04, 0.21]
                      : gold
                        ? [0.18, 1, 1]
                        : hair
                          ? [0.22, 0.51, 0.9]
                          : [0.85, 0.91, 1],
                ),
          );
        if (!dyes.has(model)) dyes.set(model, []);
        dyes.get(model)!.push(set);
      }
      mat.setParameter("localRim", 0);mat.setParameter("districtLight",0);
      mat.setParameter(
        "surface",
        new Float32Array([
          /chrome|gold|gilt|trim/.test(k) ? 1 : 0,
          k === "silver" || (name === "fury" && /shell|candy|berry/.test(k))
            ? 0.29
            : /suit|cape|stone|grass/.test(k)
              ? 0.14
              : 0,
          /pupil|iris|white|glass/.test(k) ? 1 : 0,
          /heart|glint|rose|neon|frost|magma/.test(k) ? 1 : 0,
        ]),
      );
      mi.material = mat;
      mi.cull = false;
    }
  }
  return model;
}
export function light(v: number) {
  app.graphicsDevice.scope
    .resolve("breeze")
    .setValue(
      matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : performance.now() * 0.001,
    );
  app.graphicsDevice.scope.resolve("power").setValue(v);
}
export function shadow() {
  const t = new pc.Texture(app.graphicsDevice, {
    width: 64,
    height: 64,
    mipmaps: false,
  });
  const pixels = t.lock() as Uint8Array;
  for (let i = 0; i < 4096; i++) {
    const dist = (((i % 64) - 32) ** 2 + (Math.floor(i / 64) - 32) ** 2) / 1024;
    pixels.set([14, 7, 32, 246 * Math.max(0, 1 - dist) ** 1.65], 4 * i);
  }
  t.unlock();
  const material = new pc.StandardMaterial();
  material.useLighting = false;
  material.emissive.set(1, 1, 1);
  material.emissiveMap = material.opacityMap = t;
  material.opacityMapChannel = "a";
  material.blendType = pc.BLEND_NORMAL;
  material.depthWrite = false;
  material.update();
  const e = new pc.Entity();
  app.root.addChild(e);
  e.addComponent("render", { type: "plane", material });
  return e;
}

const dyes = new WeakMap<pc.Entity, ((v: number) => void)[]>();
export function highlight(model: pc.Entity, amount: number,district=false) {
  for (const render of model.findComponents("render") as pc.RenderComponent[])
    for (const mi of render.meshInstances){mi.setParameter("localRim", amount);mi.setParameter("districtLight",+district);}
}
export function costume(model: pc.Entity, v: number) {
  dyes.get(model)?.forEach((set) => set(v));
}
export function skyLight(stage: number) {
  app.graphicsDevice.scope.resolve("skyLight").setValue(
    new Float32Array(
      [
        [0, 0, 0],
        [0.52, 0.14, 0.062],
        [0.62, 0.115, 0.018],
        [0.06, 0.38, 0.49],
        [0.13, 0.24, 0.64],
      ][stage],
    ),
  );
}
skyLight(0);

const stageGlow = new Float32Array(3);
export function flashLight(id: number, k: number) {
  const c = [
    [0.14, 0.76, 1],
    [1, 0.08, 0.24],
    [1, 0.72, 0.22],
    [0.21, 0.81, 1],
    [1, 0.28, 0.045],
  ][id];
  for (let i = 0; i < 3; i++) stageGlow[i] = c[i] * k;
  app.graphicsDevice.scope.resolve("stageFlash").setValue(stageGlow);
}
flashLight(0, 0);
app.graphicsDevice.scope.resolve("blastSource").setValue(new Float32Array(4));
