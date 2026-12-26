import * as T from 'three'
import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js'
import {light,lightGLSL} from '../../src/lighting/light.js'

// Paint in the source mesh's coordinates (millimetres). UV islands identify
// materials only; none of the original flat atlas is shown on the model.
const vertexShader=`
 varying vec3 p,N,world,axis;
 varying float swatch;
 void main(){
  p=position*1000.; N=normal; swatch=uv.x;
  axis=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const fragmentShader=`
 ${lightGLSL}
 varying vec3 p,N,world,axis;
 varying float swatch;
 uniform int detail;
 const float TAU=6.2831853;
 float hash(vec2 q){
  vec3 h=fract(q.xyx*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
 }
 float grain(vec2 q){
  vec2 i=floor(q),f=smoothstep(vec2(.05),vec2(.95),fract(q));
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 // Broad pigment patches, with a broken edge of smaller dabs.
 float dabs(vec2 q){
  q+=.17*grain(q*3.);
  float t=.62*grain(q)+.27*grain(q*2.7)+.11*grain(q*6.);
  return floor(t*7.)/7.-.43;
 }
 vec3 ramp(vec3 a,vec3 b,vec3 c,float t){
  return mix(mix(a,b,clamp(t*2.,0.,1.)),c,clamp(2.*t-1.,0.,1.));
 }
 vec3 oak(float t){
  return ramp(vec3(.225,.115,.145),vec3(.71,.332,.15),vec3(1.,.803,.408),t);
 }
 vec3 iron(float t){
  return ramp(vec3(.095,.108,.151),vec3(.245,.321,.305),vec3(.699,.735,.536),t);
 }
 float line(float d,float size){return 1.-smoothstep(size*.55,size,abs(d));}
 // Coordinates in boards. The grain detours around an occasional knot.
 float timber(vec2 q,float t,bool seams){
  float board=floor(q.x),seed=hash(vec2(board,7.));
  vec2 v=vec2(fract(q.x)-.29-.4*seed,mod(q.y+seed*4.,4.)-2.);
  float k=length(v*vec2(1.,.64));
  float warp=.032*sin(3.8*q.y+17.*seed)+.074*grain(q*vec2(2.,1.8));
  float u=q.x+warp+.105*line(k,.36)*sin(v.x*13.);
  float brush=dabs(vec2(u*3.6,q.y*1.6));
  float fine=grain(vec2(u*22.,q.y*2.7));
  t+=.145*(seed-.5)+.26*brush+.056*(fine-.5);
  t-=.11*smoothstep(.75,.85,grain(vec2(u*10.,q.y*1.3)));
  t+=.085*smoothstep(.74,.83,fine);
  t-=.23*line(k,.108)+.10*line(k-.143,.018);
  if(seams){
   float f=fract(q.x+.012*brush+.007*sin(q.y*5.));
   t+=.18*line(f-.05,.034)-.4*line(min(f,1.-f),.033);
  }
  return t;
 }
 vec3 ripple(vec2 q){
  float edge=max(max(abs(q.x),abs(q.y)),dot(abs(q),vec2(.707)));
  vec2 r=vec2(q.x,q.y+.13*q.x+.036*sin(q.x*6.));
  float ink=dabs(r*vec2(2.8,9.));
  vec3 c=ramp(vec3(.06,.24,.245),vec3(.135,.535,.495),vec3(.63,.897,.767),
    .55+.59*ink-.45*smoothstep(.64,1.,edge));
  float glint=grain(r*vec2(3.,29.))+.24*ink;
  return mix(c,vec3(1.,.977,.782),.9*smoothstep(.72,.85,glint));
 }
 void main(){
  vec3 n=normalize(N);
  float facing=dot(normalize(axis),beam);
  float t=.49+.318*facing;
  vec2 paper=(p.xy+vec2(.71,-.45)*p.z)*.081;
  float brush=dabs(paper);
  t+=.19*brush;
  vec3 c;
  if(detail==1)c=iron(t+.12*brush);
  else if(detail==2)c=oak(t+.135);
  else if(detail==3){
   float twist=fract((p.x+.58*(abs(n.y)>.6?p.z:p.y))*.142);
   c=oak(t+.18-.26*line(twist-.45,.19));
  }else if(detail==4)c=oak(t+.10*sin(p.x*1.3));
  else{
   #if defined(BARREL) || defined(BUCKET_WATER)
    #ifdef BARREL
     float h=p.y/210.,angle=atan(p.z,p.x)/TAU+.5;
     float band=min(abs(p.y-44.),abs(p.y-166.));
     float rad=length(p.xz)/95.;
    #else
     float h=p.y/105.,angle=atan(p.z,p.x)/TAU+.5625;
     float band=abs(p.y-52.5);
     float rad=length(p.xz)/65.;
    #endif
    vec2 st=vec2(angle*16.,h*4.65);
    t+=.139*(h-.5)-.115*line(h,.19);
    if(swatch<.18)c=ripple(p.xz/40.3);
    else if(swatch<.45){
     #ifdef BARREL
      float rim=band/11.;
     #else
      float rim=band/19.8;
     #endif
     float tint=t+.2*dabs(st*vec2(2.,9.))-.12*line(rim-.87,.12);
     tint+=.14*line(rim-.71,.053)+.16*line(rim-1.,.089);
     c=iron(tint);
    }else if(n.y>.9&&rad<.58){
     c=oak(timber(p.xz/29.,t-.16+.12*line(rad-.23,.055),true));
    }else{
     #ifdef BARREL
      t-=.22*line(band,22.);
      t+=.149*line(h-.994,.022);
     #else
      t-=.187*line(band,35.);
      t+=.15*line(h-.985,.041);
     #endif
     if(dot(n.xz,p.xz)<0.)t-=.24;
     c=oak(timber(st,t,true));
    }
   #elif defined(RESOURCE_LUMBER)
    bool upper=p.y>105.;
    float z=upper?(p.z<32.?-26.7:92.4):round((p.z-1.6)/112.)*112.+1.6;
    vec2 end=(p.zy-vec2(z,upper?157.5:52.5))/52.5;
    if(abs(p.x)>309.&&abs(n.x)>.33){
     float seed=hash(vec2(z,sign(p.x)));
     float a=TAU*seed;
     end=mat2(cos(a),-sin(a),sin(a),cos(a))*end;
     float ring=length(end+vec2(.18,-.17))+.14*grain(end*3.+seed);
     float edge=length(end);
     float cut=.81+.12*(seed-.5)+.166*facing+.19*brush-.147*line(fract(ring*(2.9+seed))-.5,.17);
     cut-=.28*line(ring,.24)+.20*smoothstep(.89,1.32,edge);
     cut-=.38*line(end.x+.35*end.y+.24*ring,.035)*step(.32,end.y);
     c=oak(cut);
    }else{
     float edge=max(0.,min(abs(end.x),abs(end.y)));
     t+=.16*line(edge-.89,.109)-.17*line(edge-1.,.07);
     t-=.14*line(abs(p.x)-194.,40.)+.084*line(p.y,26.);
     c=oak(timber(vec2((abs(n.y)>.65?p.z:p.y)/92.+z,p.x/87.),t,false));
    }
   #elif defined(WHEELBARROW)
    if(swatch<.5)c=iron(t-.12+.09*brush+.1*step(swatch,.36));
    else{
     bool side=abs(n.x)>.65;
     bool crosswise=abs(n.z)>.63;
     vec2 plank=vec2(p.y,crosswise?p.x:p.z);
     if(!side&&!crosswise)plank=vec2(p.x,p.z);
     t-=.112*line(p.y,96.)+.135*line(p.y-92.,52.)*line(p.x,94.);
     t+=.14*line(p.y-.22*p.z-155.,6.);
     c=oak(timber(plank/46.+.071,t,true));
    }
   #endif
  }
  gl_FragColor=vec4(illuminate(sRGBTransferEOTF(vec4(c,1.)).rgb,world,0.,facing,normalize(axis)),1.);
  #include <colorspace_fragment>
 }`

// Keep the original stave profile. Gently bow the wide octagonal faces
// between the corners, including the hoop, rim and water boundary.
function roundStaves(mesh,pail){
 const shape=new TessellateModifier(pail?.012:.017,10).modify(mesh.geometry)
 const {position,normal}=shape.attributes
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i),radius=Math.hypot(x,z)
  if(radius<.001)continue
  const side=Math.PI/4
  const a=Math.atan2(z,x)-(pail?0:side/2)
  const offset=a-side*Math.round(a/side)
  const bow=1+.8*(Math.cos(offset)/Math.cos(side/2)-1)*T.MathUtils.smoothstep(radius,.023,.042)
  position.setX(i,x*bow);position.setZ(i,z*bow)
  const nx=normal.getX(i),nz=normal.getZ(i)
  const k=(nx*x+nz*z)*.63/(radius*radius)
  normal.setX(i,nx*.37+k*x);normal.setZ(i,nz*.37+k*z)
 }
 mesh.geometry.dispose()
 mesh.geometry=shape
}

export function paintProp(root,file){
 const materials=new Map()
 function paint(detail){
  if(!materials.has(detail))materials.set(detail,new T.ShaderMaterial({
   vertexShader,fragmentShader,defines:{[file.toUpperCase()]:1},uniforms:{...light,detail:{value:detail}}
  }))
  return materials.get(detail)
 }
 root.traverse(o=>{
  if(!o.isMesh)return
  if(file==='barrel'||file==='bucket_water')roundStaves(o,file==='bucket_water')
  o.material.dispose()
  o.material=paint(0)
 })
 // Place hardware in the same coordinate system as the imported geometry.
 function add(g,id){
  g.scale(.001,.001,.001)
  root.add(new T.Mesh(g,paint(id)))
 }
 function stud(x,y,z,r){
  add(new T.SphereGeometry(r,10,7).translate(x,y,z),2)
 }
 function cord(points,r,id,closed=false){
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),closed,'catmullrom',.32)
  add(new T.TubeGeometry(path,64,r,8,closed),id)
 }
 if(file==='resource_lumber'){
  for(const x of [-194,194])for(const dx of [-9,9]){
   cord([[-167,12],[-165,99],[-87,206],[-73,216],[138,216],[152,206],[170,97],[171,13],[159,-5],[-156,-5]]
    .map(([z,y])=>[x+dx+.021*y,y,z]),9,3,true)
  }
 }else if(file==='bucket_water'){
  cord([[-76,58,0],[-77,94,-7],[-63,132,-13],[-35,152,-18],[0,156,-19],[35,152,-18],[63,132,-13],[77,94,-7],[76,58,0]],3.2,1)
  for(const s of [-1,1])stud(75*s,58,0,7)
  add(new T.CapsuleGeometry(7,46,4,12).rotateZ(Math.PI/2).translate(0,155,-19),4)
 }else if(file==='wheelbarrow'){
  for(const s of [-1,1]){
   for(const y of [54,110,147])stud(s*108.5,y,0,6)
   stud(s*87,70,223,9)
   for(const z of [-170,-181,-192]){
    add(new T.TorusGeometry(21,3.9,6,12).rotateX(-.19).translate(102.7*s,102-.178*z,z),3)
   }
  }
 }else if(file==='barrel'){
  for(let i=0;i<8;i++){
   const a=(i+.5)*Math.PI/4
   for(const y of [44,166])stud(97*Math.cos(a),y,97*Math.sin(a),4.45)
  }
 }
 root.traverse(o=>{if(o.isMesh)o.userData.solidOccluder=true})
}
