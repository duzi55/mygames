import * as T from 'three'
import {tideInk,strokeSites} from '../materials/tide-ink.js'
import {seaMaterial,sandMaterial} from '../materials/tide.js'

const {sin,cos,exp}=Math
const {smoothstep}=T.MathUtils
const mound=(x,w)=>exp(-(x*x)/(w*w))

// Local X runs along the coast, -Z is seaward, Y=0 is mean sea level.
// Both meshes sample these same columns. A host can supply another shoreline
// and choose its own terrain inland of the high-water mark.
export function shoreZ(x){
 return -.33*x*mound(x,11)-.42*sin(.91*x)+.12*sin(2.47*x)+.043*sin(5.2*x)
  -3.1*mound(x-7.1,2.7)-2.8*mound(x+10,3.2)-9.64*mound(x-13.3,3.4)
  -7.2*mound(x-18,5.3)-11*mound(x+26,8.5)-5.4*mound(x+16,4.2)+.54*sin(.24*x)
}

export function beachY(x,inland){
 const slope=.069+.011*sin(1.73*x)+.006*cos(2.92*x+inland)
 return inland*slope+.019*smoothstep(inland,.48,2.6)*sin(4*x+2*inland)
}

// Keep the columns unchanged across detail levels. Subdivide only the
// offshore axis, with the finest intervals where a wave runs up the sand.
function strip(xs,distances,shore,height,water=false,sphere){
 const end=xs.length-1
 // Widen the offshore triangles before they project to sub-pixel
 // slivers. Keep both sides of the d=-18 join at full width.
 const stride=d=>water?(d<=-240?96:d<=-80?32:d<=-36?8:1):(d>22?6:d>2.8?3:1)
 const widths=distances.map(d=>Math.ceil(end/stride(d))+1)
 const count=widths.reduce((n,w)=>n+w,0)
 const indices=3*(2*(count-distances.length)-widths[0]-widths.at(-1)+2)
 const ids=count>65535?new Uint32Array(indices):new Uint16Array(indices)
 const positions=new Float32Array(count*3),inland=new Float32Array(count)
 const bottom=water?new Float32Array(count):null
 const shoreline=xs.map(x=>shore(x))
 let previous,row=0,k=0,j=0
 for(const d of distances){
  const step=stride(d)
  for(let i=0;;i=Math.min(i+step,end)){
   const x=xs[i],z=shoreline[i]+d
   positions[3*k]=x
   positions[3*k+2]=z
   inland[k]=d
   if(water)bottom[k]=d< -2?.07*d:height(x,z,d)
   else positions[3*k+1]=height(x,z,d)
   k++
   if(i===end)break
  }
  // Zipper neighbouring rows in X order, including the change to the
  // coarser inland grid. No skirts or overlapping faces at the join.
  if(previous!==undefined){
   let a=previous,b=row
   while(a+1<row||b+1<k){
    ids[j++]=a
    ids[j++]=b
    if(b+1===k||(a+1<row&&positions[3*a+3]<positions[3*b+3]))ids[j++]=++a
    else ids[j++]=++b
   }
  }
  previous=row
  row=k
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(positions,3))
 geometry.setAttribute('inland',new T.BufferAttribute(inland,1))
 if(water)geometry.setAttribute('bed',new T.BufferAttribute(bottom,1))
 geometry.setIndex(new T.BufferAttribute(ids,1))
 if(!water)geometry.computeVertexNormals()
 // All levels include both ends of every column, so their bounds agree.
 if(sphere)geometry.boundingSphere=sphere.clone()
 else{
  geometry.computeBoundingSphere()
  geometry.boundingSphere.radius+=.18
 }
 return geometry
}

function steps(a,b,n){
 return Array.from({length:n},(_,i)=>a+(b-a)*i/n)
}
const shelf=[-18,-9,-4,-2,-1,0,1.2]
const swell=[...steps(-18,-6,24),...steps(-6,-2,24),...steps(-2,1.2,24),1.2]
const surf=[...steps(-18,-6,24),...steps(-6,-2,48),...steps(-2,1.2,96),1.2]

// Only the intertidal strip is included by default. A host can use
// its own beach (sand:false) or continue the strip in the same grid.
export function coast(root,params,{
 shore=shoreZ,height=(x,z,d)=>beachY(x,d),
 sand=true,inlandRows=[],preview=false
}={}){
 const atlas=tideInk(params.seed)
 const waterGrid=(columns,rows,sphere)=>strip(columns,rows,shore,height,true,sphere)
 const localEye=new T.Vector3()
 const uniforms={
  brush:{value:atlas},paintAtlas:{value:strokeSites(params.seed+9932)},
  tideTime:{value:0},swell:{value:params.swell},eyeLocal:{value:localEye}
 }
 const water=seaMaterial(uniforms,preview)
 const sectors=[]
 const center=preview?steps(-3,3,96):steps(-30,30,720)
 center.push(preview?3:30)
 const xs=preview?center:[-2000,-500,-260,-150,-100,...steps(-70,-32,38),...steps(-32,-30,8),...center,
  ...steps(30.25,32,7),...steps(32,70,38),70,100,150,260,500,2000]
 let land=null
 if(sand){
  const beach=preview?[...steps(-3.8,2.45,96),2.45]:
   [-18,-6,-3,-1.5,...steps(-1,1.25,14),1.25,...inlandRows]
  land=new T.Mesh(strip(xs,beach,shore,height),sandMaterial(uniforms,preview))
  land.name='beach'
  root.add(land)
 }
 if(preview){
  const patch=new T.Mesh(waterGrid(center,[...steps(-3.8,1.2,150),1.2]),water)
  patch.name='surf'
  root.add(patch)
 }else{
  const addSea=(columns,rows)=>{
   const mesh=new T.Mesh(waterGrid(columns,rows),water)
   mesh.name='offshore'
   root.add(mesh)
   return mesh
  }
  addSea(xs,[-2000,-240,-80,-36,-18])
  addSea(xs.slice(0,xs.indexOf(-30)+1),shelf)
  addSea(xs.slice(xs.indexOf(30)),shelf)
  for(let i=0;i<center.length-1;i+=72){
   const columns=center.slice(i,i+73)
   const mesh=addSea(columns,shelf)
   const box=new T.Box3().setFromBufferAttribute(mesh.geometry.attributes.position)
   sectors.push({mesh,box,columns,level:0})
  }
 }
 let previewTime=0
 function update(seconds,camera){
  uniforms.swell.value=params.swell
  if(preview){
   // Dragging the rate slider should not jump to another wave.
   uniforms.tideTime.value+=(seconds-previewTime)*params.speed
   previewTime=seconds
   return
  }
  uniforms.tideTime.value=seconds*params.speed
  if(!camera)return
  root.worldToLocal(camera.getWorldPosition(localEye))
  for(const tile of sectors){
   const {mesh,box,columns,level}=tile
   const d=box.distanceToPoint(localEye)
   // The extra margin lets each new detail level arrive with zero
   // displacement. A wider release distance prevents churn at the boundary.
   const next=d<(level===2?10:8)?2:d<(level?20:17)?1:0
   if(next===level)continue
   const old=mesh.geometry
   mesh.geometry=waterGrid(columns,[shelf,swell,surf][next],old.boundingSphere)
   mesh.name=['offshore','swell','surf'][next]
   old.dispose()
   tile.level=next
  }
 }
 return {land,update,atlas}
}
