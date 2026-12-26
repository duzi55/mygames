import {goldenEarPatch} from '../../src/environment/golden-ears.js'
import {wildAwnPatch} from '../../src/environment/golden-awns.js'
import {grasslandSample} from '../../src/environment/grassland.js'
import {understory} from '../../src/environment/understory.js'
import {meadowGreen,sampleLand} from '../../src/environment/land.js'
import {V,r,litSolids} from '../../src/materials/batches.js'
import {paint} from '../../src/materials/brush.js'
import {hedgerow} from '../models/hedgerow.js'

function vegetation(id,p){
 const plants=understory(meadowGreen,true)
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
 if(flowers){sampleLand(paint(),make);litSolids()}
 else make()
}

export const builders={
 hedgerow,
 grassland:(a,p)=>{
  if(a.id==='plant.golden-ears')return goldenEarPatch(p)
  if(a.id==='plant.golden-awns')return wildAwnPatch(p)
  return grasslandSample(a.id,p)
 },
 plant:(a,p)=>vegetation(a.id,p)
}
