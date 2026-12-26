import {Group,Vector3} from 'three'
import {light} from '../../../src/lighting/light.js'
import {capture} from '../../../src/materials/batches.js'
import {boundsOf} from '../../../src/core/assemble.js'
import {disposeObject} from '../../../src/core/resources.js'
import {byId} from '../../catalog.js'
import {hedgePlan,paintHedge} from '../../models/hedgerow.js'
import {views,tileSize,viewCount} from './views.js'
import {surface,raster} from './raster.js'

// Separate plants keep their real roots when an authored hedge follows
// a hill. Generate them with the exact seeds and painter of the original.
function specimens(asset,visit){
 const {root,content,recipe}=asset
 if(byId[recipe.id].kind!=='hedgerow'){
  visit(root,asset.bounds,{})
  return
 }
 const plan=capture(new Group(),()=>hedgePlan({params:recipe.params},()=>0))
 let atlas
 root.traverse(o=>{if(o.userData.treePart==='crown')atlas=o.material.uniforms.brush.value})
 for(const plant of plan.plants){
  const group=new Group()
  group.position.copy(content.position)
  try{
   capture(group,()=>paintHedge({plants:[plant],density:plan.density},2,atlas))
   visit(group,boundsOf(group),{
    root:plant.root.clone().add(content.position).toArray(),w:plant.w,h:plant.h,yaw:plant.lobes[0].a
   })
  }finally{disposeObject(group,new Set([atlas]))}
 }
}

export function bakeImpostor(asset){
 const {recipe,bounds}=asset
 const size=tileSize(byId[recipe.id].kind==='hedgerow')
 const count=viewCount(bounds.getSize(new Vector3()))
 const palette=new Map(),parts=[],tiles=[]
 const row=id=>{
  if(!palette.has(id))palette.set(id,palette.size+1)
  return palette.get(id)
 }
 specimens(asset,(root,box,params)=>{
  const center=box.getCenter(new Vector3())
  const model=surface(root,center,row)
  parts.push({...params,center:center.toArray(),radius:model.radius})
  for(let i=0;i<count;i++)tiles.push(raster(model,views[i],size))
 })
 const cols=Math.ceil(Math.sqrt(tiles.length)),rows=Math.ceil(tiles.length/cols)
 const width=size*cols,height=size*rows,bytes=width*height*4
 // Two RGBA8 planes, followed by a compact copy of the source pigment
 // ramps. IDs are local to this asset, independent of catalogue load order.
 const pixels=new Uint8Array(2*bytes+palette.size*1024)
 for(const [i,tile] of tiles.entries()){
  const x=i%cols*size,y=Math.floor(i/cols)*size
  for(let j=0;j<size;j++){
   const start=j*size*4,dst=((j+y)*width+x)*4
   pixels.set(tile.ink.subarray(start,start+size*4),dst)
   pixels.set(tile.depth.subarray(start,start+size*4),dst+bytes)
  }
 }
 const ramps=light.swatches.value.image.data
 for(const [source,id] of palette){
  pixels.set(ramps.subarray(1024*source,1024*(source+1)),2*bytes+(id-1)*1024)
 }
 return {recipe,bounds:[bounds.min.toArray(),bounds.max.toArray()],size,cols,rows,views:count,parts,pixels}
}
