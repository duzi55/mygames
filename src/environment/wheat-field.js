import * as T from 'three'
import {scene,r,resetSeed,TAU} from '../materials/batches.js'
import {breeze} from './wind.js'
import {light} from '../lighting/light.js'
import {grainStands} from './grain-stands.js'
import {earBatch,earForms,meadowPaint} from './golden-ears.js'

const {sin,cos,min,max,floor,exp,abs}=Math
const {smoothstep:smooth}=T.MathUtils

// Clumps and their continuous underpainting share one metrical wind field.
// The rank on a shoot is permanent. As its projected size falls it sinks
// into the wash below it, without changing orientation or the field's colour.
// The CPU visibility cut must be beyond the shader's last faded root.
const lastStem=16,lastFold=40
const vertex=`
 ${breeze}
 uniform float reach;
 attribute vec4 paint;
 #ifdef SHOOTS
  attribute vec4 root,growth;
 #endif
 varying vec4 mark;
 varying float maturity;
 varying vec3 world,rest,axis;
 void main(){
  mark=paint;
  #ifdef SHOOTS
   maturity=smoothstep(.21,.83,root.w);
   float d=distance(cameraPosition,root.xyz)/reach;
   bool folded=growth.w>1.;
   float end=folded?min(${lastFold}.,9.+8.95*inversesqrt(growth.w-.99)):min(${lastStem}.,2.72+4.1*inversesqrt(growth.w+.01));
   float fade=1.-smoothstep(.68*end,end,d);
   mat2 turn=mat2(growth.x,growth.y,-growth.y,growth.x);
   // Narrow the blades within reach. The middle-distance folds can
   // only spread out once neighbouring stalks cover their lower edge.
   // Reduce stalk count continuously, widening the surviving
   // ribbons just enough to retain coverage at the same pixel size.
   float fill=smoothstep(3.9,10.7,d);
   float spread=folded?mix(.31,1.,smoothstep(3.4,12.,d)):1.+.22*fill;
   vec2 local=turn*position.xz*5.75*mix(.51,1.,maturity)*spread;
   float t=position.y/.21;
   // Keep a shorter tier between the full heads at walking height.
   // It also carries the intersecting cut edges seen from overhead.
   if(folded)fade*=.853+.147*smoothstep(2.2,7.,d);
   // The last silhouettes merge laterally with the crop below them.
   // Leave only short, broken crests along the brow of a hill.
   float h=root.w*t*sqrt(fade)*(folded?1.-.69*smoothstep(10.,35.,d):1.);
   float lean=t*(.53+.47*t);
   local+=vec2(growth.z*lean,(.053*sin(root.x*5.+root.z*7.)+.045*growth.y)*t*t);
   float span=folded?sqrt(fade)*(1.+.44*smoothstep(11.,32.,d)):fade;
   world=root.xyz+vec3(local.x*span,h,local.y*span);
   rest=vec3(world.x/5.75,position.y*fade,world.z/5.75);
   vec2 n=turn*normal.xz;
   axis=vec3(n.x,normal.y,n.y);
   mark.x*=fade;
   mark.w+=.132*sin(dot(root.xz,vec2(3.68,5.9)))+.084*growth.x;
  #else
   world=position;axis=mix(normal*sign(normal.y),vec3(0.,1.,0.),.76);
   float dist=distance(position,cameraPosition)/reach;
   float distanceFade=smoothstep(7.,15.,dist);
   maturity=smoothstep(.24,.88,mark.z);
   // Let the far paint show through the thinning tips. A full-height
   // opaque shell here looks like a raised slab viewed down the slope.
   world.y+=.083*mark.z*mark.x*distanceFade-.89*smoothstep(12.,22.,dist);
   mark.z=0.;
   mark.x=mix(mark.x,.682+.092*distanceFade,.84*maturity);
   mark.y+=.04*distanceFade;
   rest=vec3(world.x/5.75,mark.x*.209,world.z/5.75);
  #endif
  float gust=currentAt(vec3(world.x,0.,world.z));
  world+=vec3(.26,-.029,.09)*windPower*gust*mark.x*mark.x*mix(.35,1.,maturity);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`

