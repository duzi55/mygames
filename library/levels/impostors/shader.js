import * as T from 'three'
import {light} from '../../../src/lighting/light.js'
import {air,depthTint} from '../../../src/materials/batches.js'
import {breeze,clock,gust} from '../../../src/environment/wind.js'
import {brushEdges,coverageGLSL} from '../../../src/materials/coverage.js'
import {views} from './views.js'

const aims=views.map(v=>new T.Vector3(...v.out))
const common=`
 uniform vec3 directions[${views.length}];
 uniform int viewCount;
 uniform vec2 grid;
 varying vec3 plane,point,sight,ray;
 flat varying vec3 choice,weights;
 flat varying float first,span;
 flat varying mat3 axes;
`
const vertexShader=`
 ${common}
 ${breeze}
 attribute vec3 panelCenter,panelSize,panelYaw;
 void main(){
  mat3 spin=mat3(panelYaw.x,0.,panelYaw.y,0.,1.,0.,-panelYaw.y,0.,panelYaw.x);
  mat3 shape=mat3(modelMatrix)*spin;
  shape[0]*=panelSize.x;shape[1]*=panelSize.y;shape[2]*=panelSize.z;
  mat3 inv=inverse(shape);
  axes=transpose(inv);
  first=panelYaw.z;
  span=length(shape[1]);
  vec3 center=(modelMatrix*vec4(panelCenter,1.)).xyz;
  vec3 view=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):cameraPosition-center;
  vec3 eye=inv*view;
  sight=normalize(eye);
  // Choose in object space, including the inverse of nonuniform scale.
  // Only four vertices search the hemisphere, never every fragment.
  vec4 best=vec4(-2.);
  choice=vec3(0.);
  for(int i=0;i<${views.length};i++){
   if(i>=viewCount)break;
   float d=dot(sight,directions[i]);
   if(d>best.x){
    best=vec4(d,best.xyz);choice=vec3(float(i),choice.xy);
   }else if(d>best.y){
    best.yzw=vec3(d,best.yz);choice.yz=vec2(float(i),choice.y);
   }else if(d>best.z){
    best.zw=vec2(d,best.z);choice.z=float(i);
   }else best.w=max(best.w,d);
  }
  // The fourth neighbour sets the support radius. A departing tile
  // reaches zero weight before its index changes.
  vec3 w=max(best.xyz-best.w,vec3(0.))/max(vec3(.001),1.-best.xyz);
  float sum=dot(w,vec3(1.));
  weights=sum>.0001?w/sum:vec3(1.,0.,0.);
  vec3 east=normalize(cross(abs(sight.y)>.99?vec3(0.,0.,1.):vec3(0.,1.,0.),sight));
  plane=position.x*east+position.y*cross(sight,east);
  // Rays diverge in a perspective camera. Keep the same tile indices
  // across the panel but reproject each fragment along its own ray.
  if(!isOrthographic)sight-=plane/length(eye);
  ray=shape*sight;
  point=center+shape*plane;
  #ifndef DEPTH_PASS
   point+=treeBend(center)*clamp(.65+.7*plane.y,0.,1.);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
 }
`

