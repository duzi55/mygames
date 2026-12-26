import * as T from 'three'
import {V,C,scene,palette,TAU,sin,cos,sat} from '../materials/batches.js'
import {renderMarks} from '../materials/brush.js'
import {gust,wind} from './wind.js'

// Cross-sections of one wind-swept bank. Warm edges trail off into fine strands.
const profile=x=>Math.exp(-x*x)
function section(u){
 const top=.69*profile((u+.23)*4.13)+.41*profile((u-.16)*5.26)+.179*profile((u+.61)*6.6)+.14*profile((u-.46)*7.23)
 const h=.059*(1-u*u)+top*.52
 const bottom=-.096+.067*Math.sin(4*u-.12)+.107*u*u
 return [u*1.69,bottom+h,.053*sin(u*6),h,.56*(1-u*u)*(.87+.23*cos(5*u))]
}
const lobes=Array.from({length:19},(_,i)=>{
 const [x,y,z,h,d]=section((i-9)/9.5)
 return [x,y,z,.19,h+.015,d]
})
export function cirrus(brush,seed=21973){
 let state=seed
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const colors=palette('729caa 93b7c2 aecbd1 c6dce0 dce9e6 f5eedb ffeac2 fff9e7')
 const anchors=[],ink=[],direction=[],shape=[],axes=[]
 function stroke(x,y,z,l,w,a,t,normal=[0,.8,.2]){
  anchors.push(x,y,z);ink.push(...colors(t))
  axes.push(...normal)
  direction.push(1,0,0,0)
  shape.push(l,w,a,Math.floor(random()*16))
 }
 for(let i=0;i<3100;i++){
  const u=random()*2-1,[x,y,z,h,d]=section(u)
  const a=i*2.39996,b=sin(a),f=cos(a),k=.84+random()*.19
  const yy=y+h*b*k,zz=z+d*f*k
  const tint=.437+.115*b+.12*yy+.064*cos(9*u+3*b+zz*7)+.075*(random()-.5)
  const [,y1,z1,h1,d1]=section(u+.01)
  const slope=((y1-y+(h1-h)*b)*b+(z1-z+(d1-d)*f)*f)/.0169
  const width=(.06+.083*random())*(1-.74*u*u)
  stroke(x,yy,zz,.163+.214*random(),width,.22*(random()-.5)-.16*u*Math.max(0,b),Math.round(tint*11)/11,[-slope,b,f])
 }
 for(const [x,y,z,width,curve,t] of [[.94,.094,-.045,.59,-.075,.52],[-1.43,-.135,.1,.64,.022,.47],[.54,-.172,.21,1.02,.035,.31],[1.63,-.028,.10,.62,.041,.47],[-.14,.01,.339,.72,.042,.60]]){
  for(let i=0;i<108;i++){
   const u=random()*2-1
   stroke(x+u*width,y+curve*u+.019*cos(3*u)+.028*(random()-.5),z+.05*random(),.08+.17*random(),.013+.041*(1-u*u),curve-.075*sin(3*u),t+.14*random())
  }
 }
 const body=renderMarks(anchors,ink,direction,shape,brush)
 body.geometry.setAttribute('cloudNormal',new T.InstancedBufferAttribute(new Float32Array(axes),3))
 const draft=body.userData.draft
 const normals=new Float32Array(draft.instanceCount*3)
 for(let i=0;i<draft.instanceCount;i++)normals.set(axes.slice(18*i,18*i+3),3*i)
 draft.setAttribute('cloudNormal',new T.InstancedBufferAttribute(normals,3))
 body.material.defines.LIT_CLOUD=1
 body.userData.fixed=false
 body.name='流云'
 return body
}

