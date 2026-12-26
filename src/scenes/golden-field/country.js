import * as T from 'three'
import {dryStroke} from '../../materials/dry-stroke.js'
const {sin,cos,min,max,abs,floor}=Math
const {smoothstep:smooth}=T.MathUtils

// Drainage falls from the back of the fields to the west inlet. The two
// headlands turn across it. These are also the planting lines for hedges.
export const swale=z=>-30.1-.043*(109-z)+1.87*sin(.107*z-.76)-.0048*max(0,52-z)**2
export const west=x=>67.3+.16*(x+30)+1.85*cos(.153*x-.79)
export const east=x=>56.7-.24*(x-23)+2.7*sin(.181*x-1.21)
export const crossSlope=x=>62.1-.56*x+.94*sin(.68*x)
export const headgate=x=>34.9+.061*x+.75*cos(.29*x)
// The lower fields turn with the grade into the bay. Keep the rough
// hollows as uncultivated slivers, not a line across the footpath.
export const terrace=x=>47.1-.15*(x+27)+1.7*sin(x*.137+.28)
const lee=x=>11.25-.19*x+1.2*sin(x*.143)
export function grassMargin(x,z){
 // Shallow banks gather unequal scallops of herbs at each bend. Move
 // the planting limit with the paint so a field never ends ruler-straight.
 const px=x+.54*sin(.87*z+.37*x)+.27*cos(z*2.11-.87*x)+.132*sin(4.9*z+x*2.65)
 const pz=z+.61*cos(.67*x+.56*z)+.233*sin(1.97*x-.491*z)+.127*sin(4.51*x+3.24*z)
 const d=abs(px-swale(z))
 const wet=(1-smooth(d,1.26,2.83+.41*cos(z*.49)))*smooth(z,-16,7)
 const left=(1-smooth(abs(pz-west(x)),.59,1.74))*smooth(-x,17,21)
 const right=(1-smooth(abs(pz-east(x)),.71,2.32))*smooth(x,10,16)
 const middle=(1-smooth(abs(pz-crossSlope(x)),.67,1.84))*(1-smooth(abs(x+4.5),6.3,9.3))
 const nearTown=(1-smooth(abs(pz-headgate(x)),.83,2.41))*smooth(-x,7.65,12.3)
 const bend=1.21+.83*sin(.244*x-1.89)+.53*cos(.413*x)
 const lip=(1-smooth(abs(pz-terrace(x)),bend,bend+1.72))*smooth(-x,14,25)
 const foot=(1-smooth(abs(pz-lee(x)),.77,3.2))*smooth(-x,26,35)
 // A shallow unseeded turning space on the uphill side. The
 // uneven lip lets the last row stand out against the darker herbs.
 const turn=smooth(z+.07*sin(z*4.+x*4.)-.27*x-.11*sin(2*x),109.32,109.93)
  *(1-smooth(z,111.3,113.7))*smooth(-x,.014,.654)*(1-smooth(-x,4.36,6.87))
 return max(wet,left,right,middle,nearTown,lip,foot,turn)
}
// Give the exposed bank a separate brush load. Reuse the existing
// earth pigment at two physical scales, including in gaps in the grass.
export function paintBanks(ground,pastureSoil){
 const {geometry,material}=ground.mesh
 const p=geometry.attributes.position,area=new Float32Array(p.count)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i)
  area[i]=max(grassMargin(x,z),pastureSoil(x,z))
 }
 // Pull the muted ground colour a couple of steps under the cut
 // stems. The edge stays irregular and the actual sowing mask stays put.
 const stride=geometry.parameters.widthSegments+1,previous=new Float32Array(p.count)
 for(const weight of [.48,.67,.61]){
  previous.set(area)
  for(let i=stride+1;i<p.count-stride-1;i++){
   const col=i%stride
   if(!col||col===stride-1||previous[i]>=weight)continue
   area[i]=max(previous[i],weight*max(previous[i-1],previous[i+1],previous[i-stride],previous[i+stride]))
  }
 }
 geometry.setAttribute('bankGrass',new T.BufferAttribute(area,1))
 material.defines.PAINTED_BANKS=1
}
// Small pockets lean together under their own weight. Wind still travels
// through both standing and lodged grain with the same world-space phase.
export function flattened(x,z){
 const pressure=sin(x*.581+z*.183)+.76*cos(z*.639-x*.066)+.54*sin(.923*x+.684*z)
 return smooth(pressure,1.49,2.38)*(.73+.22*sin(1.28*x+1.01*z))
}

