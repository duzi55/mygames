import {fernRock} from '../../src/fern-rock.js'
import {water} from '../../src/water.js'
import {sampleLand} from '../../src/land.js'
import {r,litSolids} from '../../presets/风格化的树/common.js'
import {paint} from '../../presets/风格化的树/trees.js'

export const builders={
 rock:(a,p)=>{
  if(a.id==='nature.fern-rock')return fernRock(p)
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
 },
 water:(a,p)=>{
  const flow=water(paint(),[])
  return t=>flow(t*p.speed)
 }
}
