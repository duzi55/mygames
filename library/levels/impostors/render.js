import * as T from 'three'
import {inflateSync} from 'fflate'
import {disposeObject,shareResources} from '../../../src/core/resources.js'
import {byId} from '../../catalog.js'
import {bytes} from '../decode.js'
import {impostorMaterials} from './shader.js'

const templates=new WeakMap()
function textures(record){
 const {size,cols,rows}=record
 const width=size*cols,height=size*rows,n=4*width*height
 const data=record.pixels||inflateSync(new Uint8Array(bytes(record.packed)))
 const ink=new T.DataTexture(data.subarray(0,n),width,height)
 ink.magFilter=T.LinearFilter
 ink.minFilter=T.LinearMipmapLinearFilter
 ink.generateMipmaps=true
 const depth=new T.DataTexture(data.subarray(n,2*n),width,height)
 const ramps=new T.DataTexture(data.subarray(2*n),256,(data.length-2*n)/1024)
 ramps.colorSpace=T.SRGBColorSpace
 for(const texture of [ink,depth,ramps])texture.needsUpdate=true
 return {ink,depth,ramps}
}

// Each hedge is a single instanced draw. A planted strip follows its own
// seed, widths, yaw and terrain, including irregular gaps between roots.
function panels(record,plants){
 const {parts}=record,geometry=new T.InstancedBufferGeometry()
 const plane=new T.PlaneGeometry(2,2)
 geometry.setIndex(plane.index)
 geometry.setAttribute('position',plane.attributes.position)
 const centers=[],sizes=[],angles=[]
 const count=plants?.length??parts.length
 for(let i=0;i<count;i++){
  const index=i%parts.length,part=parts[index],plant=plants?.[i]
  const sx=plant?plant.w/part.w:1,sy=plant?plant.h/part.h:1
  const angle=plant?plant.lobes[0].a-part.yaw:0
  const c=Math.cos(angle),s=Math.sin(angle)
  angles.push(c,s,index*record.views)
  sizes.push(sx*part.radius,sy*part.radius,sx*part.radius)
  if(plant){
   const [x,y,z]=part.center.map((v,j)=>v-part.root[j])
   centers.push(plant.root.x+sx*(c*x-s*z),plant.root.y+sy*y,plant.root.z+sx*(s*x+c*z))
  }else centers.push(...part.center)
 }
 for(const [name,list] of [['panelCenter',centers],['panelSize',sizes],['panelYaw',angles]])
  geometry.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(list),3))
 geometry.instanceCount=count
 geometry.boundingBox=new T.Box3(...record.bounds.map(p=>new T.Vector3(...p)))
 return geometry
}

export function instantiate(record,recipe=record.recipe,plants){
 if(!templates.has(record)){
  const maps=textures(record),geometry=panels(record)
  templates.set(record,{maps,geometry,users:0,shared:new Set([geometry,...Object.values(maps)])})
 }
 const entry=templates.get(record)
 const geometry=plants?panels(record,plants):entry.geometry
 const {paint,shadow}=impostorMaterials(record,entry.maps,recipe.params.wind)
 const root=new T.Group(),mesh=new T.Mesh(geometry,paint)
 root.name=byId[recipe.id].name
 root.userData={recipe,level:'impostor'}
 mesh.customDepthMaterial=shadow
 mesh.frustumCulled=false
 mesh.userData.treePart='impostor'
 mesh.layers.enable(1)
 root.add(mesh)
 entry.users++
 let disposed=false
 shareResources(root,entry.shared,()=>{
  disposed=true
  shadow.dispose()
  if(--entry.users)return
  templates.delete(record)
  for(const resource of entry.shared)resource.dispose()
 })
 const bounds=entry.geometry.boundingBox.clone()
 return {root,content:mesh,recipe,bounds,level:'impostor',
  dispose(){if(!disposed)disposeObject(root)}}
}
