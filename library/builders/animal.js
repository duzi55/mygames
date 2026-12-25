import {whiteWolf} from '../../src/wolf.js'

export const builders={
 wolf:(a,p,root)=>{
  const wolf=whiteWolf(p,()=>0)
  root.add(wolf.root)
  return t=>wolf.pose(t*p.pace,0,0,0,0,{scan:.18,sniff:0})
 }
}
