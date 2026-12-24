import * as T from 'three'
import {byId,recipe} from './catalog.js'
import {capture,V,resetSeed} from '../presets/风格化的树/common.js'

export function boundsOf(root){
 root.updateMatrixWorld(true)
 const box=new T.Box3(),pt=V()
 root.traverse(obj=>{
  if(!obj.geometry||obj.isInstancedMesh)return
  const g=obj.geometry.attributes
  const b=new T.Box3().setFromBufferAttribute(g.anchor||g.position)
  if(g.dims){
   const size=g.dims
   for(let i=0;i<g.anchor.count;i++){
    pt.fromBufferAttribute(g.anchor,i)
    pt.y+=size.getY(i)+.6*size.getW(i)
    pt.x+=g.facing.getX(i)*size.getZ(i);pt.z+=g.facing.getY(i)*size.getZ(i)
    b.expandByPoint(pt)
   }
  }
  if(g.shape)b.expandByScalar(.056)
  b.applyMatrix4(obj.matrixWorld)
  box.union(b)
 })
 return box
}
export function disposeObject(root){
 const resources=new Set()
 root.traverse(o=>{
  if(!o.geometry)return
  const m=o.material
  for(const x of [o.geometry,o.userData.draft,m,m.map,m.uniforms?.brush?.value,m.uniforms?.paintAtlas?.value,o.isInstancedMesh?o:null])
   if(x)resources.add(x)
 })
 resources.forEach(x=>x.dispose())
 root.removeFromParent()
}
export function assemble(id,options,builders,prop){
 const ref=recipe(id,options),a=byId[id],p=ref.params
 const root=new T.Group(),content=new T.Group()
 root.name=a.name;root.userData.recipe=ref
 root.add(content)
 let update
 if(prop)content.add(prop)
 else update=capture(content,()=>{
  resetSeed(p.seed||1)
  return builders[a.kind](a,p,content)
 })
 // Each asset may carry its own wind setting, while all clocks stay in sync.
 if(p.wind!==undefined){
  const windPower={value:p.wind}
  root.traverse(obj=>{
   const uniforms=obj.material?.uniforms
   if(uniforms?.windPower)uniforms.windPower=windPower
  })
 }
 update?.(0,new T.Camera())
 const b=boundsOf(content),center=b.getCenter(V())
 content.position.set(-center.x,-b.min.y,-center.z)
 root.scale.set(p.width||1,p.tall||1,p.depth||p.width||1)
 const bounds=boundsOf(root)
 return {root,content,bounds,recipe:ref,update,dispose:()=>disposeObject(root)}
}
