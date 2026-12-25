import {sampleLand} from '../../src/environment/land.js'
import {r,litSolids} from '../../src/materials/batches.js'
import {paint} from '../../src/materials/brush.js'

export function stoneGroup(a){
 sampleLand(paint(),({rock:stone})=>{
  const rock=(x,y,z,w,h,d,cap)=>stone(x,y,z,w,h,d,cap,false,true)
  if(a.id==='nature.boulder'){
   rock(0,.4,0,.85,.59,.63,true)
   rock(.66,.16,.3,.34,.23,.26,true)
   rock(-.64,.07,.35,.22,.125,.18,true)
  }else for(let i=0;i<8;i++){
   const w=r(.125,.271),x=Math.cos(i*2.4)*.16*Math.sqrt(i),z=Math.sin(i*2.4)*.145*Math.sqrt(i)
   rock(x,w*.35,z,w,w*.54,w*.78,i%3===0)
  }
 })
 litSolids()
}