// A broad hand-painted load per parcel, shorter strokes across its grade,
// and patches of darker stubble. Reuse the ground atlas for distant fields
// and the same process for grassy margins on the walkable ground.
export function margins(map,bounds,outer=false){
 const [x0,z0,x1,z1]=bounds,canvas=map.image
 const m=canvas.width/(x1-x0)
 const ctx=canvas.getContext('2d')
 ctx.save()
 ctx.setTransform(1,0,0,canvas.height/(z1-z0)/m,0,0)
 let state
 const rand=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
 const stroke=dryStroke(ctx,x0,z0,m,.8/m,rand,true)
 const verge=['4a542c','62632c','788038','90914c','636e39','928339','ab9347']
 const cuts=['aa7736','bf873c','bd924a','c28b3e','ddab56','e2b262','cc9956']
 const hay=['cf943f','dba246','e8ac48','f0bd62','e6b15a','eebf69','f4c96a']
 const ripe=['d9a54c','eab858','ebbc5e','f2cb7d','edb951','d7a04a','f1c478']
 const green=['726d38','8b843e','a5934e','9b9246','b99d4b','908348']
 const palettes=[cuts,hay,ripe,green,hay,ripe,hay]
 function plot(x,z){
  // Unequal parcels share a boundary. A field has one dominant grain
  // direction, with interruptions at thickets, dips and turning rows.
  const a=x+.27*z+5.83*sin(z*.038+x*.016)+1.62*cos(z*.142)
  const b=z-.16*x+4.74*cos(x*.055+z*.015)+.93*sin(.194*x+.18*z)
  const col=floor((a+164)/53),row=floor((b+452+col*8)/38)
  const parcel=Math.abs(Math.imul(col,146947)+Math.imul(row,27483)+col*row)
  const edge=min(abs(a+164-col*53),abs(b+452+col*8-row*38))
  const hedge=edge<1.9&&sin(.13*x+z*.08)+.6*cos(.19*z-.21*x)>.06
  return {colors:hedge?verge:palettes[parcel%palettes.length],angle:.43*sin(parcel)+.12*cos(z*.14)}
 }
 // Keep large contiguous areas of straw, pale ripe grain and green
 // regrowth. The oblique edges follow the land and disappear at the
 // bends. Shorter loaded strokes will break up each broad shape.
 const pale=['f4c768','e8b35f','d3933f','fad17c','e8a951','ffd47e']
 const brass=['a16b32','c88d37','cc913e','e49f3e','d39b49','b48032']
 const oats=['737733','919047','a39c4f','afa851','858942','ac984f']
 const coastal=['566535','758043','828649','808445','788238','676c3a']
 function paddock(x,z){
  const r=z-terrace(x)+.24*sin(.68*x+z*.56)
  const f=z-lee(x)+.31*cos(x*.42+z*.31)
  const back=z-.28*x+2.4*cos(.084*x+z*.065)+.64*sin(.49*x+.173*z)
  if(x<-15&&r<1&&r>-4.15+1.1*sin(.21*x))return [oats,.81,-.16]
  if(x<-17&&r<0&&z>headgate(x))return [pale,.81,.05]
  if(x<-16&&z<headgate(x)&&f>0)return [brass,.82,-.19]
  if(x<-18&&f<0&&f>-7.34-2.88*sin(.13*x))return [oats,.89,-.21]
  if(x<-18&&f<0&&back<-5.6&&back>-12.84)return [coastal,.88,.24]
  if(x<-4&&back<-10)return [pale,.94,.28]
  if(x>3&&z>east(x)&&z<east(x)+3.41+1.25*cos(.14*x))return [oats,.65,-.23]
  if(x>12&&z<east(x))return [brass,.67,.19]
  if(x<-12&&z>west(x)&&z<west(x)+7+.65*sin(.32*x))return [brass,.78,.14]
  if(z<crossSlope(x)&&x>-12&&x<13&&z>48)return [pale,.76,.061]
  if(z>70&&back<96)return [brass,.43,-.18]
 }
 // Paint the same paddocks across the join to the horizon mesh.
 const step=outer?1.91:1.23
 for(let i=floor(x0/step);i*step<x1;i++)for(let j=floor(z0/step);j*step<z1;j++){
  state=19143^Math.imul(i,293843)^Math.imul(j,2672911)
  const x=(i+rand())*step,z=(j+rand())*step
  if(outer&&(abs(x)>151||z< -88||z>166||abs(x)<59&&abs(z-48)<91))continue
  if(z<41&&abs(x)<24)continue
  const field=paddock(x,z)
  if(!field)continue
  const [colors,opacity,bearing]=field
  for(let k=0;k<3;k++){
   const a=bearing+rand(-.17,.18)
   const w=rand(2.56,6.92)*step
   const y=z+rand(-1,1)*step
   const ink='#'+colors[floor(rand()*colors.length)]
   stroke(x,y,w,rand(.51,2.28)*step,a,ink,opacity*rand(.61,1))
   if(rand()>.65)stroke(x,y+.26,w*rand(.88,1.5),rand(.07,.28)*step,a,ink,opacity)
  }
 }
 const passes=outer?[[4.7,18,.88],[3.07,9.9,.86],[2.79,5.7,.91]]:[[.66,2.15,.84],[.35,1.24,.93]]
 for(const [cell,len,strength] of passes){
  for(let i=floor(x0/cell);i*cell<x1;i++)for(let j=floor(z0/cell);j*cell<z1;j++){
   state=17107^Math.imul(i,648127)^Math.imul(j,52399831)^floor(len*71)
   const x=(i+rand())*cell,z=(j+rand())*cell
   if(outer&&(z< -115||abs(x)<61&&abs(z-48)<93))continue
   const amount=outer?smooth(max(abs(x)-64,abs(z-48)-96),0,51):grassMargin(x,z)
   if(amount<.02)continue
   const {colors,angle}=outer?plot(x,z):{colors:verge,angle:abs(x-swale(z))<3?1.48:.05}
   const w=rand(.51,1.46)*len
   const ink='#'+colors[floor(rand()*colors.length)]
   stroke(x,z,w,w*rand(.15,.44),angle+rand(-.35,.41),ink,amount*strength*rand(.67,1))
   if(rand()<.52)stroke(x,z+w*.067,w*rand(.55,1.5),w*.036,angle+rand(-.08,.06),ink,amount*.75)
  }
 }
 if(!outer){
  const soil=['8a6947','a08256','c4965d','b79862','bf985c','cfa868']
  for(let i=0;i<18400;i++){
   state=14691^Math.imul(i,369017)
   const x=rand(-21,23),z=rand(-9,32)
   const d=Math.hypot(x*.97,z-5.2)
   const bed=1-smooth(d,9,19)
   const cover=1-smooth(d,15,25)
   if(cover<.01)continue
   const colors=rand()<.07+.81*bed?soil:verge
   const len=rand(.26,1.89),ink='#'+colors[floor(rand()*colors.length)]
   stroke(x,z,len,len*rand(.13,.43),rand(-.74,.46),ink,cover*rand(.49,1))
  }
 }
 ctx.restore()
 map.needsUpdate=true
}
