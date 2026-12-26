import * as T from 'three'
import {scene} from '../materials/batches.js'
import {standPaint} from '../materials/grain-stand.js'

const {cos,sin,min,max,floor,abs}=Math
const {smoothstep:smooth}=T.MathUtils

// Three convex fans on different sides of one tuft. The top of each fan
// curls over its own roots. These folds give a real crown when looking down,
// and the other two remain in view when looking along one of the folds.
function tuft(simple){
 const g=new T.InstancedBufferGeometry(),p=[],n=[],uv=[],index=[]
 const coarse=[],taper=[]
 const step=simple?2:1,stride=1+2/step
 for(let i=0;i<3;i++){
  const a=i*2.0944+.19,s=sin(a),c=cos(a)
  function point(j,k){
   const t=j/2,u=k-1
   const out=.108+.411*t*t-.186*u*u+.095*sin(2.7*i+k)
   const side=u*(.58+.222*t)
   const y=[-.31,.514,1.083][j]+t*(.151*sin(2*i+k)-.181*u*u)
   const x=c*side+s*out,z=-s*side+c*out
   return [x,y,z,(1-t)*x,(1-t)*z]
  }
  for(let j=0;j<=2;j+=step)for(let k=0;k<=2;k+=step){
   const v=p.length/3,at=point(j,k)
   // Mid-edge vertices meet the same two corners as the cheaper
   // triangle. In the middle of a fan this is its shared diagonal.
   const lo=point(j-j%2,k-k%2),hi=point(j+j%2,k+k%2)
   p.push(at[0],at[1],at[2])
   for(let a=0;a<5;a++)(a<3?coarse:taper).push((lo[a]+hi[a])*.5)
   n.push(s,i*5,c)
   uv.push(k/2,j/2)
   if(j&&k)index.push(v-stride-1,v-stride,v,v-stride-1,v,v-1)
  }
 }
 g.setAttribute('corners',new T.Float32BufferAttribute(coarse,3))
 g.setAttribute('taper',new T.Float32BufferAttribute(taper,2))
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index)
 return g
}

