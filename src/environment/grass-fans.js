import * as T from 'three'
import {scene} from '../materials/batches.js'

const {cos,sin}=Math

// Three convex fans on different sides of one tuft. The top of each fan
// curls over its own roots. These folds give a real crown when looking down,
// and the other two remain in view when looking along one of the folds.
function tuft(simple,shoots){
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
 // Each optional leaf unfolds in width from a centre vein. By the
 // time this switches to the small index set all those widths are zero.
 if(!simple)for(let i=0;i<shoots;i++){
  const a=i*2.4+.87
  for(let j=0;j<=3;j++)for(let k=0;k<=1;k++){
   const v=p.length/3
   p.push(0,0,0);coarse.push(0,0,0);taper.push(0,0)
   n.push(cos(a),-i-1,sin(a))
   uv.push(k,j/3)
   if(j&&k)index.push(v-3,v-2,v,v-3,v,v-1)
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

// A cell supplies [root.xyz, height, width × (cos, sin), ground gradient,
// four pigment or habit values] for each clump. Cull whole cells, but
// move every clump on its own continuous projected-size curve.
export function grassFans(name,cells,paint,shoots=0){
 const count=cells.reduce((n,c)=>n+c.data.length/12,0)
 function batch(simple){
  const shape=tuft(simple,shoots)
  const mesh=new T.Mesh(shape,paint)
  mesh.name=name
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
  if(paint.uniforms.reach)paint.uniforms.reach.value=reach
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
