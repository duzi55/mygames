import {grasslandSample} from '../src/grassland.js'
import {fernRock} from '../src/fern-rock.js'
import {assemble} from './assemble.js'
export {disposeObject,boundsOf} from './assemble.js'
import {scenery} from './scenery.js'
import {audioAsset} from './music.js'
import {byId} from './catalog.js'
import {V,r,solids,litSolids} from '../presets/风格化的树/common.js'
import {highlandTrees} from '../presets/风格化的树/highland.js'
import {paint} from '../presets/风格化的树/trees.js'
import {understory} from '../src/understory.js'
import {meadowGreen,sampleLand} from '../src/land.js'
import {cirrus} from '../src/cloud.js'
import {whiteWolf} from '../src/wolf.js'
import {water} from '../src/water.js'
import {camp,tent} from '../src/camp.js'
import {loadProp} from './kaykit/load.js'

function vegetation(id,p){
 const plants=understory(meadowGreen)
 const flowers=['plant.aster','plant.lupine'].includes(id)
 const make=({flower}={})=>{
  for(let i=0;i<p.count;i++){
   const a=i*2.4,d=Math.sqrt(i)*.087
   const v=V(d*Math.cos(a),0,d*Math.sin(a))
   const h=r(.72,1.24),l=p.tone+r(-.085,.09)
   if(flowers){
    plants.turf(v,l,.12*h)
    flower(v,l,h*(id==='plant.aster'?.315:.48),id==='plant.lupine')
   }else if(id==='plant.tuft')plants.turf(v,l,.19*h)
   else if(id==='plant.sorrel')plants.sorrel(v,l,.159*h)
   else plants.rosette(v,l,.37*h,id==='plant.fern')
  }
  plants.finish()
 }
 if(flowers){sampleLand(paint(),make);solids()}
 else make()
}
const builders={
 grassland:(a,p)=>grasslandSample(a.id,p),
 highland:(a,params)=>highlandTrees([{id:a.id,params}]),
 ...scenery,
 rock:(a,p)=>a.id==='nature.fern-rock'?fernRock(p):scenery.rock(a,p),
 plant:(a,p)=>vegetation(a.id,p),
 wolf:(a,p,root)=>{
  const wolf=whiteWolf(p,()=>0)
  root.add(wolf.root)
  return t=>wolf.pose(t*p.pace,0,0,0,0,{scan:.18,sniff:0})
 },
 tent:(a,p)=>{sampleLand(paint(),()=>tent(p.lightPower));litSolids()},
 fire:(a,p)=>{
  let tick
  sampleLand(paint(),()=>{tick=camp(true,p.flame)})
  litSolids()
  return (t,camera)=>tick(t*p.pace,camera)
 },
 cloud:(a,p)=>{cirrus(paint(),p.seed)},
 water:(a,p)=>{
  const flow=water(paint(),[])
  return t=>flow(t*p.speed)
 }
}
// One invocation owns one Three group. Coordinates are centred on its base.
// Use the same function in other scenes or in the single-asset inspector.
export async function createAsset(id,options={}){
 const a=byId[id]
 if(a?.kind==='audio')return audioAsset(a)
 if(a?.kind!=='gltf')return createProceduralAsset(id,options)
 return assemble(id,options,builders,await loadProp(a.file))
}
// Synchronous path for loading procedural scene plans within a single frame.
export function createProceduralAsset(id,options={}){
 if(byId[id]?.kind==='gltf')throw Error('外部模型请使用 createAsset')
 return assemble(id,options,builders)
}
