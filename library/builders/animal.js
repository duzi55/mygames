import {whiteWolf} from '../models/wolf.js'

export const builders={
 wolf:(a,p,root)=>{
  const wolf=whiteWolf(p,()=>0)
  wolf.root.traverse(o=>{if(o.isMesh)o.userData.solidOccluder=true})
  root.userData.thumbnailPose={ignoreUV:true}
  root.add(wolf.root)
  // Start the catalogue pose just past the blink at animation time zero.
  return t=>wolf.pose(.14+t*p.pace,0,0,0,0,{scan:.18,sniff:0})
 }
}
