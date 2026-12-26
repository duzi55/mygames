import * as T from 'three'
import {grassFans} from './grass-fans.js'
import {standPaint} from '../materials/grain-stand.js'

const {cos,sin,min,max,floor,abs}=Math
const {smoothstep:smooth}=T.MathUtils

// Build fixed clumps once, then compact only when the set of visible
// cells changes. The same shapes carry the undergrowth between close
// stems, the higher grain at walking distance and the distant terraces.
export function grainStands(ground,{seed,size,margin,height,sown,outerFloor}){
 const paint=standPaint(seed,ground.mesh.material.uniforms)
 const [left,start,right,end]=ground.bounds
 const cells=[]
 const floorY=(x,z)=>ground.heightAt(x,z)??outerFloor?.(x,z)
 const cell=16,border=outerFloor?80:0
 for(let x0=left-border;x0<right+border;x0+=cell)for(let z0=start-border;z0<end+border;z0+=cell){
  let state=(seed^Math.imul(x0,297713)^Math.imul(z0,16507349)^0x4746ac)>>>0
  const rand=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const blocks=max(0,left-x0,x0+cell-right,start-z0,z0+cell-end)/cell
  const steps=[15,11,8,6,5,4][blocks]??4
  const spacing=cell/steps
  const box=new T.Box3(),v=new T.Vector3(),data=[]
  function tuftAt(x,z,y,level,w,lean){
   const a=.57*sin(z*.33+x*.34)+.39*cos(x*.15-z*.08)+rand(-.32,.32)
   const dx=((floorY(x+w,z)??y)-(floorY(x-w,z)??y))/(2*w)
   const dz=((floorY(x,z+w)??y)-(floorY(x,z-w)??y))/(2*w)
   if(abs(dx)+abs(dz)>.78)return
   const outside=max(left-x,x-right,start-z,z-end,0)
   const leaning=lean*level+.071*sin(x*.78+z*1.8)+rand(-.075,.084)
   data.push(x,y,z,level,w*cos(a),w*sin(a),dx,dz,
    leaning,rand(-.7,.7),floor(rand()*16),1-smooth(outside,0,4))
   box.expandByPoint(v.set(x,y,z))
  }
  for(let i=0;i<steps*steps;i++){
   const x=x0+(i%steps+rand())*spacing,z=z0+(floor(i/steps)+rand())*spacing
   const outside=max(left-x,x-right,start-z,z-end,0)
   const cover=sown(x,z,true)
   if(cover<.68||rand()>cover)continue
   const d=z>=start&&z<=end?margin(x,z):100
   if(d<.99)continue
   const y=floorY(x,z)
   if(!Number.isFinite(y))continue
   const far=smooth(outside,2,border||3)
   const h=outside?size*(.872+.084*sin(x*1.71-z*.73)):height(x,z,d)
   const edge=min(cover,sown(x-.91,z,true),sown(x+.91,z,true),sown(x,z-.91,true),sown(x,z+.91,true))
   const lip=smooth(d,.76,2.49)
   const stand=lip*(.27+.73*edge)
   if(stand<.14)continue
   const peak=.88+.13*sin(z*1.18+x*.46)+.097*cos(.395*x-z*.74)
   const level=h*(.185+.639*stand)*peak*rand(.94,1.07)*(1-.34*far)
   const w=min(d*.57,spacing*rand(.902,1.304)*(.35+.65*stand))
   if(level>.124)tuftAt(x,z,y,level,w,-.31)
  }
  // A lighter, narrow brush follows the two different cut lines. The
  // distance between these small offshoots varies in irregular runs,
  // before the broad masses behind them begin to overlap.
  if(!blocks)for(const side of [-1,1]){
   for(let i=0;i<cell*16;i++){
    const z=z0+rand(0,cell)
    const line=side===1?right-margin(right,z):left+margin(left,z)
    const d=rand(-.212,1.94),x=line+side*d
    if(x<x0||x>=x0+cell)continue
    const wet=sown(x,z,true)
    if(wet<.34||rand()>wet)continue
    const t=smooth(d,.04,1.42)
    const run=.56+.21*sin(x*1.6+z*2.37)+.232*cos(x*3.4-z*1.46)
    if(rand()>.27+.51*run+.34*t)continue
    const w=rand(.243,.512)*(.773+.454*t)
    const cover=height(x,z,d)*(.22+.48*t+.36*run)*wet
    tuftAt(x,z,floorY(x,z),cover*rand(.62,1.147),w,-.31)
   }
  }
  if(!data.length)continue
  box.expandByScalar(spacing*1.8+1.62)
  let extent=0
  for(let j=0;j<data.length;j+=12)extent=max(extent,Math.sqrt(data[j+3]*Math.hypot(data[j+4],data[j+5])))
  cells.push({box,size:min(extent,1.42),data:new Float32Array(data)})
 }
 return grassFans('连绵麦丛',cells,paint)
}
