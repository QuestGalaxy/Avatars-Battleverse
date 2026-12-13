// Color and surface tags are baked by art/bake.py. Compile only the current biome.
export function realmFragment(id: number) {
  return `
#define REGION ${id}
varying vec4 palette;
varying vec3 local,worldPos,normal;
uniform float breeze;
uniform float weather;
void main(){
 vec3 n=normalize(normal);
 if(n.z<0.) n=-n;
 float light=max(dot(n,normalize(vec3(.64,.91,.49))),0.);
 float a=palette.a;
 float rim=pow(1.-abs(n.z),3.);
 float back=smoothstep(3.,13.,-worldPos.z);
 float veins=sin(local.x*14.+sin(local.y*7.)*1.8+local.z*9.);
 float t=breeze;
 float g=weather;
 vec3 c=palette.rgb*(vec3(.68,.65,.79)+light*vec3(.68,.57,.44));
 vec3 haze;
 if(a>.63&&a<.78){
  float band=.5+.5*sin(12.*n.y+4.*n.x+worldPos.x*.27);
  c+=vec3(.55,.39,.25)*pow(band,6.)+.16*rim;
 }
 if(a>.94)c+=.017*veins+.014*sin(51.*local.y+veins*2.);
 if(a>.44&&a<.62)c=palette.rgb*(1.17+.24*g)+.08;
 #if REGION==1
 haze=vec3(.63,.34,.39);
 if(worldPos.z < -6.44 && worldPos.z > -7.05 && worldPos.y>5.)back=.93;
 c+=vec3(.23,.055,.018)*(.52+.45*sin(worldPos.y*1.18+t))*(.53+rim+g);
 if(a<.26)c=vec3(1.,.38,.05)+vec3(.1,.46,.15)*(.54+.39*sin(t*5.+local.y*4.+veins));
 if(a>.8&&a<.93)c+=.17*pow(.5+.5*cos(local.x*4.),4.);
 #elif REGION==2
 haze=vec3(.46,.14,.21);
 if(a<.26 && back>.35 && local.y< -2.){
   float mist=smoothstep(2.,6.4,-local.y+.35*veins);
   if(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))<mist)discard;
 }
 float flow=.5+.5*sin(local.y*3.+t*4.+veins*1.38);
 if(a<.26 || (a>.44&&a<.62)) c=mix(vec3(1.,.16,.018),vec3(1.,.91,.29),.22+flow*.52+.24*g);
 else c+=vec3(.64,.094,.008)*(.15+max(0.,-n.y)+rim*.47)*(.43+g+.18*flow);
 #elif REGION==3
 haze=vec3(.32,.57,.89);
 float sparkle=pow(max(0.,cos(local.x*2.4+local.y*1.63+t*1.33)),18.);
 c+=vec3(.11,.32,.46)*rim+vec3(.11,.27,.29)*g;
 if(a>.79&&a<.93)c+=vec3(.32,.38,.44)*sparkle+vec3(.14,.08,.21)*sin(n.x*8.+n.y*2.);
 if(a<.26)c=vec3(.36,.87,.98)+.27*veins;
 #else
 haze=vec3(.31,.28,.65);
 float volt=pow(.5+.5*cos(t*4.6-worldPos.y*1.72+worldPos.x*.73),5.);
 c+=vec3(.17,.25,.59)*(rim*.75+g*.25);
 if(a<.26 || (a>.44&&a<.62))c=vec3(.15,.69,1.)+vec3(.74,.47,.35)*(volt+.34*g);
 #endif
 c=mix(c,haze,.44*back);
 if(worldPos.z>-3.&&local.y>-.15)c+=.14;
 gl_FragColor=vec4(c,1.);
}`;
}

