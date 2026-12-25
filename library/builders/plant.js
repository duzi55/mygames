import {grasslandSample} from '../../src/grassland.js'
import {understory} from '../../src/understory.js'
import {meadowGreen,sampleLand} from '../../src/land.js'
import {V,r,solids} from '../../presets/风格化的树/common.js'
import {paint} from '../../presets/风格化的树/trees.js'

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

export const builders={
 grassland:(a,p)=>grasslandSample(a.id,p),
 plant:(a,p)=>vegetation(a.id,p)
}
