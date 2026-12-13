// Blender packs baked illumination into RGB and the surface family into alpha.
export const courtVertex = `
attribute vec3 vertex_position;
attribute vec3 vertex_normal;
attribute vec4 vertex_color;
uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection;
uniform float breeze;
varying vec4 palette;
varying vec3 local,worldPos,normal;
void main(){
 local=vertex_position;
 normal=mat3(matrix_model)*vertex_normal;
 palette=vertex_color;
 vec4 p=matrix_model*vec4(local,1.);
 float a=palette.a;
 #ifndef REALM
 if(a>.8&&a<.94) p.x+=.065*sin(p.y*2.+breeze*2.4+p.x*.81);
 #endif
 if(a>.26&&a<.45){
 float billow=smoothstep(0.,3.4,7.9-local.y);
 p.z+=.32*billow*sin(breeze*3.3+local.y*2.);
 p.x+=.4*billow*sin(breeze*2.4+local.y);
 }
 worldPos=p.xyz;
 gl_Position=matrix_viewProjection*p;
 if(p.z > -3. && p.y>1.)gl_Position.z+=.009*gl_Position.w;
}`;
export const courtFragment = `
varying vec4 palette;
varying vec3 local,worldPos,normal;
uniform float breeze;
uniform float sunrise;
void main(){
 vec3 n=normalize(normal);
 if(n.z<0.)n=-n;
 float a=palette.a;
 float sun=max(0.,dot(n,normalize(vec3(.84,.91,.38))));
 vec3 c=palette.rgb*(vec3(.72,.71,.86)+sun*vec3(.6,.44,.21));
 float f=sin(local.x*12.+sin(local.y*5.)+local.z*4.);
 if(a>.94)c+=.026*f+.015*sin(local.y*46.+f*5.);
 else if(a>.8)c+=vec3(.16,.11,.025)*max(n.y,0.);
 else if(a>.62){
 float band=clamp(.5+.5*sin(11.*n.y+2.4*n.x+worldPos.x*.19),0.,1.);
 c=c*vec3(1.27,1.05,.76)+vec3(.5,.4,.22)*pow(band,6.);
 }else if(a>.45)c=palette.rgb*1.35+vec3(.08,.17,.24)*(.6+sunrise+.28*sin(breeze*2.+local.y));
 else if(a<.27){
 // Screen-door transparency keeps the waterfalls in the opaque batch.
 float mist=smoothstep(1.4,9.7,-local.y+.48*sin(local.x*11.));
 float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 if(threshold<mist)discard;
 float streak=sin(local.x*27.+sin(local.y*2.1+breeze*6.));
 float rush=sin(local.y*4.+breeze*13.+sin(local.x*21.)*3.);
 c=vec3(.06,.54,.89)+vec3(.5,.32,.16)*(.42+.32*streak+.27*rush)+.26*mist;
 }
 float farLayer=smoothstep(3.,12.,-worldPos.z);
 float rays=sin((worldPos.x-worldPos.y*.63)*.83+.18*breeze);
 c=mix(c,vec3(.46,.55,.86),.36*farLayer);
 c+=farLayer*(.055+.15*sunrise)*vec3(1.,.78,.53)*pow(.5+.5*rays,3.);
 c+=vec3(.2,.1,.04)*sunrise*sun;
 gl_FragColor=vec4(c,1.);
}`;

// Distant flock and shafts stay behind the action. Near petals use a separate depth.
export function courtAir(
  back: CanvasRenderingContext2D,
  front: CanvasRenderingContext2D,
  time: number,
  cx: number,
  cy: number,
  u: number,
  quality: number,
  surge: number,
) {
  const { width: w, height: h } = front.canvas;
  const wrap = (x: number) => x - Math.floor(x);
  back.save();
  back.resetTransform();
  const sunX = w * 0.935 - cx * u * 0.05;
  const haze = back.createRadialGradient(
    sunX,
    h * 0.32,
    0,
    sunX,
    h * 0.32,
    h * 0.81,
  );
  haze.addColorStop(0, "#fffad586");
  haze.addColorStop(1, "#ffb98200");
  back.fillStyle = haze;
  back.fillRect(0, 0, w, h);
  if (quality < 2) {
    for (let i = 0; i < 6; i++) {
      const x = sunX - h * (i * 0.28 + 0.12 + 0.06 * Math.sin(i + time * 0.34));
      back.save();
      back.translate(x, 0);
      back.transform(1, 0, -0.68 - i * 0.1, 1, 0, 0);
      const size = h * (i % 2 ? 0.09 : 0.24);
      const beam = back.createLinearGradient(-size, 0, size, 0);
      beam.addColorStop(0, "#fff6ca00");
      beam.addColorStop(0.48, "#ffefb62b");
      beam.addColorStop(1, "#ffe7ab00");
      back.fillStyle = beam;
      back.fillRect(-size, 0, 2 * size, h);
      back.restore();
    }
    for (let i = 0; i < 7; i++) {
      const x =
        wrap(time * 0.038 - 0.022 * i + 0.21 - cx * 0.001) * (w + 60) - 30;
      const y =
        h * (0.23 + i * 0.011 + 0.042 * Math.sin(time * 0.91 - i * 0.47)) +
        cy * u * 0.07;
      const s = h * (0.009 + 0.003 * Math.cos(i)),
        flap = s * Math.sin(time * 6 + i);
      back.strokeStyle = "#37347dbc";
      back.lineWidth = s * 0.33;
      back.beginPath();
      back.moveTo(x - s, y - flap);
      back.quadraticCurveTo(x - s * 0.4, y - s * 0.52, x, y);
      back.quadraticCurveTo(x + s * 0.4, y - s * 0.52, x + s, y - flap);
      back.stroke();
    }
  }
  back.restore();
  front.save();
  front.resetTransform();
  for (let i = 0; i < [52, 29, 12][quality]; i++) {
    const t = time * (0.042 + (i % 4) * 0.008);
    const x =
      w * wrap(i * 0.618 + t * 0.59 - 0.004 * cx + 0.035 * Math.sin(i + time));
    const y =
      h * wrap(i * 0.326 + t + 0.007 * cy + 0.012 * Math.sin(i + time * 2));
    const size = h * (0.002 + 0.004 * wrap(i * 0.414));
    front.fillStyle = i % 3 ? "#ffbfcf" : "#ffef95";
    front.globalAlpha = 0.5 + 0.24 * Math.sin(i + time) + 0.2 * surge;
    front.beginPath();
    front.ellipse(x, y, size, 0.44 * size, i + time * 1.8, 0, Math.PI * 2);
    front.fill();
  }
  front.restore();
}