// Build fixed clumps once, then compact only when the set of visible
// cells changes. The same shapes carry the undergrowth between close
// stems, the higher grain at walking distance and the distant terraces.
export function grainStands(ground,{seed,size,margin,height,sown,outerFloor}){
 const paint=standPaint(seed,ground.mesh.material.uniforms)
 const [left,start,right,end]=ground.bounds
 const cells=[]
 const floorY=(x,z)=>ground.heightAt(x,z)??outerFloor?.(x,z)
 let count=0
 const cell=16,border=outerFloor?80:0
 for(let x0=left-border;x0<right+border;x0+=cell)for(let z0=start-border;z0<end+border;z0+=cell){
  let state=(seed^Math.imul(x0,297713)^Math.imul(z0,16507349)^0x4746ac)>>>0
  const rand=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const blocks=max(0,left-x0,x0+cell-right,start-z0,z0+cell-end)/cell
  const steps=[15,11,8,6,5,4][blocks]??4
  const spacing=cell/steps
  const box=new T.Box3(),v=new T.Vector3(),data=[]
  function tuftAt(x,z,y,level,w,lean){
   const a=.57*sin(z*.33+x*.34)+.39*cos(x*.15-z*.08)+rand(-.32,.32)
   const dx=((floorY(x+w,z)??y)-(floorY(x-w,z)??y))/(2*w)
   const dz=((floorY(x,z+w)??y)-(floorY(x,z-w)??y))/(2*w)
   if(abs(dx)+abs(dz)>.78)return
   const outside=max(left-x,x-right,start-z,z-end,0)
   const leaning=lean*level+.071*sin(x*.78+z*1.8)+rand(-.075,.084)
   data.push(x,y,z,level,w*cos(a),w*sin(a),dx,dz,
    leaning,rand(-.7,.7),floor(rand()*16),1-smooth(outside,0,4))
   box.expandByPoint(v.set(x,y,z))
  }
  for(let i=0;i<steps*steps;i++){
   const x=x0+(i%steps+rand())*spacing,z=z0+(floor(i/steps)+rand())*spacing
   const outside=max(left-x,x-right,start-z,z-end,0)
   const cover=sown(x,z,true)
   if(cover<.68||rand()>cover)continue
   const d=z>=start&&z<=end?margin(x,z):100
   if(d<.99)continue
   const y=floorY(x,z)
   if(!Number.isFinite(y))continue
   const far=smooth(outside,2,border||3)
   const h=outside?size*(.872+.084*sin(x*1.71-z*.73)):height(x,z,d)
   const edge=min(cover,sown(x-.91,z,true),sown(x+.91,z,true),sown(x,z-.91,true),sown(x,z+.91,true))
   const lip=smooth(d,.76,2.49)
   const stand=lip*(.27+.73*edge)
   if(stand<.14)continue
   const peak=.88+.13*sin(z*1.18+x*.46)+.097*cos(.395*x-z*.74)
   const level=h*(.185+.639*stand)*peak*rand(.94,1.07)*(1-.34*far)
   const w=min(d*.57,spacing*rand(.902,1.304)*(.35+.65*stand))
   if(level>.124)tuftAt(x,z,y,level,w,-.31)
  }
  // A lighter, narrow brush follows the two different cut lines. The
  // distance between these small offshoots varies in irregular runs,
  // before the broad masses behind them begin to overlap.
  if(!blocks)for(const side of [-1,1]){
   for(let i=0;i<cell*16;i++){
    const z=z0+rand(0,cell)
    const line=side===1?right-margin(right,z):left+margin(left,z)
    const d=rand(-.212,1.94),x=line+side*d
    if(x<x0||x>=x0+cell)continue
    const wet=sown(x,z,true)
    if(wet<.34||rand()>wet)continue
    const t=smooth(d,.04,1.42)
    const run=.56+.21*sin(x*1.6+z*2.37)+.232*cos(x*3.4-z*1.46)
    if(rand()>.27+.51*run+.34*t)continue
    const w=rand(.243,.512)*(.773+.454*t)
    const cover=height(x,z,d)*(.22+.48*t+.36*run)*wet
    tuftAt(x,z,floorY(x,z),cover*rand(.62,1.147),w,-.31)
   }
  }
  if(!data.length)continue
  box.expandByScalar(spacing*1.8+1.62)
  let extent=0
  for(let j=0;j<data.length;j+=12)extent=max(extent,Math.sqrt(data[j+3]*Math.hypot(data[j+4],data[j+5])))
  cells.push({box,size:min(extent,1.42),data:new Float32Array(data)})
  count+=data.length/12
 }
 function batch(simple){
  const shape=tuft(simple)
  const mesh=new T.Mesh(shape,paint)
  mesh.name='连绵麦丛'
  mesh.frustumCulled=false
  scene.add(mesh)
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(12*count),12)
  buffer.setUsage(T.DynamicDrawUsage)
  for(const [i,name] of ['anchor','plot','stroke'].entries()){
   shape.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4))
  }
  return {buffer,end:0,mesh}
 }
 const batches=[batch(false),batch(true)]
 const frustum=new T.Frustum(),projection=new T.Matrix4()
 return (eye,focal,reach)=>{
  paint.uniforms.focal.value=focal
  paint.uniforms.reach.value=reach
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
  let change=false
  for(const cell of cells){
   // Swap indices only once every tuft has settled onto the same
   // silhouette, UV and wind displacement as the reduced form.
   const tier=frustum.intersectsBox(cell.box)
    ? Number(focal*cell.size<12.97*cell.box.distanceToPoint(eye.position)):-1
   if(tier!==cell.tier)change=true
   cell.tier=tier
  }
  if(!change)return
  for(const b of batches)b.end=0
  for(const {tier,data} of cells)if(tier>=0){
   const b=batches[tier]
   b.buffer.array.set(data,b.end)
   b.end+=data.length
  }
  for(const {mesh,buffer,end} of batches){
   mesh.geometry.instanceCount=end/12
   mesh.visible=end>0
   if(!end)continue
   buffer.clearUpdateRanges()
   buffer.addUpdateRange(0,end)
   buffer.needsUpdate=true
  }
 }
}
