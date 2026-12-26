// Join pieces in each neighbourhood after sampling the paint in house space.
// The depth map uses a separate index into the very same position array.
import * as T from 'three'

export function district(parent,buildings,material,name){
 const meshes=buildings.flatMap(b=>b.children.filter(o=>o.isMesh))
 const count=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
 if(!count)return
 const geo=new T.BufferGeometry(),draft=new T.BufferGeometry()
 const faces=[[],[],[]],shadow=[]
 const vertex=geo.attributes
 for(const [name,attr] of Object.entries(meshes[0].geometry.attributes)){
  const data=new attr.array.constructor(count*attr.itemSize)
  geo.setAttribute(name,new T.BufferAttribute(data,attr.itemSize,attr.normalized))
 }
 let index=0
 for(const o of meshes){
  const g=o.geometry
  o.parent.updateMatrix()
  g.applyMatrix4(o.parent.matrix)
  for(const [name,attr] of Object.entries(g.attributes))vertex[name].array.set(attr.array,index*attr.itemSize)
  const {draft:proxy,lod}=o.userData
  for(let j=0;j<3;j++){
   const list=faces[j]
   for(let t=j?lod[j-1]:0;t<lod[j];t++)list.push(g.index.array[t]+index)
  }
  for(const i of proxy.index.array)shadow.push(i+index)
  index+=g.attributes.position.count
  proxy.dispose();g.dispose()
 }
 geo.setIndex(faces.flat())
 geo.computeBoundingSphere()
 draft.setAttribute('position',vertex.position)
 draft.setIndex(shadow)
 const block=new T.Mesh(geo,material)
 block.name=name
 const coarse=faces[0].length,medium=coarse+faces[1].length
 block.userData={fixed:true,lod:[coarse,medium,geo.index.count],solidOccluder:true,draft}
 parent.add(block)
}