// Swept ribbons and two-colour leaves are world geometry, just below the cloud.
function streamers(){
 const strips=3,steps=24
 const pos=new T.BufferAttribute(new Float32Array((strips*(steps+1)*2+4*6)*3),3)
 const col=[],ids=[]
 for(let j=0;j<strips;j++){
  const c=C([0xf7d693,0xa2c6c7,0x91b6b4][j])
  for(let i=0;i<=steps;i++){
   const k=2*(j*(steps+1)+i)
   col.push(...c,...c)
   if(i)ids.push(k-2,k-1,k,k,k-1,k+1)
  }
 }
 for(let j=0;j<4;j++){
  const k=col.length/3,c=C([0xe78531,0xb6bf5d,0xc85527,0xf9ba51][j])
  ids.push(k,k+1,k+2,k+3,k+4,k+5)
  col.push(...c,...c,...c);c.multiplyScalar(.59);col.push(...c,...c,...c)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',pos);g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ids)
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false})
 const mesh=new T.Mesh(g,mat)
 mesh.frustumCulled=false;scene.add(mesh)
 return (center,t,power,size)=>{
  mesh.scale.setScalar(size)
  mesh.position.copy(center)
  mesh.visible=power>.001
  if(!mesh.visible)return
  mat.opacity=Math.min(.95,power*1.6)
  let k=0
  for(let j=0;j<strips;j++){
   const phase=(t*.41+j*.323)%1
   for(let i=0;i<=steps;i++){
    const u=i/steps,v=phase+u*.44
    const x=-1.77+2.60*v
    const y=-.274-j*.102-.161*v+.163*cos(v*6.28+j*.69)
    const z=.135*sin(6*v+j*2)+j*.086
    const w=.026*sin(phase*Math.PI)*sin(u*Math.PI)
    pos.setXYZ(k++,x,y+w,z-w);pos.setXYZ(k++,x,y-w,z+w)
   }
  }
  for(let j=0;j<4;j++){
   const s=(t*.31+j*.253)%1,a=s*TAU+j*4
   const x=-1.16+2.7*s,y=-.35-.42*s+.146*sin(a),z=.20+.29*cos(a)
   const w=(.108+.021*sin(j))*sin(Math.PI*s)
   const dx=w*cos(a*.72),dy=.58*w*sin(a*.72)
   const A=[x-dx,y-dy,z-w*.24],B=[x+dx,y+dy,z+w*.24]
   for(const side of [-1,1]){
    pos.setXYZ(k++,...A);pos.setXYZ(k++,...B)
    pos.setXYZ(k++,x-.21*dx-dy*.61*side,y+dx*.42*side,z+side*w*.4*sin(a))
   }
  }
  pos.needsUpdate=true
 }
}

const scaleByMode={forest:1.14,camp:.89,trees:.75,meadow:.83}
const defaults={forest:[-.05,10.53,-4.6],camp:[.096,5.76,-.78],trees:[.29,5.88,.4],meadow:[-2.16,3.63,-2.54]}
const memory=new Map()
const key=mode=>'creek.cloud.v1.'+mode
function parked(mode){
 if(memory.has(mode))return memory.get(mode)
 try{
  const a=JSON.parse(localStorage.getItem(key(mode)))
  if(Array.isArray(a)&&a.length===6&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<40))return a
 }catch{}
}

