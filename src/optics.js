import * as T from 'three'
import { lightDirection } from './sunset.js'

const vertexShader = `
 varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`
// The five visibility taps are identical for every pixel of the image.
const compositeVertex = `
 varying vec2 st;
 varying float clear;
 uniform sampler2D depthTex;
 uniform vec2 lightUV;
 uniform float wet;
 void main(){
   st=uv;
   clear=0.;
   if(wet<.5 && lightUV.x>0. && lightUV.x<1. && lightUV.y>0. && lightUV.y<1.){
     for(int i=0;i<5;i++){
       float z=textureLod(depthTex,lightUV+vec2(float(i)-2.,0.)*.004,0.).r;
       clear+=.2*smoothstep(180.,700.,.065/(1.-.99996905*z));
     }
   }
   gl_Position=vec4(position.xy,0.,1.);
 }`
const finalPass = `
varying float clear;
varying vec2 st;
uniform sampler2D colorTex,depthTex,glowTex;
uniform vec2 pixel,lightUV,focus;
uniform float speed,aspect,clockTime,detail,wet,air;
vec3 drops(vec2 uv,float layer){
 vec2 cell=floor(uv);
 float seed=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
 float life=fract(clockTime*(.33+seed*.32+air*.32)+seed*12.37);
 float size=(.04+.17*fract(seed*137.))*smoothstep(.0,.075,life)*(1.-smoothstep(.55,1.,life));
 vec2 local=fract(uv)-vec2(.26+.5*fract(seed*43.),.6+.26*fract(seed*153.)-.34*life*life);
 local.y*=.83;
 local.x+=.018*sin(18.*local.y+seed*9.);
 float d=length(local)/max(.001,size);
 return vec3(local*layer,(1.-smoothstep(.7,1.,d))*step(.48,seed));
}
float distanceAt(vec2 uv){
 float z=textureLod(depthTex,uv,0.).r;
 return .065/(1.-.99996905*z);
}
float noise(vec2 uv){
 return fract(52.982*.999*fract(dot(uv,vec2(.06711056,.00583715))));
}
float aoSample(vec2 off, float z){
 float jump=z-distanceAt(st+off);
 return clamp(jump/max(.016,z*.019),-1.,1.)*(1.-smoothstep(.14,.56,abs(jump)));
}
float ao(float z,float rnd){
 if(z>17.)return 1.;
 float n=0.;
 vec2 dir=vec2(sin(3.14159*rnd),cos(3.14159*rnd));
 for(int i=0;i<3;i++){
  vec2 stepUV=dir*pixel*(2.+float(i*i)*2.25)*min(1.,4./z);
  n+=max(0.,aoSample(stepUV,z)+aoSample(-stepUV,z)-.09);
  dir=mat2(.47,-.882,.882,.47)*dir;
 }
 return 1.-min(.56,n*.132)*(1.-smoothstep(8.,17.,z));
}
vec3 curve(vec3 x){
 x=max(vec3(0),x);
 // Smooth shoulder preserves channel detail around the sun.
 return (x*(1.82*x+.21))/(x*(1.79*x+.75)+.22);
}
void main(){
 float z=distanceAt(st);
 vec2 center=st-vec2(.5);
 float rnd=noise(gl_FragCoord.xy);
 vec3 col=texture2D(colorTex,st).rgb;
 if(detail>.5){
   vec3 a=texture2D(colorTex,st+pixel*vec2(.55,.55)).rgb;
   vec3 b=texture2D(colorTex,st-pixel*vec2(.55,.55)).rgb;
   vec3 c=texture2D(colorTex,st+pixel*vec2(-.55,.55)).rgb;
   vec3 d=texture2D(colorTex,st-pixel*vec2(-.55,.55)).rgb;
   float contrast=length(a-b)+length(c-d);
   col=mix(col,(a+b+c+d)*.25,.65*smoothstep(.14,.48,contrast));
 }
 float rim=smoothstep(.14,.48,length(center*vec2(1.,.56)));
 float blur=speed*rim*smoothstep(1.6,3.9,z)*(1.-smoothstep(16.,120.,z));
 if(blur>.025){
  vec2 move=(st-focus)*blur*.04;
  for(int i=0;i<4;i++){
    vec2 sampleUV=st+move*((float(i)+rnd)/4.-.5);
    col+=textureLod(colorTex,sampleUV,0.).rgb;
  }
  col/=5.;
 }
 if(detail>.5)col*=ao(z,rnd);
 vec2 flare=(st-lightUV)*vec2(aspect,1.);
 float radius=length(flare);
 if(clear>0.){
  vec2 src=(lightUV-.5);
  float veil=.114*exp(-radius*4.)+.026*exp(-radius*1.5);
  float flareLine=exp(-abs(flare.y)*235.)*exp(-abs(flare.x)*4.);
  col+=clear*(vec3(1.,.52,.22)*(veil+.12*flareLine)+
    vec3(.04,.07,.052)*exp(-length((center+.71*src)*vec2(aspect,1.))*34.));
 }
 col+=texture2D(glowTex,st).rgb*(.135+.22*wet);
 if(wet>.5){
   vec2 uv=st*vec2(aspect,1.);
   vec3 lens=drops(uv*17.,1.);
   vec3 dew=drops(uv*43.,.44);
   if(dew.z>lens.z)lens=dew;
   if(lens.z>0.){
     vec3 bend=textureLod(colorTex,st-lens.xy*.24,0.).rgb;
     float glint=exp(-length(lens.xy-vec2(-.04,.06))*43.);
     col=mix(col,bend*.74+.45*glint,lens.z*(.41+.43*rim));
   }
   vec2 path=uv*vec2(124.,8.);
   path.x+=path.y*(.67+center.x*air*8.);
   path.y+=clockTime*(7.+air*12.);
   float seed=noise(floor(path));
   vec2 d=abs(fract(path)-.5);
   float line=(1.-smoothstep(.0,.09,d.x))*(1.-smoothstep(.0,.235,d.y));
   col+=vec3(.11,.14,.18)*step(.77,seed)*line*(.5+rim);
 }
 float vignette=1.-.74*dot(center,center);
 col*=vignette*1.04;
 float luma=dot(col,vec3(.23,.66,.11));
 col*=mix(vec3(.89,.98,1.115),vec3(1.09,1.01,.94),smoothstep(.025,.6,luma));
 col=curve(col*1.04);
 col=mix(vec3(dot(col,vec3(.23,.66,.11))),col,1.055);
 gl_FragColor=vec4(max(vec3(.001),col),1.);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(noise(gl_FragCoord.xy+fract(clockTime)*200.)-.5)*.012;
}
`
export function optics(renderer) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const screen = new T.WebGLRenderTarget(1, 1, {
    samples: 0,
    type,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const glow = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false })
  const blur = glow.clone()
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    colorTex: { value: screen.texture },
    depthTex: { value: screen.depthTexture },
    glowTex: { value: blur.texture },
    pixel: { value: new T.Vector2() },
    lightUV: { value: new T.Vector2() },
    focus: { value: new T.Vector2() },
    speed: { value: 0 },
    wet: { value: 0 },
    air: { value: 0 },
    aspect: { value: 1 },
    clockTime: { value: 0 },
    detail: { value: 1 },
    inputMap: { value: null },
    stepUV: { value: new T.Vector2() },
    cutoff: { value: 0 },
  }
  const shader = (fragmentShader) =>
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    })
  const composite = shader(finalPass)
  composite.vertexShader = compositeVertex
  const soften = shader(`
 varying vec2 st;
 uniform sampler2D inputMap;
 uniform vec2 stepUV;
 uniform float cutoff;
 void main(){
  vec3 threshold=vec3(cutoff);
  vec3 sum=.28*clamp(texture2D(inputMap,st).rgb-threshold,0.,5.);
  for(int i=-1;i<=1;i+=2){
    vec2 dir=stepUV*float(i);
    sum+=.28*clamp(texture2D(inputMap,st+dir*1.2).rgb-threshold,0.,5.);
    sum+=.08*clamp(texture2D(inputMap,st+dir*2.6).rgb-threshold,0.,5.);
  }
  gl_FragColor=vec4(sum,1.);
 }`)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), composite)
  quad.frustumCulled = false
  const light = new T.Vector3()
  const size = new T.Vector2()
  return (scene, camera, p, time, quality, enableBlur, wet) => {
    renderer.getDrawingBufferSize(size)
    const { x: w, y: h } = size
    if (screen.width !== w || screen.height !== h) {
      screen.setSize(w, h)
      glow.setSize(Math.ceil(w / 5), Math.ceil(h / 5))
      blur.setSize(glow.width, glow.height)
      uniforms.pixel.value.set(1 / w, 1 / h)
    }
    renderer.setRenderTarget(screen)
    renderer.render(scene, camera)
    light
      .copy(lightDirection)
      .multiplyScalar(1000)
      .add(camera.position)
      .project(camera)
    uniforms.lightUV.value.set(
      light.z > 1 ? -2 : 0.5 + 0.5 * light.x,
      0.5 + 0.5 * light.y,
    )
    uniforms.focus.value.set(
      0.5 - 0.15 * p.steer,
      0.39 + 0.5 * camera.rotation.x,
    )
    uniforms.speed.value = enableBlur ? Math.abs(p.v) / 89 : 0
    uniforms.detail.value = quality
    uniforms.wet.value = wet ? 1 : 0
    uniforms.air.value = p.v / 90
    uniforms.clockTime.value = time
    uniforms.aspect.value = w / h
    quad.material = soften
    uniforms.inputMap.value = screen.texture
    uniforms.cutoff.value = 0.51
    uniforms.stepUV.value.set(1.65 / glow.width, 0)
    renderer.setRenderTarget(glow)
    renderer.render(quad, flat)
    uniforms.inputMap.value = glow.texture
    uniforms.cutoff.value = 0
    uniforms.stepUV.value.set(0, 1.65 / glow.height)
    renderer.setRenderTarget(blur)
    renderer.render(quad, flat)
    quad.material = composite
    renderer.setRenderTarget(null)
    renderer.render(quad, flat)
  }
}