// The verge study used loose, overlapping fans, with a smaller quantity of
// wisps sown independently along the cut. Keep stalk and ear on one curve.
const patterns=7
function seedHead(form){
 const plants=earBatch(null),{fan,ear,ribbon}=earForms(plants,true)
 const pitch=r(-1.37,1.37),glow=r(-.34,.36)
 // An intermediate sheaf carries the silhouette between individual
 // ears and the continuous lower canopy. Its three intersecting folds
 // have a common root; none of the vertices follow the viewing direction.
 // Along a grass ditch and behind the outside row of full stems, use
 // open sheaves. Each blade tapers separately with air down to its root.
 if(form>=2*patterns+6){
  for(let i=0;i<5;i++){
   const a=pitch+i*2.38,h=r(.132,.222)
   const dx=r(.009,.028)*cos(a),dz=r(.009,.028)*sin(a),w=r(.00202,.00394)
   ribbon(t=>[dx*t,h*t,dz*t*t,t],t=>w*(.55+.97*t)*(1-t**2.26),a+1.4,2,r(-.058,.041))
  }
  return plants.geometry()
 }
 if(form>=2*patterns+3){
  for(let i=0;i<3;i++){
   const a=pitch+i*2.13,reach=r(.013,.026)
   const dx=reach*cos(a),dz=reach*sin(a),w=r(.013,.024)
   const h=r(.158,.202),tone=r(-.062,.037)
   const base=plants.point([0,0,0],0,tone)
   const side=(t,v)=>plants.point([dx*t*t-v*w*sin(a),h*t,dz*t*t+v*w*cos(a)],t,tone)
   const p=side(.49,-.91),q=side(.54,.86)
   const tip=side(.974,-.94),low=side(.608,-.39),high=side(r(.85,1.08),.12),cut=side(.675,.36),rim=side(.929,1.16)
   plants.triangle(base,p,q)
   plants.quad(p,q,low,cut)
   plants.triangle(tip,p,low)
   plants.triangle(high,low,cut)
   plants.triangle(rim,cut,q)
  }
  return plants.geometry()
 }
 if(form>=2*patterns){
  const h=r(.129,.218),dx=r(-.019,.018),dz=r(-.024,.016),w=r(.00032,.00093)
  ribbon(t=>[dx*t*t,h*t,dz*t*t,t],t=>w*(1-t**3.7),pitch,5,r(-.073,.058))
  if(form===2*patterns+2)ear(0,0,h+.023,dx,dz,r(.045,.124),pitch)
  return plants.geometry()
 }
 const count=5+form%4
 for(let i=0;i<count;i++){
  const u=i/(count-1)*2-1,dx=u*.017*cos(pitch),dz=u*.017*sin(pitch)
  const h=.21*r(.88,1.095)*(1-.064*Math.abs(u))
  const lean=dx*.73+r(-.013,.013),out=dz*.82+r(-.01,.01)
  fan(dx,dz,h,lean,out,r(.00165,.0039),pitch+r(-1,1),glow+r(-.125,.125),r(-.046,.046))
  if(i===2&&form>=patterns)ear(dx,dz,h+r(.012,.039),lean,out,r(.06,.153),pitch)
 }
 return plants.geometry()
}

// The underpainting and broad folds need cover on every side of a
// drain, including short notches where the next plant is already in turf.
// A half-metre chamfer distance field keeps that choice independent of
// the camera, without tracing the banks again for each incoming stalk.
function cropInterior([left,start,right,end],sown){
 const nx=Math.ceil((right-left)*2)+1,nz=Math.ceil((end-start)*2)+1
 const dist=new Float32Array(nx*nz),diagonal=.5*Math.SQRT2
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const n=j*nx+i
  if(!i||!j||i===nx-1||j===nz-1)continue
  const growth=sown(left+i*.5,start+j*.5)
  dist[n]=min(2.55*smooth(growth,.68,.985),dist[n-1]+.5,dist[n-nx]+.5,
   min(dist[n-nx-1],dist[n-nx+1])+diagonal)
 }
 for(let j=nz-2;j>0;j--)for(let i=nx-2;i>0;i--){
  const n=j*nx+i
  dist[n]=min(dist[n],dist[n+1]+.5,dist[n+nx]+.5,min(dist[n+nx-1],dist[n+nx+1])+diagonal)
 }
 return (x,z)=>{
  const u=2*(x-left),v=2*(z-start),i=floor(u),j=floor(v)
  if(i<0||j<0||i>=nx-1||j>=nz-1)return 0
  const n=j*nx+i,a=u-i,b=v-j
  return (1-b)*((1-a)*dist[n]+a*dist[n+1])+b*((1-a)*dist[n+nx]+a*dist[n+nx+1])
 }
}