import type { Stage } from "./stage";
// Weather sits behind gameplay. Coordinates are normalized to the viewport.
export function drawWeather(
  ctx: CanvasRenderingContext2D,
  s: Stage,
  low: number,
) {
  const { width: w, height: h } = ctx.canvas;
  const time = s.time,
    energy = s.intensity;
  ctx.save();
  ctx.resetTransform();
  ctx.scale(w, h);
  ctx.globalCompositeOperation = "screen";
  if (s.id === 1) {
    // Steam disperses in staggered bursts from the boiler district.
    for (let i = 0; i < (low ? 6 : 15); i++) {
      const age = (time * 0.32 + i * 0.618) % 1;
      const x = 0.13 + (i % 4) * 0.249 + 0.044 * Math.sin(i + age * 3);
      const y = 0.7 - age * 0.63;
      const radius = 0.025 + 0.128 * age;
      const steam = ctx.createRadialGradient(x, y, 0, x, y, radius);
      steam.addColorStop(0, "#fff1dc");
      steam.addColorStop(1, "#f2c7ae00");
      ctx.globalAlpha = (0.16 + 0.17 * energy) * Math.sin(age * Math.PI);
      ctx.fillStyle = steam;
      ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }
  } else if (s.id === 2) {
    const lava = Math.max(0, (s.lava + 3.9) / 6.25);
    const heat = ctx.createLinearGradient(0, 1, 0, 0.61 - lava * 0.53);
    heat.addColorStop(0, "#ff5d09bc");
    heat.addColorStop(1, "#ff240000");
    ctx.fillStyle = heat;
    ctx.fillRect(0, 0, 1, 1);
    for (let i = 0; i < (low ? 24 : 64); i++) {
      const age = (time * (0.29 + (i % 5) * 0.03) + i * 0.348) % 1;
      const x = ((i * 0.618) % 1) + 0.014 * Math.sin(i + age * 6);
      const y = 1 - age * (0.49 + lava * 0.57);
      ctx.fillStyle = i % 2 ? "#ff9337" : "#ffe388";
      ctx.globalAlpha = 1 - age;
      ctx.fillRect(x, y, 0.0022, 0.008 + lava * 0.012);
    }
  } else if (s.id === 3) {
    for (let j = 0; j < 2; j++) {
      const aurora = ctx.createLinearGradient(0, 0, 0, 0.51);
      aurora.addColorStop(0, "#33baff00");
      aurora.addColorStop(0.51, j ? "#cd97ff" : "#5dffca");
      aurora.addColorStop(1, "#13ecff00");
      ctx.fillStyle = aurora;
      ctx.globalAlpha = 0.22 + 0.19 * energy;
      const steps = low ? 52 : 124;
      for (let i = 0; i < steps; i++) {
        const x = i / steps;
        const y =
          0.24 +
          j * 0.07 +
          0.07 * Math.sin(7 * x + time * 0.43 + j) +
          0.035 * Math.sin(13 * x - time * 0.69);
        ctx.fillRect(x, 0, 1 / steps, y + 0.015 * Math.sin(i * 4 + time));
      }
    }
  } else if (s.id === 4) {
    // Distant horizontal arcs stay clear of the vertical strike indicator.
    for (let i = 0; i < 3; i++) {
      const phase = time * 0.59 + i * 0.347;
      const age = phase % 1;
      if (age > 0.43) continue;
      ctx.globalAlpha =
        (0.4 + energy * 0.48) * Math.sin((age / 0.43) * Math.PI);
      const start = 0.21 + 0.27 * i;
      ctx.beginPath();
      for (let k = 0; k <= 22; k++) {
        const y =
          0.21 +
          0.045 * Math.cos(k * 0.24 + i) +
          0.021 * Math.sin(k * 67.7 + Math.floor(phase) * 79);
        ctx.lineTo(start + (k - 11) * 0.018, y);
      }
      ctx.strokeStyle = "#5346fb";
      ctx.lineWidth = 0.013;
      ctx.stroke();
      ctx.strokeStyle = "#99ebff";
      ctx.lineWidth = 0.003;
      ctx.stroke();
    }
  }
  ctx.restore();
}