export function cloudControl(canvas,camera,bounds,request){
 let body,ribbons,grab=null,mode,velocity=0,travel=0,amp=0
 const center=V(),target=V(),projected=V(),ray=new T.Raycaster(),uv=new T.Vector2()
 const pixels=()=>innerHeight*camera.zoom/(camera.top-camera.bottom)
 function home(){
  center.fromArray(defaults[mode]);target.copy(center);target.y-=1.28
  velocity=0
 }
 function save(){
  const a=[...center,...target]
  memory.set(mode,a)
  try{localStorage.setItem(key(mode),JSON.stringify(a))}catch{}
 }
 function attach(value,brush){
  mode=value;grab=null;velocity=0
  if(!mode){gust.value.fill(0);canvas.style.cursor='';return}
  body=cirrus(brush);ribbons=streamers()
  const a=parked(mode)
  if(a){center.fromArray(a);target.fromArray(a,3)}else home()
  body.position.copy(center)
  body.scale.setScalar(scaleByMode[mode])
 }
 function screen(p){
  projected.copy(p).project(camera)
  return [(1+projected.x)*innerWidth*.5,(1-projected.y)*innerHeight*.5]
 }
 function hit(e){
  if(!mode)return false
  const scale=pixels(),pad=(e.pointerType==='touch'?14:5)/scale
  // Project the ellipsoids instead of accepting the entire enclosing rectangle.
  const m=camera.matrixWorldInverse.elements
  return lobes.some(([x,y,z,a,b,c])=>{
   const [px,py]=screen(V(x,y,z).multiply(body.scale).add(body.position))
   const rx=Math.hypot(a*m[0],c*m[8])*scaleByMode[mode]+pad+.045,ry=Math.hypot(a*m[1],b*m[5],c*m[9])*scaleByMode[mode]+pad+.05
   return ((px-e.clientX)/(scale*rx))**2+((py-e.clientY)/(scale*ry))**2<1
  })
 }
 // Pick the foremost terrain or canopy under the cursor. Offsetting the cloud
 // towards the eye along that same ray gives clearance without a snap on release.
 function place(x,y){
  uv.set(2*x/innerWidth-1,1-2*y/innerHeight)
  ray.setFromCamera(uv,camera)
  const {origin:o,direction:d}=ray.ray
  let best=Infinity,fallback=Infinity,nearby=0
  for(const cell of bounds.values()){
   const dx=cell.x-o.x,dz=cell.z-o.z
   const flat=dx*d.x+dz*d.z
   const h=T.MathUtils.clamp(o.y+d.y*flat/(1-d.y*d.y),cell.lo,cell.hi)
   const dist=flat+(h-o.y)*d.y
   const diff=dx*dx+dz*dz+(h-o.y)**2-dist*dist
   if(diff<.13)best=Math.min(best,dist)
   if(diff<fallback){fallback=diff;nearby=dist}
  }
  if(!Number.isFinite(best))best=T.MathUtils.lerp(nearby,22,sat((Math.sqrt(fallback)-.35)/1.9))
  ray.ray.at(best,target)
  ray.ray.at(best-Math.max(1.15,Math.min(2.8,.89/-d.y)),center)
  if(center.y<.6)center.addScaledVector(d,-Math.min(4,(.6-center.y)/-d.y))
  if(fallback>1.4){target.copy(center);target.y-=1.2}
  body.position.copy(center)
 }
 function down(e){
  if(grab||e.button!==0||!hit(e))return false
  const [x,y]=screen(center)
  grab={id:e.pointerId,dx:x-e.clientX,dy:y-e.clientY,startX:e.clientX,startY:e.clientY,moved:false}
  canvas.style.cursor='grabbing'
  request()
  return true
 }
 function move(e){
  if(!grab){
   if(!e.buttons)canvas.style.cursor=hit(e)?'grab':''
   return false
  }
  if(e.pointerId!==grab.id)return true
  if(Math.hypot(e.clientX-grab.startX,e.clientY-grab.startY)>2)grab.moved=true
  if(grab.moved){
   const x=T.MathUtils.clamp(e.clientX+grab.dx,15,innerWidth-15)
   const y=T.MathUtils.clamp(e.clientY+grab.dy,15,innerHeight-15)
   place(x,y);velocity=1
  }
  request();return true
 }
 function up(e){
  if(!grab||e.pointerId!==grab.id)return false
  if(e.type==='pointerup')move(e)
  if(grab.moved)save()
  else velocity=1
  grab=null;canvas.style.cursor='';request()
  return true
 }
 function update(t,dt,paused){
  if(!mode)return
  if(!paused){velocity*=Math.exp(-dt*2.7);travel+=dt*(.47+1.53*wind.value+velocity)}
  const power=Math.sqrt(wind.value)
  amp=power*(1.21+.37*sin(2.47*t)+.28*sin(4.03*t+.7))+.57*velocity
  gust.value.set([target.x,target.y,target.z,amp])
  body.position.copy(center)
  body.position.y+=.035*sin(1.14*t)
  body.scale.set(1+.021*cos(1.32*t),1+.035*sin(1.52*t),1-.019*cos(1.32*t)).multiplyScalar(scaleByMode[mode])
  ribbons(body.position,travel,power+.55*velocity,scaleByMode[mode])
 }
 return {attach,down,move,up,update,get held(){return !!grab},reset(){if(!mode)return;home();save();request()}}
}