// Seed a whole field, including the ground beyond the bend. The same
// height and coverage functions drive all three scales. A tile has no
// camera-dependent random state, so returning to it recreates every root.
export function wheatField(ground,trail,lane,{seed,sowing,earHeight},sown=()=>1,lodging=()=>0,outerFloor){
 const coat=meadowPaint(earHeight,true)
 coat.vertexShader=vertex
 const {slopeInk,soilBounds}=ground.mesh.material.uniforms
 Object.assign(coat.uniforms,{slopeInk,soilBounds,reach:{value:1}})
 const stalks=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:coat.uniforms,defines:{...coat.defines,SHOOTS:1},
  vertexShader:vertex,fragmentShader:coat.fragmentShader
 })
 resetSeed(seed)
 const templates=Array.from({length:2*patterns+8},(_,i)=>seedHead(i))
 const size=5.43*earHeight
 const [left,start,right,end]=ground.bounds
 const inside=cropInterior(ground.bounds,sown)
 // Tabulate the uneven cut once. Without the extra margin at turns a
 // rectangular band would run through the inside of each footpath bend.
 function edge(z,side,slope){
  const turn=.123*sin(2.317*z+1.07*side)+.047*cos(3.66*z+side)+.03*cos(7.26*z)
  const lobe=.162*sin(1.16*z+side)+.118*cos(1.93*z-.92*side)
  const pocket=side>0?.66*exp(-(((z-107.63)/1.15)**2))-.19*exp(-(((z-105.88)/.79)**2)):.34*exp(-(((z-106.51)/1.33)**2))
  const verge=side>0?.313*smooth(z,105.9,107.51)*(1-smooth(z,108,110.38)):.589*exp(-(((z-106.86)/1.39)**2))
  return (1.053+turn)*Math.sqrt(1+slope*slope)+lobe+pocket+verge
 }
 const cut=Array.from({length:Math.ceil((end-start)*16)+2},(_,j)=>{
  const z=start+j/16,slope=(trail(z+.26)-trail(z-.26))/.52
  return [trail(z),edge(z,-1,slope),edge(z,1,slope)]
 })
 function margin(x,z){
  const u=(z-start)*16,j=floor(u),t=u-j,a=cut[j],b=cut[j+1]
  const d=x-(a[0]*(1-t)+b[0]*t),i=d>0?2:1
  return abs(d)-(a[i]*(1-t)+b[i]*t)
 }
 function height(x,z,d){
  const t=smooth(d,-.07,.58)
  const swell=.062*cos(2.94*x+1.56*z)+.046*sin(5.87*x+3.64*z)+.025*sin(13.2*x+5*z)
  const wave=.086*sin(1.55*x-2.24*z)+.073*cos(3.29*z+1.21*x)
  const side=x>cut[floor((z-start)*16)][0]?1:-1
  const shoulder=(side>0?.21*exp(-(((z-105.91)/.94)**2)):.15*exp(-(((z-107.84)/1.08)**2)))+.123*sin(1.11*z+side)*exp(-d*d)+.096*cos(x*.91-z*1.52)*cos(z*.974)
  const growth=.8+.2*smooth(z+.93*cos(x*.68),54,102)
    -(side<0?.186*exp(-(((z-107.16)/1.35)**2))*exp(-d*d):0)
  return size*growth*(1-.31*lodging(x,z))*(1+shoulder+swell+wave)*(.854+.146*t)
 }

 // At long range the earth carries the colour of the stand. Receive
 // sunlight at ear height there, above the field's own shadow proxy.
 // Neighbouring trees and buildings still shade the ripe grain.
 const {material,geometry}=ground.mesh
 const pos=geometry.attributes.position,levels=new Float32Array(pos.count)
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),d=margin(x,z)
  levels[i]=sown(x,z)*height(x,z,d)*smooth(d,-.31,.38)*smooth(inside(x,z),.12,1.29)
 }
 geometry.setAttribute('cropLevel',new T.BufferAttribute(levels,1))
 material.defines.WHEAT_FLOOR=1

 // One continuous canopy in real relief, with no camera-facing sides. It
 // catches the lower strokes between stems and casts onto the route. Its
 // faintest margins sit below the soil to avoid a cut edge or a floating lip.
 const shelves=[]
 const step=.5
 for(let z0=start;z0<end;z0+=16)for(let x0=left;x0<right;x0+=16){
  const layer=earBatch(coat),amount=[]
  const nx=Math.round(Math.min(16,right-x0)/step),nz=Math.round(Math.min(16,end-z0)/step)
  let visible=false
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const x=x0+i*step,z=z0+j*step,d=margin(x,z)
   // Pull the wash back behind the outer ears. No exposed raised
   // triangles across the drainage cut, even on a diagonal approach.
   const cover=smooth(inside(x,z)+.137*sin(2.9*x+1.56*z),.92,2.36)*smooth(d,.29,.96)
   const h=cover*height(x,z,d)
   const k=.413+.046*sin(11*x+7.4*z)+.046*sin(12.1*x-5.31*z)
   const y=ground.heightAt(x,z)+h*k-.034-.35*(1-cover)
   const n=layer.point([x-.086*h,y,z],k*cover,0,h,.18*sin(x*.89-z*2.76))
   amount.push(cover)
   if(i&&j&&(cover||amount[n-1]||amount[n-nx-1]||amount[n-nx-2])){
    layer.quad(n-nx-2,n-nx-1,n-1,n)
    visible=true
   }
  }
  if(!visible)continue
  const field=new T.Mesh(layer.geometry(),coat)
  field.geometry.computeBoundingBox()
  shelves.push(field)
  field.name='连片穗层'
  field.userData.solidOccluder=true
  scene.add(field)
 }

 function grow(x0,z0,folded){
  let state=(seed^Math.imul(x0,24756939)^Math.imul(z0,19349663)^(folded?0x3f0987:0))>>>0
  const random=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
  const data=[]
  function scatter(n,fringe){
   const side=Math.round(Math.sqrt(n*sowing))
   for(let j=0;j<side*side;j++){
    // A jittered planting grid keeps the colour continuous when
    // looking straight down. The independent loose edge has no rows.
    const x=x0+block*(fringe?random():(j%side+random())/side)
    const z=z0+block*(fringe?random():(floor(j/side)+random())/side)
    const d=margin(x,z)
    if(fringe?d<-.28||d>.24:d<-.075)continue
    if(folded&&d<.236)continue
    const cover=sown(x,z)
    if(cover<=random()||cover<.134)continue
    if(d<.28&&lane.clearance(x,z)<random(.045,.23))continue
    if(!fringe&&!folded&&random()>.736+.169*(1-smooth(d,.53,2.5))+.091*(1-smooth(d,.04,.74)))continue
    const y=ground.heightAt(x,z)
    if(y===null)continue
    const shoulder=smooth(cover,.13,.93)
    const h=height(x,z,d)*random(.899,1.08)*(fringe?random(.39,1.054):1)*(.34+.29*cover+.37*shoulder)
    const a=random(0,TAU)
    const form=folded?2*patterns+3+j%3:fringe?2*patterns+(j%15===0?2:j%2):floor(random()*patterns)+(random()<.395?patterns:0)
    const bend=max(-.527*h,h*(-.205-.261*lodging(x,z)+.055*sin(4.32*x)+.068*cos(1.38*x)+.112*sin(x*5.53+z*2.93)+.096*sin(7.59*z)+random(-.139,.125)))
    const rank=random()
    const limit=folded?min(lastFold,9.01+8.95/Math.sqrt(rank+.01)):min(lastStem,2.73+4.1/Math.sqrt(rank+.01))
    // No broad silhouette on an exposed cut. Keep the full stem
    // distribution here, including localised breaks at field drains.
    // Perform the test after the last draw from the seeded sequence.
    const outer=folded&&(inside(x,z)<1.06+.61*rank||cover<.921||d<.57+.21*rank)
    // At a grass bank the last few isolated culms and torn
    // leaves grow in between the herbs. Vary their lean and bury
    // their heels, leaving no blunt ends standing above the turf.
    let shape=outer?2*patterns+6+j%2:form
    if(!folded&&!fringe&&shoulder<1&&rank>.76*shoulder*shoulder){
     shape=2*patterns+(j%8===0?2:j%2)
    }
    const rootY=y-.042
    const drift=bend+h*(1-shoulder)*sin(a)*.37
    data.push(x,rootY,z,h,cos(a),sin(a),drift,rank+(folded?1:0),shape,limit*limit)
   }
  }
  scatter(block*block*(folded?8.45:56),false)
  if(!folded&&abs(margin(x0+block/2,z0+block/2))<block*2.5)scatter(block*block*137,true)
  return new Float32Array(data)
 }
 const update=activeShoots(templates,stalks,grow,ground)
 const stands=grainStands(ground,{seed,size,margin,height,sown,outerFloor})
 return eye=>{
  // Use a bounded projected size. The budget follows the lens and
  // resolution, never an input event, camera velocity or an idle timer.
  const focal=.5*T.MathUtils.clamp(light.canvasHeight.value,510,1250)*eye.projectionMatrix.elements[5]
  const reach=T.MathUtils.clamp(Math.sqrt(focal/672),.793,1.34)
  coat.uniforms.reach.value=reach
  for(const m of shelves)m.visible=m.geometry.boundingBox.distanceToPoint(eye.position)<25*reach
  update(eye,reach)
  stands(eye,focal,reach)
 }
}

