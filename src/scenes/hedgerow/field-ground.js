import * as T from 'three'
import {scene,cos,sin} from '../../materials/batches.js'
import {scumble} from '../../environment/grassland.js'
import {verge} from './verge.js'
import {grainGLSL} from '../../materials/grain.js'
import {light,lightGLSL} from '../../lighting/light.js'

const {smoothstep}=T.MathUtils
function soil(rows){
 const beds=rows.map(({x,z,yaw,scale,params:p})=>{
  const w=scale?scale*2.05:p.bushHeight*.97
  return {x,z,c:cos(yaw),s:sin(yaw),a:p?p.hedgeLength*.5:0,b:w}
 })
 return (x,z)=>{
  let cover=0,contact=0
  for(const bed of beds){
   const dx=x-bed.x,dz=z-bed.z
   if(Math.abs(dx)+Math.abs(dz)>2*bed.a+5*bed.b)continue
   const u=Math.max(0,Math.abs(dx*bed.c+dz*bed.s)-bed.a)
   const v=dx*bed.s-dz*bed.c
   const d=Math.sqrt(u*u+v*v)
   cover=Math.max(cover,1-smoothstep(d/bed.b,.125,2.51))
   contact=Math.max(contact,1-smoothstep(d,0,bed.a?bed.b*.93:.82))
  }
  return [cover,contact]
 }
}

const horizon=`
 vec3 horizon(vec3 sky){
  return mix(vec3(.095,.15,.24),mix(vec3(.701,.794,.793),vec3(1.,.77,.58),sky.y),sky.x);
 }`

function skyDome(){
 const mesh=new T.Mesh(new T.SphereGeometry(310,32,18),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{sky:light.sky,beam:light.beam},
  vertexShader:`varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   ${horizon}
   ${grainGLSL}
   varying vec3 ray;
   uniform vec3 sky,beam;
   void main(){
    vec3 d=normalize(ray);
    vec3 blue=mix(vec3(.047,.1,.2),mix(vec3(.119,.409,.604),vec3(.48,.54,.67),sky.y),sky.x);
    float haze=1.-exp(-8.5*max(0.,d.y+.022));
    vec3 col=mix(horizon(sky),blue,haze);
    vec2 uv=d.xy+vec2(d.z*.55,0.);
    float w=.45*brush(uv*vec2(7.,26.))+.33*brush(uv*vec2(40.,153.))+.22*dab(uv*vec2(170.,261.));
    float hazeLine=brush(uv*vec2(6.5,14.5))+w*.33;
    col=mix(col,horizon(sky),smoothstep(.55,.911,hazeLine)*.42*sky.x*exp(-4.*abs(d.y-.12)));
    col+=vec3(.9,.84,.65)*(.08*(w-.5)+.29*pow(max(0.,dot(d,beam)),9.))*sky.x;
    gl_FragColor=vec4(col,1.);
   }`
 }))
 mesh.renderOrder=-1
 scene.add(mesh)
 return mesh
}

function coordinates(low,high,step){
 const result=[]
 for(let d=1;d<290;d=d/.865+1)result.unshift(low-d)
 for(let d=low;d<=high;d+=step)result.push(d)
 for(let d=1;d<300;d=d/.865+1)result.push(high+d)
 return result
}

export function fieldGround(rows,floorY,trail){
 const sky=skyDome(),cover=soil(rows)
 const pos=[],details=[],indices=[]
 const cols=coordinates(-18,18,.45),lines=coordinates(-19,106,.61)
 for(const z of lines)for(const x of cols){
  const i=pos.length/3
  pos.push(x,floorY(x,z),z)
  details.push(x-trail(z),...cover(x,z))
  if(x===cols[0]||z===lines[0])continue
  const a=i-cols.length
  indices.push(a-1,i-1,a,a,i-1,i)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('field',new T.Float32BufferAttribute(details,3))
 g.setIndex(indices);g.computeVertexNormals()
 const paint=scumble(true,false)
 paint.anisotropy=8
 const mat=new T.ShaderMaterial({
  uniforms:{...light,paintAtlas:{value:paint}},
  vertexShader:`
   attribute vec3 field;
   varying vec3 bed;
   varying vec3 world,axis;
   void main(){
    world=position;bed=field;axis=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${grainGLSL}
   ${horizon}
   uniform sampler2D paintAtlas;
   varying vec3 bed;
   varying vec3 world,axis;
   float stroke(vec2 uv){return texture2D(paintAtlas,uv).r-.5;}
   void main(){
    vec2 p=world.xz;
    float d=distance(cameraPosition,world);
    float f=dot(normalize(axis),beam);
    float shadow=shadowAt(world+.028*axis);
    float sun=(1.-shadow)*(.18+.82*smoothstep(-.25,1.,f));
    vec2 uv=p+vec2(.12*world.y,.31*world.y+.8*sin(.1*p.x+.06*p.y));
    float sweep=stroke(uv*vec2(.025,.066))+.65*stroke(uv*vec2(.061,.1));
    float flecks=stroke(p*.53)+.72*stroke(p*2.21);
    float grain=sweep+.66*flecks;
    float stain=brush(uv*vec2(.16,.42));
    float sward=brush(uv*vec2(.047,.19)+.3*stain);
    float bristle=dab(p*vec2(11.,18.))-.5;
    float chip=brush(p*vec2(5.,7.))-.5;
    float stripe=sin(.83*uv.y+.44*sin(uv.x*.23)+1.33*stain);
    float shade=.68*sward+.32*stain+.05*stripe+.24*grain;
    float path=abs(bed.x)+.37*(brush(p*vec2(2.71,1.25))-.5)+.48*grain+.17*chip;
    float bank=1.-smoothstep(.51,1.37,path);
    float root=clamp(bed.y+.56*grain+.21*(stain-.5),0.,1.);
    float green=max(root,.85*smoothstep(.62,.77,shade+.08*chip)+.64*bank);
    vec3 wheat=mix(vec3(.665,.422,.221),vec3(1.,.78,.368),smoothstep(.09,.71,shade));
    wheat+=vec3(.24,.21,.097)*sweep;
    vec3 grass=mix(vec3(.21,.243,.149),vec3(.775,.756,.348),smoothstep(.05,1.,.18+.59*stain+.75*grain+.37*chip));
    vec3 pigment=mix(wheat,grass,smoothstep(.074,.91,green));
    pigment*=1.-.32*root*root-.39*bed.z;
    float crust=clamp(stain+.67*grain+.39*chip+.093*bristle,0.,1.);
    float scuff=mix(crust,floor(crust*5.)*.2,.42);
    vec3 earth=mix(vec3(.364,.283,.203),vec3(.993,.832,.611),smoothstep(.056,.775,scuff));
    earth+=.081*bristle+.094*chip;
    float tread=1.-smoothstep(.21,.56,path+.3*(stain-.5));
    pigment=mix(pigment,earth,tread);
    pigment+=.16*grain+.086*flecks+.055*chip;
    vec3 cool=pigment*vec3(.42,.528,.701)+vec3(.032,.037,.064);
    vec3 col=wash(mix(cool,pigment,.084+.94*sun),sun,0.);
    col=mix(col,horizon(sky),.132*smoothstep(14.,120.,d)+.868*smoothstep(110.,236.,d));
    gl_FragColor=vec4(col,1.);
   }`
 })
 scene.add(new T.Mesh(g,mat))
 const grass=verge(floorY,trail,cover)
 return eye=>{
  sky.position.copy(eye.position)
  grass(eye)
 }
}
