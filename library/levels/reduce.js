import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {MeshoptSimplifier as simplify} from 'meshoptimizer/simplifier'

// A slender finial can be well above the last roof. A global error
// budget can remove all four supporting posts and leave a floating cap.
// Reserve sparse tips as a unit, but keep simplifying broad roof slopes.
function separateTip(indices,position){
 let low=Infinity,high=-Infinity
 for(let i=0;i<position.count;i++){
  const h=position.getY(i)
  low=Math.min(low,h);high=Math.max(high,h)
 }
 const height=low+(high-low)*2/3,tip=[]
 const limit=Math.min(8500*3,indices.length*.16)
 let offset=0
 const rest=new Uint32Array(indices.length)
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2]
  if(Math.min(position.getY(a),position.getY(b),position.getY(c))>=height){
   tip.push(a,b,c)
   if(tip.length>limit)return {indices}
  }else{
   rest[offset++]=a;rest[offset++]=b;rest[offset++]=c
  }
 }
 return {indices:rest.subarray(0,offset),tip}
}

// Preserve the painter's attributes, including custom brush coordinates.
// Meshoptimizer chooses a subset of the original vertices. Re-indexing all
// streams with the same remap avoids seams between geometry and pigment.
export async function reduceMesh(input,level,span=0,authored=false){
 await simplify.ready
 if(!simplify.supported)throw Error('当前环境不支持几何简化')
 const middle=level==='middle'
 if(input.isInstancedBufferGeometry)return thinStrokes(input,middle)
 const g=input.index?input:mergeVertices(input,1.e-6)
 const pos=g.attributes.position
 const count=g.index.count,tri=count/3
 const budget=middle?Math.min(7700,Math.ceil(.43*tri)):Math.min(1800,Math.ceil(.14*tri))
 // Small UV-mapped props retain their timber detail in the shader. Their
 // round rims and studs can use a coarser edge budget than painted panels.
 const prop=tri<5000&&g.attributes.uv&&!g.attributes.flex
 // A single triangle can represent a whole flower stem or a door panel.
 // Compaction alone is preferable to discarding those isolated strokes.
 if(tri<(span?18:prop?170:500)){
  if(g===input)return g.clone()
  return g
 }
 const full=new Uint32Array(g.index.array)
 const {indices,tip}=authored?separateTip(full,pos):{indices:full}
 const flags=['Permissive','RegularizeLight']
 if(authored)flags.push('Prune')
 const target=Math.max(span?16:6,budget)*3
 // Bound displacement at the intended display sizes. A percentage of the
 // full gate width used to remove narrow posts and whole courses of tiles.
 let error=prop?(middle?.0046:.012):(middle?.003:.007)
 if(authored)error*=middle?.78:.62
 if(span)error=Math.min(middle?.032:.08,error*span/Math.max(.0001,simplify.getScale(pos.array,3)))
 const attributes=[],weights=[]
 for(const [name,weight] of [['normal',middle?.005:.003],['color',.054],['tint',.11],['uv',middle?.003:.002],['emission',.17],['paint',.019]]){
  const attr=g.attributes[name]
  if(!attr)continue
  attributes.push(attr)
  for(let i=0;i<attr.itemSize;i++)weights.push(weight)
 }
 const values=new Float32Array(pos.count*weights.length)
 let n=0
 for(let i=0;i<pos.count;i++)for(const a of attributes)for(let j=0;j<a.itemSize;j++)values[n++]=a.getComponent(i,j)
 const [reduced]=weights.length
  ?simplify.simplifyWithAttributes(indices,pos.array,3,values,weights.length,weights,null,target,error,flags)
  :simplify.simplify(indices,pos.array,3,target,error,flags)
 let keep=reduced.length?reduced:indices
 if(tip?.length){
  const all=new Uint32Array(keep.length+tip.length)
  all.set(keep);all.set(tip,keep.length)
  keep=all
 }
 const [remap,size]=simplify.compactMesh(keep)
 const output=new T.BufferGeometry()
 output.setIndex(new T.BufferAttribute(size<65535?new Uint16Array(keep):keep,1))
 for(const [name,a] of Object.entries(g.attributes)){
  const values=new Float32Array(size*a.itemSize)
  for(let i=0;i<remap.length;i++){
   const k=remap[i]
   if(k>=size)continue
   for(let j=0;j<a.itemSize;j++)values[k*a.itemSize+j]=a.getComponent(i,j)
  }
  output.setAttribute(name,new T.BufferAttribute(values,a.itemSize))
 }
 // A bevel collapsed onto a flat face must not leave a strip of normals
 // pointing down into the model. Hard seams retain separate vertices.
 if(authored&&output.attributes.normal)output.computeVertexNormals()
 if(g!==input)g.dispose()
 return output
}

function thinStrokes(input,middle){
 const g=new T.InstancedBufferGeometry()
 const {anchor,origin,shape,profile,dims,habit,axis}=input.attributes
 const first=anchor||origin||Object.values(input.attributes).find(a=>a.isInstancedBufferAttribute)
 if(!first)return input.clone()
 const original=Math.min(input.instanceCount,first.count)
 // Each understorey strip is an entire arched frond or three-lobed leaf.
 // Fewer bends save the same triangles as dropping plants, while keeping
 // every stem, the tip positions and the spaces between the leaves.
 if(dims&&input.attributes.facing){
  const broad=input.index.count>24
  const plane=new T.PlaneGeometry(1,1,middle&&broad?2:1,middle?3:2)
  for(const [name,a] of Object.entries(input.attributes)){
   g.setAttribute(name,plane.attributes[name]||a.clone())
  }
  g.setIndex(plane.index)
  g.instanceCount=original
  return g
 }
 // A grass cell distributes blades in a low-discrepancy sequence. Shorten
 // the index range instead of removing whole clumps along the silhouette.
 const blades=profile?Math.max(2,Math.ceil(input.index.count/15*(middle?.32:.09))):0
 const ratio=profile?1:habit?(middle?.51:.26):middle?.46:.18
 // Oriented strokes over a painted surface can be numerous even on
 // tiny facades. Keep a representative sample and broaden the same
 // tangent vectors, without changing their direction or brush tile.
 const tangent=axis&&(origin?['U','V']:input.attributes.along?['along','across']:['a','b'])
 const limit=tangent?(middle?7200:1950):original
 const count=Math.min(original,limit,Math.max(2,Math.round(original*ratio)))
 const ids=new Uint32Array(count)
 for(let i=0;i<count;i++)ids[i]=Math.floor((i+.5)*original/count)
 for(const [name,a] of Object.entries(input.attributes)){
  if(!a.isInstancedBufferAttribute&&!a.data?.isInstancedInterleavedBuffer){
   const values=blades?a.array.slice(0,7*blades*a.itemSize):a.array.slice()
   g.setAttribute(name,new T.BufferAttribute(values,a.itemSize))
   continue
  }
  const values=new Float32Array(count*a.itemSize)
  for(let i=0;i<count;i++)for(let j=0;j<a.itemSize;j++){
   let value=a.getComponent(ids[i],j)
   if(a===shape&&j<2)value*=Math.min(1.89,Math.sqrt(original/count))
   if(tangent?.includes(name))value*=Math.min(origin?1.5:1.92,Math.sqrt(original/count))
   if(name==='blades')value=Math.min(value,blades)
   values[i*a.itemSize+j]=value
  }
  g.setAttribute(name,new T.InstancedBufferAttribute(values,a.itemSize))
 }
 g.instanceCount=count
 if(input.index)g.setIndex(blades?new T.BufferAttribute(input.index.array.slice(0,15*blades),1):input.index.clone())
 return g
}
