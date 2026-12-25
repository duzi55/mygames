// Local cover, independent of time of day. Use canopy footprints for plant
// placement, keeping real-time shadows completely separate from pigment.
import {MathUtils} from 'three'
const {smoothstep}=MathUtils
export function canopyGaps(trees){
 const cells=new Map()
 const key=(x,z)=>Math.floor(x/3)*1024+Math.floor(z/3)
 for(const {x,z,radius} of trees){
  const extent=radius*1.46
  for(let i=Math.floor((x-extent)/3);i<=Math.floor((x+extent)/3);i++)
   for(let j=Math.floor((z-extent)/3);j<=Math.floor((z+extent)/3);j++){
    const k=i*1024+j
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push({x,z,radius})
   }
 }
 return (x,z)=>{
  const list=cells.get(key(x,z))
  if(!list)return 1
  let open=1
  for(const p of list){
   open*=smoothstep((x-p.x)**2+(z-p.z)**2,(p.radius*.63)**2,(p.radius*1.46)**2)
   if(!open)break
  }
  return open
 }
}