const block=4
// Keep only a moving window of CPU cells. The permanent seed fixes their
// contents. Upload tightly packed instance ranges, with no further work
// while only the wind or sun changes.
function activeShoots(templates,material,grow,ground){
 const cache=new Map(),batches=templates.map(()=>[])
 function page(i){
  const shape=templates[i],g=new T.InstancedBufferGeometry()
  g.index=shape.index
  for(const name of ['position','normal','paint'])g.setAttribute(name,shape.attributes[name])
  for(const name of ['root','growth']){
   const a=new T.InstancedBufferAttribute(new Float32Array(capacity(i)*4),4)
   g.setAttribute(name,a.setUsage(T.DynamicDrawUsage))
  }
  const mesh=new T.Mesh(g,material)
  mesh.name=i>=patterns*2+3?'折面麦丛':i>=patterns*2?'垄边散穗':i>=patterns?'有穗麦秆':'折叶麦秆'
  mesh.frustumCulled=false
  mesh.renderOrder=i>=2*patterns+3?-1:-2
  g.instanceCount=0
  parent.add(mesh)
  batches[i].push(mesh)
  return mesh
 }
 const capacity=i=>i>=patterns*2+3?4096:1024
 const parent=new T.Group()
 parent.renderOrder=-1
 scene.add(parent)
 const frustum=new T.Frustum(),previous=new T.Matrix4(),view=new T.Matrix4(),sphere=new T.Sphere()
 const [x0,z0,x1,z1]=ground.bounds
 const tiles=[],near=[]
 for(let x=x0;x<x1;x+=block)for(let z=z0;z<z1;z+=block){
  const box=new T.Box3()
  for(let i=0;i<=block;i++)for(let j=0;j<=block;j++){
   box.expandByPoint(sphere.center.set(x+i,ground.heightAt(x+i,z+j),z+j))
  }
  box.expandByScalar(2.25)
  tiles.push({x,z,box})
 }
 let frame=0,previousReach=0
 return (camera,reach)=>{
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(view.equals(previous)&&reach===previousReach)return
  previousReach=reach
  previous.copy(view)
  frustum.setFromProjectionMatrix(view)
  frame++
  for(const list of batches)for(const mesh of list)mesh.geometry.instanceCount=0
  const pos=camera.position
  function show(data){
   for(let i=0;i<data.length;i+=10){
    sphere.center.fromArray(data,i)
    const d=sphere.center.distanceToSquared(pos)
    if(d>data[i+9]*reach*reach)continue
    sphere.center.y+=data[i+3]*.53
    sphere.radius=data[i+3]*.94+.21
    if(!frustum.intersectsSphere(sphere))continue
    const form=data[i+8],list=batches[form]
    let p=0
    while(p<list.length&&list[p].geometry.instanceCount>=capacity(form))p++
    const g=(list[p]??page(form)).geometry
    const j=g.instanceCount++
    g.attributes.root.setXYZW(j,data[i],data[i+1],data[i+2],data[i+3])
    g.attributes.growth.setXYZW(j,data[i+4],data[i+5],data[i+6],data[i+7])
   }
  }
  // Early depth rejection matters on the overlapping folds. Keep all
  // seeds independent of ordering, even when reversing direction.
  near.length=0
  for(const tile of tiles){
   tile.distance=tile.box.distanceToPoint(pos)
   if(tile.distance<=lastFold*reach&&frustum.intersectsBox(tile.box))near.push(tile)
  }
  near.sort((a,b)=>a.distance-b.distance)
  for(const tile of near){
   const d=tile.distance
   let cell=cache.get(tile)
   if(!cell){
    cell={folds:grow(tile.x,tile.z,true)}
    cache.set(tile,cell)
   }
   cell.last=frame
   show(cell.folds)
   if(d<=lastStem*reach)show(cell.stems??=grow(tile.x,tile.z,false))
  }
  for(const [tile,cell] of cache)if(cell.last<frame-8)cache.delete(tile)
  for(const list of batches)for(const mesh of list){
   const g=mesh.geometry
   mesh.visible=g.instanceCount>0
   if(!mesh.visible)continue
   for(const a of [g.attributes.root,g.attributes.growth]){
    a.clearUpdateRanges()
    a.addUpdateRange(0,g.instanceCount*4)
    a.needsUpdate=true
   }
  }
 }
}
