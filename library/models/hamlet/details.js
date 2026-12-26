import {mason,TAU,V,tint,timber,nearBlack,iron,brass,fired} from './mason.js'
import {CLAY,GREEN,OAK,IRON,FLAME} from '../../../src/materials/house-paint.js'
import {emitter} from '../../../src/lighting/local-lights.js'
const {sin,cos}=Math
function lamp(m,x,y,z){
 const {cyl,bar,brick,face,local,world}=m
 local(x,y,z,0,()=>{
  const metal=0x50382b
  bar(V(0,.43,-.051),V(0,.483,.526),.058,.057,metal,IRON)
  bar(V(0,.149,0),V(0,.441,.308),.038,.038,metal,IRON)
  cyl(V(0,.286,.37),V(0,.482,.37),.018,.018,iron,IRON,6)
  cyl(V(0,-.161,.37),V(0,.111,.37),.104,.152,0xe8a144,FLAME,6)
  for(let j=0;j<6;j++){
   const a=TAU*j/6
   bar(V(.105*cos(a),-.169,.37+.105*sin(a)),V(.149*cos(a),.121,.37+.149*sin(a)),.017,.019,metal,IRON)
  }
  cyl(V(0,.101,.37),V(0,.257,.37),.219,.042,0x734133,IRON,6)
  cyl(V(0,.242,.37),V(0,.289,.37),.061,.048,brass,IRON,7)
  cyl(V(0,-.204,.37),V(0,-.149,.37),.057,.134,metal,IRON,6)
  emitter(m.parent,world(V(0,0,.37)),0xff972f,2.7,1.337,{power:1})
 })
}
function tun(m,h,w){
 const {r,face,cyl,fine}=m
 const p=(i,v,b=1)=>V(cos(TAU*i/14)*w*b,h*v,sin(TAU*i/14)*w*b)
 for(let i=0;i<14;i++){
  const ink=tint(0x98633a,r(.719,1.108))
  for(const [u,v,k,t] of [[.01,.479,.852,1],[.479,1.,1.,.86]]){
   face([p(i,u,k),p(i+1,u,k),p(i+1,v,t),p(i,v,t)],ink,OAK)
  }
 }
 cyl(V(0,.94*h,0),V(0,h-.019,0),.87*w,.842*w,0xb07f49,OAK,14)
 for(const [v,k] of [[.065,.89],[.262,.968],[.759,.966],[.96,.894]]){
  cyl(V(0,(v-.031)*h,0),V(0,(v+.031)*h,0),w*k*1.026,w*k*1.036,0x483b32,IRON,14)
 }
}
function jug(m,s){
 const {cyl}=m
 for(const [y,t,u,v,k] of [[0,.29,.13,.226,0xa95532],[.29,.411,.226,.136,0xbb6441],[.411,.498,.136,.168,0x904935],[.477,.526,.18,.192,0xb35932],[.526,.528,.131,.131,0x3a2423]]){
  cyl(V(0,y*s,0),V(0,t*s,0),u*s,v*s,k,CLAY,12)
 }
}
// A dark, low louvred roof vent breaks the expanse of the hip.
function dormer(m,height=1){
 const {face,bar,box,cyl,local,r,pick}=m
 local(-1.817,5.954+1.103*(height-1),1.792,-.023,()=>{
  const a=V(-.524,-.448,.277),b=V(.524,-.448,.277),c=V(.524,.362,.277),d=V(-.524,.362,.277),e=V(-.041,.821,.277)
  face([a,b,c,e,d],0x533433,OAK)
  for(const s of [-1,1]){
   const q=s<0?a:b,f=s<0?d:c
   face([q,f,V(s*.524,.362,-1.002),V(s*.524,-.448,-1.002)],0x613834,OAK)
   bar(q,f,.113,.114,0x694331)
   const p=(t,z)=>V(s*.732*t-.041*(1-t),.922-.621*t-.057*sin(t*Math.PI)-.045*z,z)
   for(let i=0;i<3;i++){
    const z=.507-i*.508
    const A=p(0,z),B=p(1,z),C=p(1,z-.557),D=p(0,z-.557)
    face([A,B,C,D],0x7b3329,CLAY)
    for(let j=0;j<3;j++){
     const u=j/3,v=(j+1)/3
     const q=p(u,z+.025),f=p(v,z+.025)
     q.y+=.02;f.y+=.038
     face([q,f,p(v,z-.518),p(u,z-.518)],pick(fired),CLAY)
    }
   }
   bar(p(0,.513),p(1,.513),.077,.114,0x553329)
   bar(p(1,.457),p(1,-.984),.136,.158,0x542e26)
   bar(V(s*.443,.319,.31),V(-.04,.746,.31),.083,.105,0x93613c)
  }
  cyl(V(-.034,.917,.61),V(-.036,.983,-1.04),.089,.084,0x71362b,CLAY,7)
  box(0,.115,.31,.655,.469,.054,nearBlack)
  for(let j=0;j<4;j++){
   const y=-.049+j*.113
   bar(V(-.33,y,.394),V(.33,y+.028,.394),.056,.112,r()<.56?0x74503a:0x683e2b,OAK)
  }
 })
}
export function ornaments(root,mat,height=1,windowBox=false){
 const m=mason(root,mat,70750)
 const {bar,brick,local,box,cyl,r,pick,fine}=m
 lamp(m,-2.043,1.693,2.778)
 dormer(m,height)
 local(-2.556,0,3.366,.164,()=>tun(m,.821,.352))
 local(-2.128,0,3.683,.261,()=>jug(m,1.039))
 local(-3.027,0,3.641,.346,()=>jug(m,.816))
 local(2.011,2.933,3.016,0,()=>{
  for(let j=0;j<2;j++)bar(V(-.669,j*.109,.109),V(.667,j*.109+.024,.09),.108,.076,0x704230)
  box(0,.091,-.014,1.32,.2,.237,0x513327)
  for(const s of [-1,1]){
   bar(V(s*.46,-.257,-.277),V(s*.46,-.042,.089),.085,.074,0x60402c)
   bar(V(s*.564,-.015,.142),V(s*.564,.168,.128),.047,.037,iron,IRON)
  }
 })
 // At street scale the planter is part of the facade. In the specimen,
 // courtyard.js supplies finer foliage around the same oak box.
 if(windowBox)planter(m)
 // A weathered plank and an old wagon wheel kept beneath the side eaves.
 local(4.327,0,-.502,1.472,()=>{
  for(let j=0;j<3;j++){
   const x=.49+j*.126
   bar(V(x,.027,.293),V(x+.089,r(.986,1.427),-.136),.118,.044,pick(timber))
  }
  const spoke=(a,d)=>V(cos(a)*d-.037,.526+sin(a)*d,.264-.147*sin(a))
  for(let j=0;j<18;j++){
   const a=j*TAU/18,b=(j+1)*TAU/18
   bar(spoke(a,.494),spoke(b,.494),.091,.088,0x895339)
   bar(spoke(a,.536),spoke(b,.536),.029,.092,iron,IRON)
   if(!(j%2))bar(spoke(a,.048),spoke(a,.498),.036,.041,0x784a2a)
  }
  cyl(V(-.035,.557,.166),V(-.035,.466,.408),.116,.087,0x895031,OAK,9)
 })
 m.finish('窗台与屋檐')
}

