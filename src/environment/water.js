import * as T from 'three'
import {light,lightGLSL} from '../lighting/light.js'
import {sin,cos,scene} from '../materials/batches.js'
import {mid,span,waterY,streamStones} from './land.js'
// Paint in river coordinates so pigment follows the bends and drops.
export function water(brush,stones=streamStones){
 const time={value:0}
 const g=new T.BufferGeometry(),pos=[],coords=[],ids=[],bankDist=[]
 const n=75
 for(let i=0;i<=200;i++)for(let j=0;j<=n;j++){
  const u=j/n*2-1
  const z=-5.6+11.2*i/200
  // The stream leaves the grass, then thins into streaks of turquoise.
  const tail=Math.max(0,Math.abs(z)-4.18)
  const s=Math.sign(z)*Math.min(Math.abs(z),4.18)
  const center=mid(s)+(mid(s)-mid(s-Math.sign(z)*.1))*tail*7
  pos.push(center+u*(span(s)+.053)*(1-tail*.16),waterY(z)+.009*sin(15*u+z*3),z)
  const x=pos[pos.length-3]
  let near=1
  for(const s of stones){
   const dx=(x-s.x)/s.w,dz=(z-s.z)/(s.d*(z>s.z?1.12:1))
   if(Math.abs(dz)>4||Math.abs(dx)>4)continue
   if(s.edges){
    // The small stones have asymmetric outlines. Use the actual cut faces
    // for the dark rim so the bright flecks track the submerged perimeter.
    let dist=Infinity,inside=false
    for(let j=0;j<s.edges.length;j++){
     const a=s.edges[j],b=s.edges[(j+1)%s.edges.length]
     const ex=b.x-a.x,ez=b.z-a.z,px=x-a.x,pz=z-a.z
     const u=Math.max(0,Math.min(1,(px*ex+pz*ez)/(ex*ex+ez*ez)))
     dist=Math.min(dist,(px-ex*u)**2+(pz-ez*u)**2)
     if((a.z>z)!==(b.z>z)&&px<ex*pz/ez)inside=!inside
    }
    near=Math.min(near,Math.sqrt(dist)*(inside?-1:1))
   }else near=Math.min(near,(Math.sqrt(dx*dx+dz*dz)-.92)*s.w)
  }
  bankDist.push(near)
  coords.push(u,z)
  const k=pos.length/3-1
  if(i&&j)ids.push(k,k-1,k-n-1,k-n-1,k-1,k-n-2)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('stoneDist',new T.Float32BufferAttribute(bankDist,1))
 g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));g.setIndex(ids)
 const mat=new T.ShaderMaterial({
  uniforms:{...light,t:time,paintAtlas:{value:brush}},side:T.DoubleSide,
  vertexShader:`
   varying float shore;varying vec2 q;varying vec3 p,world;
   attribute float stoneDist;
   void main(){shore=stoneDist;q=uv;p=position;world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
  ${lightGLSL}
  uniform float t;uniform sampler2D paintAtlas;
  varying float shore;varying vec2 q;varying vec3 p,world;
  float hash(vec2 cell){
   vec3 h=fract(cell.xyx*vec3(.1031,.103,.0973));
   h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
  }
  float n(vec2 u){
   vec2 f=fract(u);f=f*f*(3.-2.*f);vec2 i=floor(u);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  // One tile from the same ragged stipple atlas as the pine and birch.
  float dab(vec2 p,float fill){
   vec2 id=floor(p);
   float s=hash(id+8.3);
   vec2 local=fract(p)-.5;
   local.y+=local.x*(s-.5)*.30;
   local=local*vec2(.84+s*.32,1.13+.85*hash(id+2.1))+.5;
   vec2 tile=floor(4.*vec2(hash(id),hash(id+9.7)));
   // The random tile index is discontinuous, so take derivatives before wrapping.
   float lod=clamp(log2(98.*max(length(dFdx(p)),length(dFdy(p)))),0.,4.);
   float ink=textureLod(paintAtlas,(tile+clamp(local,0.,1.))*.25,lod).a;
   return smoothstep(.31,.6,ink)*step(s,fill);
  }
  // Keep the painted colour bands. A travelling boundary smaller than a
  // pixel gets a short transition instead of toggling the entire highlight.
  float wash(float edge,float level){
   float w=clamp(.65*fwidth(level),.018,.055);
   return smoothstep(edge-w,edge+w,level);
  }
  void main(){
   float x=q.x,z=q.y;
   float drop=min(abs(z+1.76),min(abs(z-.57),abs(z-2.82)));
   float rapids=1.-smoothstep(.08,.48,drop);
   float edge=smoothstep(.54,1.,abs(x));
   float drift=z-t*.57;
   float grain=n(vec2(14.*x+sin(z*5.),drift*8.));
   float brush=n(vec2(x*3.+.8*sin(z*2.),drift*3.+.29*grain));
   float eddy=n(vec2(x*7.+brush,drift*8.));
   float pool=.38+.104*sin(3.7*z)+.28*brush+.108*eddy+.06*grain-.34*edge;
   pool-=.235*(1.-smoothstep(.0,.155,shore));
   // Broad blocks of teal. Darker patches collect beneath the banks.
   vec3 col=vec3(.118,.248,.245);
   col=mix(col,vec3(.159,.335,.322),wash(.222,pool));
   col=mix(col,vec3(.205,.422,.398),wash(.361,pool));
   col=mix(col,vec3(.26,.525,.485),wash(.483,pool));
   col=mix(col,vec3(.332,.619,.548),wash(.618,pool));
   col=mix(col,vec3(.459,.704,.608),wash(.738,pool));
   vec2 stroke=vec2(x+.032*sin(z*4.+x*2.),z+.012*sin(x*6.+z*3.+t));
   float a=dab(stroke*vec2(3.1,4.25)+vec2(2.7,-1.93*t),.82);
   float b=dab(stroke*vec2(5.6,9.)+vec2(.22,-4.18*t),.73);
   col+=.048*a-.027*b;
   // Short mint reflections, interrupted by a handful of warm coloured marks.
   float lit=dab(vec2(p.x*2.48+brush*.17,stroke.y*13.-3.2*t),.34);
   col=mix(col,vec3(.673,.833,.695),lit*.57*wash(.46,pool));
   float froth=dab(vec2(x*5.72,drift*8.3)+vec2(7.8,.22),.84);
   float foam=.37*eddy+.18*grain+.23*brush+.24*rapids+.135*froth;
   col=mix(col,vec3(.694,.859,.756),wash(.75,foam));
   col=mix(col,vec3(.941,.962,.837),wash(.849,foam));
   float rim=1.-smoothstep(.001,.021,abs(shore-.024-.014*grain));
   col=mix(col,vec3(.796,.889,.754),rim*smoothstep(.38,.56,eddy)*.84);
   float flash=dab(vec2(p.x*3.93+sin(z*5.)*.21,stroke.y*17.-3.92*t),.096);
   col=mix(col,vec3(.994,.968,.824),flash*wash(.43,pool)*.86);
   float tail=clamp((abs(z)-4.03)/1.56,0.,1.);
   float bristle=n(vec2(x*7.5,z*2.7))*.52+n(vec2(x*21.,z*6.))*.32+n(vec2(x*66.,z*29.))*.16;
   float veil=tail*(1.04+.71*abs(x))-.99*bristle-.12*cos(12.*x+z*1.7);
   float skips=dab(vec2(x*8.1+z*.86,z*4.9),.38);
   veil-=skips*.22;
   if(veil>.181 || tail>.976)discard;
   col=mix(col,vec3(.965,.994,.959),smoothstep(.004,.84,tail)*.94);

   vec3 ink=sRGBTransferEOTF(vec4(col,1.)).rgb;
   vec3 up=normalize(vec3(.17*(grain-.5),1.,.2*sin(stroke.y*39.-t*2.)));
   float facing=dot(up,beam);
   vec3 litWater=illuminate(ink*(1.+.29*(facing-beam.y)),world,0.,facing,up);
   litWater+=nearby(world,up)*(.045+.36*lit+.125*b);
   gl_FragColor=vec4(litWater,1.);
   #include <colorspace_fragment>
  }`
 })
 scene.add(new T.Mesh(g,mat))
 return t=>{time.value=t}
}
