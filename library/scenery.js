import {treeRow} from './scenes.js'
import {forestTrees} from '../presets/风格化的树/forest.js'
import {longleaf} from '../presets/风格化的树/longleaf.js'
import {shrinePiece} from '../src/shrine-kit.js'
import {r,litSolids} from '../presets/风格化的树/common.js'
import {trees,paint} from '../presets/风格化的树/trees.js'
import {sampleLand} from '../src/land.js'

// The gate and asset inspector use identical builders, without dragging
// the tent, wolf, river, or the glTF importer into the gate scene.
export const scenery={
 longleaf:(a,p)=>longleaf({...p,height:p.canopy}),
 shrine:(a,p)=>shrinePiece(a.id,p.lightPower),
 tree:(a,p)=>{forestTrees(()=>0,[treeRow({id:a.id,...p})])},
 signature:(a,p)=>{trees(true,a.part,p.seed)},
 rock:(a,p)=>{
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
}
