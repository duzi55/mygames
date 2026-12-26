import {V,tint} from './mason.js'
import {OAK,CHALK,IRON,ROCK,GLASS} from '../../../src/materials/house-paint.js'

export const oak=0x62402f,beam=0x462e28,iron=0x29242c,ashlar=0xbaa283

// A wall-local frame, with the space in front of the facade along +Z.
export function walls(m,w,d,visit){
 for(let i=0;i<4;i++){
  const half=(i%2?w:d)/2,angle=i*Math.PI*.5
  m.at(Math.sin(angle)*half,0,Math.cos(angle)*half,angle,()=>visit(i%2?d:w,i))
 }
}

// Ring of stone voussoirs and a recessed opening. Each cap projects from
// the wall, so the inner reveals, frame and sill all have their own normals.
export function arch(m,x,y,w,h,ink=ashlar,depth=.14,thick=.115,door=false){
 const {at,block,face,level,r}=m
 const radius=w/2,shoulder=h-radius,count=w>1.15?11:7
 at(x,y,0,0,()=>{
  const curve=(i,off,z)=>V((radius+off)*Math.cos(i*Math.PI/count),shoulder+(radius+off)*Math.sin(i*Math.PI/count),z)
  const inside=[V(-radius,0,.017),V(radius,0,.017)]
  for(let j=0;j<=count;j++)inside.push(curve(j,0,.017))
  face(inside,door?0x392821:0x26222a,door?OAK:IRON)
  level(1,()=>{
   for(const side of [-1,1])
    block(side*(radius+thick*.5),shoulder*.5,depth*.45,thick,shoulder,depth*1.1,ink,ROCK)
   for(let j=0;j<count;j++){
    const key=j===Math.floor(count/2)
    const t=thick*(key?1.4:1),z=depth+(key?.043:r(-.012,.014)),col=tint(ink,r(.78,1.12))
    face([curve(j,0,z),curve(j,t,z),curve(j+1,t,z),curve(j+1,0,z)],col)
    for(const off of [0,t])face([curve(j,off,-.007),curve(j,off,z),curve(j+1,off,z),curve(j+1,off,-.007)],col)
    if(key)for(const k of [j,j+1])face([curve(k,0,z),curve(k,t,z),curve(k,t,0),curve(k,0,0)],col)
   }
   if(!door){
    block(0,.012,depth*.52,w+thick*3.5,thick*.84,depth*1.7,ink,ROCK)
    block(0,shoulder*.51,.024,w*.72,shoulder*.88,.016,r()<.48?0x443330:0x2b2937,r()<.45?GLASS:IRON)
    block(0,shoulder*.51,.06,.042,shoulder,.067,beam)
    block(0,shoulder*.76,.06,w,.05,.062,beam)
   }else{
    for(const s of [-1,1]){
     block(s*w*.237,shoulder*.5,.035,w*.456,shoulder,.045,oak,OAK)
     for(const a of [.19,.8])block(s*w*.27,shoulder*a,.075,.4*w,.074,.04,iron)
    }
    block(0,shoulder,.063,w,.116,.094,beam)
    level(2,()=>{
     for(const s of [-1,1]){
      block(s*.109,.94,.079,.115,.173,.044,iron)
      block(s*.106,.95,.122,.065,.062,.069,0xb88743)
      for(let j=0;j<3;j++)block(s*(.055+j*.156)*w,.19*shoulder,.102,.032,.035,.027,ashlar)
     }
    })
   }
  })
 })
}

export function chimney(m,x,y,z,w=.69){
 const {block,r,level}=m
 const col=tint(0xb69c78,r(.91,1.14))
 block(x,y-1.48,z,w,2.96,w*.88,col,CHALK)
 block(x,y-.05,z,w+.16,.17,w+.16,0x765142,ROCK)
 block(x,y+.047,z,w*.68,.146,w*.66,0x453238)
 level(1,()=>{
  for(const s of [-1,1])block(x+s*w*.34,y+.14,z,.122,.22,w*.8,ashlar)
  block(x,y+.254,z,w+.144,.102,w+.084,0x873f30)
 })
}

export function corners(m,w,h,d,ink=ashlar){
 const {level,r,block}=m
 level(1,()=>{
  for(const a of [-1,1])for(const b of [-1,1]){
   let y=0
   for(let j=0;y<h-.09;j++){
    const t=Math.min(r(.26,.51),h-y)
    if(r()<.69||y<.85||y>h-1){
     const w1=j%2?.28:r(.39,.62),d1=j%2?r(.42,.6):.3
     block(a*(w-w1+.072)/2,y+t*.5,b*(d-d1+.077)/2,w1,t-.018,d1,tint(ink,r(.79,1.17)),ROCK)
    }
    y+=t
   }
  }
 })
}

export function steps(m,x,w,n=2){
 for(let j=0;j<n;j++){
  const h=(n-j)*.14
  m.block(x,h*.5,(j+.5)*.32,w+.19*j,h,.34,tint(0xb29a7c,m.r(.91,1.1)),ROCK)
 }
}