function planter(m){
 const {r,face,bar,local,pick}=m
 local(2.011,3.094,3.063,0,()=>{
  for(let j=0;j<27;j++){
   const x=r(-.62,.62),h=r(.103,.357),z=r(-.066,.112)
   const top=V(x+r(-.076,.065),h,z)
   bar(V(x,-.041,.008),top,.017,.018,0x566b39,OAK)
   for(let k=0;k<4;k++){
    const p=V(x,r(0,.162),z),u=V(r(-.167,.153),r(-.047,.139),r(.046,.107))
    const b=V(.044,-.049,.009)
    face([p,p.clone().add(u).add(b),p.clone().addScaledVector(u,1.5),p.clone().add(u).sub(b)],pick([0x406236,0x72903c,0x63782c]),GREEN)
   }
   const hue=pick([0xc73320,0xcd381d,0xe34822,0xd84428,0xffaf48])
   for(let i=0;i<5;i++){
    const a=TAU*i/5,u=V(.067*cos(a),.079*sin(a),r(.018,.087))
    const q=top.clone().add(u)
    const side=V(-.041*sin(a),.038*cos(a),.024)
    face([top,q.clone().add(side),q.clone().addScaledVector(u,.329),q.clone().sub(side)],tint(hue,r(.814,1.219)),GREEN)
   }
  }
 })
}
