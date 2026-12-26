import * as T from 'three'
import {dryStroke} from './dry-stroke.js'

const {sin,cos}=Math
export function trailNoise(x,z){
 return .53*sin(17*x+9*z+sin(16*z))+.29*cos(51*z-23*x)+.18*sin(63*x+42*z)
}

// A path contributes pigment only, never elevation or a baked shadow. Pick
// colour from the centre of the dab, then let its whole footprint overlap
// the bank. A hard distance clip would slice every stroke at the road edge.
export function trailInk({
 style,seed,bounds,metresPerUnit:m,site,stoneAt,stoneCount=0,
 scatter=bounds,random,texture,strokeScale=1,compact=false
}){
 const [x0,z0,x1,z1]=bounds,[left,top,right,bottom]=scatter
 const width=x1-x0,depth=z1-z0
 const canvas=texture?.image??document.createElement('canvas')
 const w=Math.min(2048,Math.max(2,Math.ceil(width*m*128)))
 const h=Math.min(2048,Math.max(2,Math.ceil(depth*m*128)))
 if(canvas.width!==w||canvas.height!==h){
  texture?.dispose()
  canvas.width=w;canvas.height=h
 }
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const unit=w/width,k=5.8/m,sizeScale=k*style.stamp*strokeScale
 const coverage=Math.min(3,width*depth/(2.88*sizeScale)**2)
 const colors=style.colors.map(s=>s.split(' '))
 let state=seed
 const r=random??((a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296))
 const pick=i=>'#'+colors[i][Math.floor(r()*colors[i].length)]
 ctx.setTransform(1,0,0,1,0,0)
 ctx.fillStyle=style.ground;ctx.fillRect(0,0,w,h)
 ctx.scale(1,h/(depth*unit))
 const stroke=dryStroke(ctx,x0,z0,unit,.003*k,r,compact)
 // Independent seeds per stamp keep the rest of the ground still while
 // editing one bend. A caller may supply its own continuous seeded stream.
 let stamp=0
 for(const [count,size,opacity] of [[4300,.124,.99],[9950,.063,.96],[15300,.026,.61],[18000,.008,.43]]){
  for(let i=0;i<Math.round(count*coverage);i++){
   state=seed^Math.imul(++stamp,2654435761)
   const x=r(left,right),z=r(top,bottom),sample=site(x,z)
   if(!sample)continue
   const broad=trailNoise(x/k,z/k),fine=trailNoise(x/k*3.3,z/k*2.1)
   const shoulder=sample.edge/k+style.roughness*(.036*broad+.031*fine+r(-.022,.024))
   const field=shoulder>0
   let pal=field?2:1
   if(field&&sample.dry+.33*fine>r(.24,.92))pal=3
   if(field&&broad+.22*fine<-.41&&r()<.68)pal=0
   if(!field&&(fine<-.38||broad+fine*.82>.94)&&r()<.62)pal=4
   if(!field&&r()<.061)pal=0
   if(Math.abs(shoulder)<.042&&r()<.27)pal=2
   if(field&&sample.litter&&r()<sample.litter)pal=0
   const len=size*sizeScale*r(.61,1.78)
   stroke(x,z,len,len*r(.112,.33),style.grain+style.scatter*broad+r(-.31,.24),pick(pal),opacity*r(.76,1))
  }
 }
 for(let i=0;i<Math.round(stoneCount*style.chips);i++){
  state=seed^Math.imul(i+1,83492791)
  const [x,z]=stoneAt(r)
  const len=r(.002,.024)*r(.2,1)*k,alpha=r(.52,.98)
  const c=r()<.68?4:0
  stroke(x,z,len,len*r(.14,.38),r(-.14,.41),pick(c),alpha)
  if(r()<.42)stroke(x,z-.002*k,len*.68,.0013*k,r(-.12,.28),style.fleck,alpha*.74)
 }
 // The verge can add small broken contacts at actual plant roots.
 function scumble(x,z,h){
  state=seed^Math.imul(Math.floor(x*m*103),48611)^Math.imul(Math.floor(z*m*103),87131)
  stroke(x-.51*h,z+.21*h,h*3.2,h*.95,.15,pick(2),.71)
  stroke(x-.32*h,z+.17*h,h*2.,h*.42,.1,style.contact,.68)
  stroke(x+.61*h,z+.13*h,h*2.3,h*.38,-.09,pick(2),.76)
 }
 const map=texture??new T.CanvasTexture(canvas)
 map.flipY=false;map.anisotropy=4;map.needsUpdate=true
 return {map,scumble}
}
