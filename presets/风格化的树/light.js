import * as T from 'three'

// Four height slices of the actual crowns. Project each slice onto the
// receiving point along the current sun vector, including on sloping ground.
const N=448
const field=new Uint8Array(N*N*4)
const map=new T.DataTexture(field,N,N,T.RGBAFormat)
map.magFilter=map.minFilter=T.LinearFilter
map.needsUpdate=true
export function canopyLight(points){
 field.fill(0)
 for(const p of points){
  const x=Math.floor((p.x/32+.5)*N),z=Math.floor((p.z/32+.5)*N)
  const k=Math.min(3,Math.max(0,Math.floor(p.y*.5)))
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const b=4*((z+j)*N+x+i)+k
   field[b]=Math.min(239,field[b]+Math.max(0,52-9*(i*i+j*j)))
  }
 }
 map.needsUpdate=true
}

export const light={
 enabledForest:{value:0},crownMap:{value:map},beam:{value:new T.Vector3(-.85,.68,.25)},
 sky:{value:new T.Vector3(1,0,0)},pelt:{value:new T.Vector4(0,0,0,0)},
 paws:{value:Array.from({length:4},()=>new T.Vector3())},transmission:{value:new Float32Array(32)},wolfAxis:{value:new T.Vector2(1,0)}
}
export function setHour(hours){
 const theta=(hours-6)*Math.PI/12, altitude=Math.sin(theta),east=-Math.cos(theta)
 const day=T.MathUtils.smoothstep(altitude,-.36,.19)
 const gold=1-T.MathUtils.smoothstep(Math.abs(altitude-.015),.03,.54)
 light.sky.value.set(day,gold,1-T.MathUtils.smoothstep(altitude,-.45,.04))
 const moon=1-T.MathUtils.smoothstep(altitude,-.45,-.12)
 light.beam.value.set(east*(1-2*moon),.27+.83*Math.abs(altitude),.31-.60*moon).normalize()
}
export const lightGLSL=`
 uniform float air;
 uniform float enabledForest;
 uniform vec3 beam,sky;
 uniform sampler2D crownMap;
 uniform vec4 pelt;
 uniform vec2 wolfAxis;
 uniform vec3 paws[4];
 float shadowAt(vec3 p){
  vec2 uv=p.xz*(1./32.)+.5;
  vec2 shift=beam.xz*(1./32.)/max(.36,beam.y);
  float a=texture2D(crownMap,uv+(1.2-p.y)*shift).r*smoothstep(0.,.9,1.2-p.y);
  float b=texture2D(crownMap,uv+(3.-p.y)*shift).g*smoothstep(0.,1.,3.-p.y);
  float c=texture2D(crownMap,uv+(5.-p.y)*shift).b*smoothstep(0.,1.,5.-p.y);
  float d=texture2D(crownMap,uv+(7.-p.y)*shift).a*smoothstep(0.,1.,7.-p.y);
  return 1.-(1.-a)*(1.-b)*(1.-c)*(1.-d);
 }
 // Work in display pigments. Keep colour families distinguishable at dusk.
 vec3 wash(vec3 ink,float sun,float leaf){
  float l=dot(ink,vec3(.287,.59,.123));
  float soft=.09+.03*leaf;
  vec3 c=mix(ink,vec3(l),soft);
  c=c*.963+vec3(.034,.036,.028);
  float dusk=sky.y;
  vec3 cool=c*vec3(.77,.86,.92)+vec3(.015,.026,.051);
  vec3 warm=c*vec3(1.061,1.044,.982)+vec3(.025,.023,.014);
  // The original pigments and baked light are the 09:00 reference.
  float shift=smoothstep(0.,1.12,length(beam-vec3(-.614,.743,.269)));
  vec3 noon=mix(ink,mix(cool,warm,sun),shift);
  vec3 honey=mix(c*vec3(.64,.51,.58)+vec3(.099,.052,.101),
                 c*vec3(1.045,.845,.655)+vec3(.082,.064,.053),sun);
  vec3 midnight=c*vec3(.226,.341,.48)+vec3(.014,.042,.104);
  midnight+=vec3(.087,.139,.166)*sun*(.23+l);
  return mix(midnight,mix(noon,honey,dusk),sky.x);
 }
 vec3 illuminate(vec3 linear,vec3 p,float leaf,float facing){
  if(enabledForest<.5)return linear;

  vec3 c=sRGBTransferOETF(vec4(linear,1.)).rgb;
  float shade=shadowAt(p);
  float sun=clamp((.93-.72*shade)*(.84+.2*facing),.05,1.);
  if(leaf>.5)sun=clamp(.55+.43*facing-.20*shade,.04,1.);
  vec3 paint=wash(c,sun,leaf);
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
  return sRGBTransferEOTF(vec4(paint,1.)).rgb;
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
