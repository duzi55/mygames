import {V,tint} from './mason.js'
import {CHALK,ROCK,OAK} from '../../../src/materials/house-paint.js'
import {arch,corners,beam} from './joinery.js'
import {roof} from './roof.js'

// The portal is an actual barrel vault. No wall crosses the passage.
export function gatehouse(m,{w=6.04,h=4.51,d=3.23,foot=0}={}){
 const {at,block,face,r,level}=m
 const cap=0xbca888,ink=0xccb899,radius=1.419,shoulder=1.888,steps=13
 const jamb=w*.5-radius
 for(const s of [-1,1]){
  const x=s*(radius+jamb*.5)
  block(x,(h-foot)*.5,0,jamb,h+foot,d,ink,CHALK)
  block(x,(.685-foot)*.5,0,jamb+.073,.685+foot,d+.126,0x9a8773,ROCK)
 }
 const curve=(i,t,z)=>V(Math.cos(i*Math.PI/steps)*(radius+t),shoulder+Math.sin(i*Math.PI/steps)*(radius+t),z)
 for(let i=0;i<steps;i++){
  const a=curve(i,0,-d/2),b=curve(i+1,0,-d/2),u=curve(i+1,0,d/2),v=curve(i,0,d/2)
  face([a,b,u,v],0x8a7461,ROCK)
  for(const s of [-1,1]){
   const p=curve(i,0,s*d/2),q=curve(i+1,0,s*d/2)
   face([p,q,V(q.x,h,q.z),V(p.x,h,p.z)],ink,CHALK)
   const y=s*(d/2+.163),t=i===6?.466:.321
   const col=tint(cap,r(.735,1.12))
   face([curve(i,0,y),curve(i+1,0,y),curve(i+1,t,y),curve(i,t,y)],col,ROCK)
   for(const off of [0,t])face([curve(i,off,y),curve(i+1,off,y),curve(i+1,off,s*d/2),curve(i,off,s*d/2)],col)
  }
 }
 corners(m,w,h,d,cap)
 roof(m,h,w,d,1.577,0x874435,.834)
 for(const s of [-1,1])at(0,0,s*d/2,s<0?Math.PI:0,()=>{
  for(const k of [-1,1]){
   block(k*(radius+.148),shoulder*.5,.069,.319,shoulder,.192,cap,ROCK)
   block(k*(radius+.148),shoulder,.092,.477,.159,.253,cap)
   arch(m,k*2.27,2.33,.456,1.138,cap,.152,.11)
   level(1,()=>block(k*2.27,1.538,.044,.161,.584,.167,beam,OAK))
  }
  level(1,()=>{
   for(let i=-4;i<=4;i++)block(i*.47,h-.202,.137,.157,.396,.426,beam)
  })
 })
}

// Retaining walls can follow a slope, including the coping and the piers.
export function curtain(m,from,to,top0,top1,base0,base1,width=.692,piers=true){
 const {at,block,face,level,r}=m
 const [x,z]=from,dx=to[0]-x,dz=to[1]-z,len=Math.hypot(dx,dz)
 const lerp=(a,b,t)=>a+(b-a)*t
 at(x,0,z,-Math.atan2(dz,dx),()=>{
  const stone=0xb0a085,blocks=Math.ceil(len/4)
  for(let j=0;j<blocks;j++){
   const lo=j/blocks,hi=(j+1)/blocks
   const a=lerp(top0,top1,lo),b=lerp(top0,top1,hi)
   const c=lerp(base0,base1,lo),d=lerp(base0,base1,hi)
   const l=len*lo,u=len*hi
   for(const s of [-1,1]){
    const v=s*width*.5
    face([V(l,c,v),V(u,d,v),V(u,b,v),V(l,a,v)],stone,ROCK)
    face([V(l,a-.17,v*1.21),V(u,b-.17,v*1.21),V(u,b,v*1.21),V(l,a,v*1.21)],0xad9270)
   }
   face([V(l,a,-width*.61),V(u,b,-width*.61),V(u,b,width*.61),V(l,a,width*.61)],0xb89e7a,ROCK)
   if(piers)block(l,(a+c)/2,0,.454,a-c+.127,width+.28,tint(stone,r(.86,1.03)),ROCK,.86)
   level(2,()=>{
    const n=Math.ceil((u-l)/.714)
    for(let k=0;k<n;k++){
     const t=(k+.5)/n
     block(lerp(l,u,t),lerp(a,b,t),0,(u-l)/n-.022,.098,width*1.235,tint(0xc2a883,r(.87,1.04)),ROCK)
    }
   })
  }
  for(const [l,a,c] of [[0,top0,base0],[len,top1,base1]])block(l,(a+c)*.5,0,.18,a-c,width,stone,ROCK)
 })
}
