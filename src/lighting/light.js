import {localUniforms,localGLSL} from './local-lights.js'
import * as T from 'three'

// Material colours are stable. Only the lookup coordinate changes with the sun.
const ramps=new Map(),data=new Uint8Array(256*32*4)
const swatches=new T.DataTexture(data,256,32)
swatches.colorSpace=T.SRGBColorSpace
swatches.magFilter=swatches.minFilter=T.LinearFilter
// The asset compiler asks for the unlit ramp, never the current sun colour.
export function paletteSource(row){return Array.from(ramps.keys())[row]}
export function paletteRow(ramp){
 if(ramps.has(ramp))return ramps.get(ramp)
 const row=ramps.size
 if(row>=32)throw Error('请扩大树木色板')
 ramps.set(ramp,row)
 for(let i=0;i<256;i++){
  const c=ramp(i/255).convertLinearToSRGB()
  data.set([Math.round(c.r*255),Math.round(c.g*255),Math.round(c.b*255),255],(row*256+i)*4)
 }
 swatches.needsUpdate=true
 return row
}
export const shadowGLSL=`
 uniform sampler2D crownMap;
 uniform mat4 sunView;
 uniform float shadowScale,shadowDepth;
 float lightDepth(vec3 q,vec2 offset){
  vec2 uv=q.xy+offset*shadowScale;
  if(q.z<0.||q.z>1.||any(greaterThan(abs(uv-.5),vec2(.5))))return 0.;
  return max(0.,shadowDepth*(q.z-texture2D(crownMap,uv).r)-.018);
 }
 float leafLight(vec3 p,float radius){
  if(shadowScale==0.)return .6;
  vec3 q=(sunView*vec4(p,1.)).xyz*.5+.5;
  vec2 d=vec2(radius,0.);
  vec4 z=vec4(lightDepth(q,d),lightDepth(q,-d),lightDepth(q,d.yx),lightDepth(q,-d.yx));
  return dot(exp(-z*3.2),vec4(.20))+.20*exp(-lightDepth(q,vec2(0.))*3.2);
 }
 float shadowAt(vec3 p){
  if(shadowScale==0.)return 0.;
  vec3 q=(sunView*vec4(p,1.)).xyz*.5+.5;
  // A field spanning hundreds of metres projects centimetres per texel.
  // Interpolate depth comparisons rather than depths across a silhouette.
  if(shadowScale<.01){
   vec2 grid=vec2(textureSize(crownMap,0));
   vec2 f=fract(q.xy*grid-.5);
   vec3 wx=vec3(1.-f.x,1.,f.x),wy=vec3(1.-f.y,1.,f.y);
   float filtered=0.;
   for(int y=0;y<3;y++)for(int x=0;x<3;x++){
    vec2 tap=(vec2(x-1,y-1)-f)/(grid*shadowScale);
    filtered+=wx[x]*wy[y]*smoothstep(.032,.37,lightDepth(q,tap));
   }
   return filtered*.25;
  }
  vec2 d=vec2(.12,.045);
  vec4 z=vec4(lightDepth(q,d),lightDepth(q,-d),lightDepth(q,vec2(-d.y,d.x)),lightDepth(q,vec2(d.y,-d.x)));
  return dot(smoothstep(vec4(.015),vec4(.4),z),vec4(.2))+.2*smoothstep(.015,.4,lightDepth(q,vec2(0.)));
 }`
export const dyeGLSL=`
 uniform sampler2D swatches;
 vec3 dye(float row,float t){
  return texture2D(swatches,vec2(clamp(t,0.,1.),(row+.5)/32.)).rgb;
 }`