const fragmentShader=`
 ${common}
 uniform mat4 projectionMatrix;
 uniform sampler2D pigment,relief;
 uniform float tileSide;
 #ifndef DEPTH_PASS
  ${depthTint}
  ${coverageGLSL}
  uniform sampler2D ramps;
  uniform float rampCount;
  uniform float fade;
 #endif
 struct Surface {vec3 ink;vec3 normal;float depth;float amount;float material;float peak;};
 vec3 normalOf(vec2 uv){
  vec2 p=uv*2.-1.;
  vec3 n=vec3(p,1.-abs(p.x)-abs(p.y));
  n.xy-=clamp(-n.z,0.,1.)*mix(vec2(-1.),vec2(1.),step(vec2(0.),p));
  return normalize(n);
 }
 vec2 address(vec2 tile,vec2 p){
  float border=1.-2./tileSide;
  return (tile+.5+.5*clamp(p,vec2(-border),vec2(border)))/grid;
 }
 void gatherView(inout Surface s,float i,float w,float lod){
  if(w<.002)return;
  vec3 front=directions[int(i)];
  vec3 x=front.y>.999?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),front));
  vec3 y=cross(front,x);
  vec2 tile=vec2(mod(i+first,grid.x),floor((i+first)/grid.x));
  // Intersect the viewing ray with the captured surface. This keeps
  // branches registered as the eye moves between two capture cameras.
  float cosine=max(.35,dot(sight,front));
  vec2 start=vec2(dot(plane,x),dot(plane,y));
  vec2 uv=address(tile,start);
  vec4 form=textureLod(relief,uv,0.);
  if(form.b==0.)return;
  float base=dot(plane,front);
  float t=(form.b*2.-1.-base)/cosine;
  vec2 moved=start+t*vec2(dot(sight,x),dot(sight,y));
  vec2 corrected=address(tile,moved);
  vec4 hit=textureLod(relief,corrected,0.);
  if(hit.a==0.)return;
  uv=corrected;form=hit;t=(form.b*2.-1.-base)/cosine;
  vec4 sampleInk=textureLod(pigment,uv,lod);
  float a=w*sampleInk.a;
  s.amount+=a;
  s.depth+=a*t;
  #ifndef DEPTH_PASS
   float key=floor(form.a*255.+.5);
   if(a>s.peak){s.peak=a;s.material=key;}
   s.normal+=a*normalOf(form.rg);
   s.ink+=sampleInk.rgb*w;
  #endif
 }
 void main(){
  vec3 dx=dFdx(plane),dy=dFdy(plane);
  float lod=clamp(.5*log2(max(dot(dx,dx),dot(dy,dy))*tileSide*tileSide*.25),0.,3.);
  Surface s=Surface(vec3(0.),vec3(0.),0.,0.,0.,0.);
  gatherView(s,choice.x,weights.x,lod);
  gatherView(s,choice.y,weights.y,lod);
  gatherView(s,choice.z,weights.z,lod);
  #ifdef DEPTH_PASS
   if(s.amount<.52)discard;
  #else
   float coverage=brushCoverage(s.amount*fade,.43);
  #endif
  vec3 world=point+ray*(s.depth/s.amount);
  vec4 clip=projectionMatrix*viewMatrix*vec4(world,1.);
  gl_FragDepth=.5+.5*clip.z/clip.w;
  #ifdef DEPTH_PASS
   gl_FragColor=vec4(0.);
  #else
   vec3 n=normalize(axes*s.normal);
   float facing=dot(n,beam);
   bool bark=s.material>64.;
   float row=s.material-(bark?65.:1.);
   vec3 ink=s.ink/s.amount;
   float value=ink.r*1.25-.25;
   vec2 radial=(ink.gb-.5)/.24;
   if(bark)value+=radial.x*facing;
   else{
    vec3 side=normalize(axes[0])*radial.x+normalize(axes[2])*radial.y;
    float direct=leafLight(world+beam*span*.012,span*.026);
    float band=9.*(value+.37*direct+.108*facing+.21*dot(side,beam));
    value=(floor(band)+smoothstep(.13,.87,fract(band)))*.11;
   }
   vec3 colour=texture2D(ramps,vec2(clamp(value,0.,1.),(row+.5)/rampCount)).rgb;
   gl_FragColor=vec4(illuminate(colour,world,bark?0.:1.,facing,n),coverage);
   #include <colorspace_fragment>
   gl_FragColor.rgb=aerial(gl_FragColor.rgb);
  #endif
 }
`

export function impostorMaterials(record,maps,power){
 const uniforms={...light,air,seconds:clock,windPower:{value:power??0},gustPoint:gust,
  directions:{value:aims},viewCount:{value:record.views},
  grid:{value:new T.Vector2(record.cols,record.rows)},tileSide:{value:record.size},
  pigment:{value:maps.ink},relief:{value:maps.depth},ramps:{value:maps.ramps},
  rampCount:{value:maps.ramps.image.height},brushSamples:{value:0},fade:{value:1}}
 const base={vertexShader,fragmentShader,uniforms,side:T.DoubleSide}
 const paint=new T.ShaderMaterial({...base,...brushEdges,defines:{GRADED_SPRAYS:1}})
 const shadow=new T.ShaderMaterial({...base,colorWrite:false,defines:{DEPTH_PASS:1}})
 return {paint,shadow}
}