export const light={
 shadowDepth:{value:80},
 ...localUniforms,canvasHeight:{value:900},
 enabledForest:{value:0},crownMap:{value:null},sunView:{value:new T.Matrix4()},shadowScale:{value:0},swatches:{value:swatches},beam:{value:new T.Vector3(-.85,.68,.25)},
 sky:{value:new T.Vector3(1,0,0)},pelt:{value:new T.Vector4(0,0,0,0)},
 paws:{value:Array.from({length:4},()=>new T.Vector3())},transmission:{value:new Float32Array(32)},wolfAxis:{value:new T.Vector2(1,0)}
}
// Time controls the sky. A manually placed key light overrides direction only.
const solarDirection=new T.Vector3()
let manual=false
export function setSunDirection(direction=null){
 manual=direction!==null
 light.beam.value.copy(direction||solarDirection).normalize()
}
let north=0
export function setNorth(angle=0){north=angle}
export function setHour(hours){
 const theta=(hours-6)*Math.PI/12, altitude=Math.sin(theta),east=-Math.cos(theta)
 const day=T.MathUtils.smoothstep(altitude,-.36,.19)
 const gold=1-T.MathUtils.smoothstep(Math.abs(altitude-.015),.03,.54)
 light.sky.value.set(day,gold,1-T.MathUtils.smoothstep(altitude,-.45,.04))
 const moon=1-T.MathUtils.smoothstep(altitude,-.45,-.12)
 solarDirection.set(east*(1-2*moon),.19+.78*Math.abs(altitude),(.28-.53*moon)*(1.-.85*Math.abs(altitude))).normalize()
 if(north)solarDirection.applyAxisAngle(T.Object3D.DEFAULT_UP,north)
 if(!manual)light.beam.value.copy(solarDirection)
}
setHour(9)
// Cloud dabs tint their pigment once per vertex. Keep the day/night
// treatment independent of the fragment-only surface derivatives.
export const washGLSL=`
 // Work in display pigments. Keep colour families distinguishable at dusk.
 vec3 wash(vec3 ink,float sun,float leaf){
  float l=dot(ink,vec3(.287,.59,.123));
  float soft=.09+.03*leaf;
  vec3 c=mix(ink,vec3(l),soft);
  c=c*.963+vec3(.034,.036,.028);
  float dusk=sky.y;
  vec3 cool=c*vec3(.77,.86,.92)+vec3(.015,.026,.051);
  vec3 warm=c*vec3(1.061,1.044,.982)+vec3(.025,.023,.014);
  vec3 noon=mix(ink,mix(cool,warm,sun),.24);
  vec3 honey=mix(c*vec3(.64,.51,.58)+vec3(.099,.052,.101),
                 c*vec3(1.045,.845,.655)+vec3(.082,.064,.053),sun);
  vec3 midnight=c*vec3(.226,.341,.48)+vec3(.014,.042,.104);
  midnight+=vec3(.087,.139,.166)*sun*(.23+l);
  return mix(midnight,mix(noon,honey,dusk),sky.x);
 }
`
export const lightGLSL=`
 ${localGLSL}
 uniform float air;
 uniform float enabledForest;
 uniform vec3 beam,sky;
 ${shadowGLSL}
 uniform vec4 pelt;
 uniform vec2 wolfAxis;
 uniform vec3 paws[4];
 ${washGLSL}
 vec3 illuminate(vec3 linear,vec3 p,float leaf,float facing,vec3 axis){
  if(enabledForest<.5)return linear;

  vec3 c=sRGBTransferOETF(vec4(linear,1.)).rgb;
  float shade=leaf>.5?0.:shadowAt(p);
  float sun=clamp((.93-.72*shade)*(.84+.2*facing),.05,1.);
  if(leaf>.5)sun=clamp(.55+.43*facing-.20*shade,.04,1.);
  vec3 paint=wash(c,sun,leaf);
  paint*=1.-vec3(.32,.265,.16)*shade*(.35+.65*sky.x);
  #ifdef MOUNTAIN_MIST
   if(leaf<.5)paint*=mix(vec3(.84,.92,1.),vec3(1.24,1.17,1.03),sun*sky.x);
  #endif
  if(pelt.w>.5&&abs(p.y-pelt.y)<.64){
   vec2 d=p.xz-pelt.xz;
   vec2 local=vec2(dot(d,wolfAxis),dot(d,vec2(-wolfAxis.y,wolfAxis.x)));
   float contact=dot(local*vec2(1.51,3.65),local*vec2(1.51,3.65));
   float s=.35*exp(-1.15*contact);
   if(contact<2.9){
    for(int i=0;i<4;i++){
     vec2 foot=(local-paws[i].xy)*vec2(6.5,9.5);
     s+=.51*exp(-1.17*dot(foot,foot))*paws[i].z;
    }
   }
   vec2 q=beam.xz*(.57/max(.34,beam.y));
   float proj=clamp(-dot(d,q)/max(.01,dot(q,q)),0.,1.);
   d+=q*proj;
   vec2 drop=vec2(dot(d,wolfAxis),dot(d,vec2(-wolfAxis.y,wolfAxis.x)));
   s+=.28*sun*(1.-smoothstep(.08,.45,length(drop*vec2(.58,1.5))))*(1.-abs(p.y-pelt.y)*1.55);
   paint*=1.-min(.78,s);
  }
  vec3 shaded=sRGBTransferEOTF(vec4(paint,1.)).rgb;
  if(lampCount>0){
   vec3 flux=nearby(p,axis);
   // A warm reflected wash preserves the underlying dry-brush pattern.
   shaded+=flux*(.09+.85*sqrt(max(linear,vec3(0.))))*(1.-.56*sky.x);
  }
  return shaded;
 }
 vec3 illuminate(vec3 linear,vec3 p,float leaf,float facing){
  // Constant-position dabs have no screen derivatives. Use a diffuse
  // response there, and the visible face normal for two-sided solids.
  vec3 n=cross(dFdx(p),dFdy(p));
  float d=dot(n,n);
  n=d>1.e-18?n*inversesqrt(d):vec3(0.,.68,0.);
  return illuminate(linear,p,leaf,facing,n);
 }
`

// Keep every twig and dab of a tree together when the follow camera passes
// behind it. Screen-door fading doesn't require sorting transparent layers.
export const occlusionVertex=`
 uniform float transmission[32];
 varying float hideTree;
`
export const occlusionFragment=`
 varying float hideTree;
 void revealWolf(){
  if(hideTree<=0.)return;
  float pixel=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(pixel<hideTree)discard;
 }
`

// Preserve manual direction as well as the clock-driven sky across a take.
export function captureLight(){
 const beam=light.beam.value.clone(),sky=light.sky.value.clone(),sun=solarDirection.clone(),locked=manual
 function restore(){
  solarDirection.copy(sun);manual=locked
  light.beam.value.copy(beam);light.sky.value.copy(sky)
 }
 return {state:{beam:beam.toArray(),sky:sky.toArray()},restore,apply(hour){
  if(hour===null)return restore()
  setSunDirection();setHour(hour)
 }}
}

// Only used while loading a validated, local take in a fresh player.
export function loadCaptureLight(state){
 setSunDirection();setHour(9)
 if(!state)return
 light.sky.value.fromArray(state.sky)
 setSunDirection(new T.Vector3().fromArray(state.beam))
}
