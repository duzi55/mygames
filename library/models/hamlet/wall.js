import {V,tint,timber,rubble,nearBlack,iron,brass} from './mason.js'
import {CHALK,OAK,ROCK,IRON,GLASS} from '../../../src/materials/house-paint.js'

const cream=0xd4bf99
function plaster(m,x0,x1,y0,y1,height,ink){
 if(x1-x0<.01||y1-y0<.01)return
 const contact=y=>y<.71?.69:y>height-.369?.65:.99
 const yb=[y0,...[.779,height-.435].filter(v=>v>y0&&v<y1),y1]
 for(let j=1;j<yb.length;j++){
  const a=yb[j-1],b=yb[j]
  m.face([V(x0,a,0),V(x1,a,0),V(x1,b,0),V(x0,b,0)],ink,CHALK,{ao:[contact(a),contact(a),contact(b),contact(b)]})
 }
}
function shutters(m,w,h,flags,col){
 const {local,box,bar,brick,r,fine}=m
 for(const s of [-1,1]){
  const code=flags[s>0?1:0]
  if(code<0)continue
  const angle=s*code,sign=-s
  local(s*(w*.5+.053),0,.075,angle,()=>{
   if(m.street){
    const u=w*.24*sign
    bar(V(u,0,0),V(u+r(-.026,.021),h,0),w*.479,.079,tint(col,r(.91,1.13)))
    for(const t of [.162,h-.141])box(u,t,0,w*.49,.084,.123,tint(col,.768))
    return
   }
   for(let j=0;j<3;j++){
    const x=(j+.5)*w/6*sign
    const a=V(x,r(-.038,.022),0),b=V(x+r(-.011,.011),h+r(-.018,.032),0)
    bar(a,b,w/6-.003,.053,tint(col,r(.85,1.147)),OAK,1,.016)
    fine(()=>{
     for(let k=0;k<3;k++){
      const u=x+r(-.049,.048),y=r(.05,.773)*h
      const z=code>1.4?-.032:.032
      bar(V(u,y,z),V(u+.004,y+r(.05,.231)*h,z),r(.006,.019),.004,tint(col,r(.71,1.46)),OAK,.19)
     }
    })
   }
   for(const y of [.152,h-.15]){
    box(.246*w*sign,y,0,w*.492,.089,.113,tint(col,.79))
    brick(sign*.029,y,0,.083,.122,.133,iron,IRON)
   }
   bar(V(sign*.027,.203,-.041),V(sign*.446*w,h-.178,-.041),.057,.053,tint(col,.836))
  })
 }
}

function windowBay(m,{w,h,flags,paint,arch=false,mullion=true}){
 const {face,box,local,bar,brick,fine,r,pick,contact}=m
 const X=w*.5,Z=-.241
 const a=V(-X,0,0),b=V(X,0,0),c=V(X,h,0),d=V(-X,h,0)
 const deep=p=>p.clone().add(V(0,0,Z))
 const rim=[a,b,c,d]
 for(let j=0;j<4;j++){
  const p=rim[j],q=rim[(j+1)%4]
  face([p,q,deep(q),deep(p)],0xab8c67,ROCK,{ao:[.88,.88,.55,.55]})
 }
 box(0,h*.5,Z-.043,w+.066,h+.04,.092,0x39242a)
 for(const s of [-1,1])box(X*s,h*.5,-.156,.088,h+.04,.117,0x513527)
 for(const t of [.017,h-.011,h*.623])box(0,t,-.163,w+.046,.061,.09,0x66432c)
 if(mullion)bar(V(-.016,0,-.144),V(.009,h,-.158),.052,.064,0x795239)
 for(const s of [-1,1])for(const [f,t] of [[.028,.608],[.626,.978]]){
  const x=s<0?-X+.025:.014,q=s<0?-.014:X-.025
  const ink=pick([0x20242e,0x34383a,0x253141,0x363d40])
  face([V(x,h*f,Z+.02),V(q,h*f,Z+.02),V(q,h*t,Z+.02),V(x,h*t,Z+.02)],ink,GLASS)
 }
 if(arch){
  // Fan of roughly fitted voussoirs around the round-headed upper light.
  const z=.131,rise=w*.389,cy=h-rise
  for(let j=0;j<9;j++){
   const P=(i,k,t)=>V((X+k)*Math.cos(i*Math.PI/9),cy+(rise+k)*Math.sin(i*Math.PI/9),t)
   const width=j===4?.232:r(.126,.174),col=pick(rubble)
   const q=[P(j,0,z),P(j+1,0,z),P(j+1,width,z),P(j,width,z)]
   face(q,col,ROCK)
   for(const k of [0,width])face([P(j,k,z),P(j+1,k,z),P(j+1,k,k?-.015:Z),P(j,k,k?-.015:Z)],col,ROCK)
   const p=P(j,0,.009),b=P(j+1,0,.009)
   face([p,b,V(b.x,h+.068,.009),V(p.x,h+.068,.009)],cream,CHALK)
  }
  for(const s of [-1,1]){
   for(let i=0;i<3;i++)brick(s*(X+.075),(i+.5)*cy/3,.044,.16,cy/3,.165,pick(rubble))
  }
 }else{
  bar(V(-X-.204,h+.078,.028),V(X+.164,h+.075,.013),.159,.196,pick(timber),OAK,.86)
  if(flags)shutters(m,w,h,flags,paint)
 }
 brick(0,-.074,.024,w+.373,.146,.493,0xb69a73,ROCK,.08)
 if(w>.68)for(const s of [-1,1])brick(s*X*.732,-.183,.053,.115,.138,.187,0x958165)
}
function door(m,w,h){
 const {box,bar,brick,face,cyl,pick,r,fine,contact}=m
 const R=w/2,cy=h-R,Z=-.272,count=11
 const P=(i,k,z)=>V((R+k)*Math.cos(i*Math.PI/count),cy+(R+k)*Math.sin(i*Math.PI/count),z)
 for(let j=0;j<count;j++){
  const k=j===5?.317:r(.213,.267),z=r(.083,.165),ink=pick(rubble)
  const a=P(j,0,z),b=P(j+1,0,z),c=P(j+1,k,z),d=P(j,k,z)
  const back=p=>V(p.x,p.y,Z)
  face([a,b,c,d],ink)
  face([a,b,back(b),back(a)],ink,ROCK,{ao:[1,1,.52,.52]})
  face([d,c,back(c),back(d)],ink)
  const p=P(j,0,.001),q=P(j+1,0,.001)
  face([p,q,V(q.x,h+.081,.001),V(p.x,h+.081,.001)],cream,CHALK)
  for(const s of [j,j+1])face([P(s,0,z),P(s,k,z),P(s,k,-.047),P(s,0,-.047)],ink)
 }
 for(const s of [-1,1]){
  for(let i=0;i<6;i++){
   const width=r(.194,.302)
   brick(s*(R+width*.44),(i+.5)*cy/6,-.054,width,cy/6,.440,pick(rubble),ROCK,.041)
  }
  brick(s*(R+.122),cy-.016,-.011,.344,.126,.41,0xc2a77d)
 }
 const back=[V(-R,-.008,Z),V(R,-.008,Z)]
 for(let j=0;j<=count;j++)back.push(P(j,0,Z))
 contact(.619,()=>face(back,0x472b27,OAK))
 const plankCount=m.street?6:10
 for(let i=0;i<plankCount;i++){
  const x=(i-(plankCount-1)*.5)*w/plankCount,t=cy+Math.sqrt(Math.max(0,R*R-x*x))
  box(x,t*.5,Z+.023,w*.94/plankCount,t-.015,.048,tint(0x774126,r(.749,1.082)),OAK,.012)
 }
 for(const s of [-1,1]){
  for(const y of [.27,cy-.116]){
   box(s*R*.558,y,Z+.068,R*.846,.074,.033,iron,IRON)
   fine(()=>{
    for(let j=0;j<4;j++){
     const x=R*s*(.193+.23*j)
     cyl(V(x,y,Z+.081),V(x,y,Z+.107),.017,.016,0xc38140,IRON,5)
    }
   })
  }
  box(s*.108,.946,Z+.08,.117,.164,.026,iron,IRON)
  cyl(V(s*.108,.977,Z+.092),V(s*.108,.977,Z+.163),.034,.046,brass,IRON)
 }
 box(0,.83,Z+.062,.044,1.66,.048,nearBlack)
}
// Behind the small broken dabs sit larger islands of exposed masonry.
// Their edges follow the corners, sills and bottom of the old lime render.
function weather(m,w,h,holes){
 const {face,r,pick,brick,fine,contact}=m
 const X=w/2
 const occupied=(x,y)=>holes.some(q=>Math.abs(x-q.x)<q.w*.5+.213&&y>q.y-.188&&y<q.y+q.h+.184)
 fine(()=>{
  for(let i=0;i<w*(m.street?.654:1.78);i++){
   const a=r(-X+.21,X-.238),b=r()<.45?r(.29,1.324):r(.434,h-.47)
   if(occupied(a,b))continue
   const n=m.street?r(3,9):r(4,17)
   for(let j=0;j<n;j++){
    const x=a+r(-.282,.212),y=b+r(-.229,.211)
    if(occupied(x,y)||Math.abs(x)>X-.26)continue
    const W=r(.046,.259),H=r(.024,.135)
    const P=(u,v)=>V(x+W*u,y+H*v,.008+.00041*j)
    const ink=pick([0xb9a57e,0xbf9e77,0xa88f6e,0xc6b589,0xe6d6af,0xdbb590,0x8e7b68])
    face([P(0,0),P(1,.04),P(.91,.5),P(1.19,.841),P(.74,1),P(.05,.93)],ink,CHALK)
   }
  }
  for(let i=0;i<w*.964;i++){
   let x=r(-X+.212,X-.224),y=r(.529,h-.16)
   for(let j=0;j<r(4,13);j++){
    if(occupied(x,y)||y<.27||Math.abs(x)>X-.08)break
    const t=r(.046,.14),z=r(-.068,.061)
    face([V(x,y,.011),V(x+.013,y,.011),V(x+z+.008,y-t,.011),V(x+z,y-t,.011)],0x877462,ROCK)
    x+=z;y-=t
   }
  }
 })
 for(let j=0;j<(m.street?2:4);j++){
  let x=-X
  while(x<X-.056){
   const d=Math.min(X-x,m.street?r(.379,.78):r(.21,.634)),y=.123+.219*j+.018*Math.sin(8*x)
   const fade=.43+.266*Math.sin(3.24*x)+.186*Math.sin(9.16*x+.306)
   if((j===0||y<fade)&&!occupied(x+d/2,y)){
    brick(x+d/2,y,r(-.022,.021),d,r(.207,.242),r(.133,.26),pick(rubble))
   }
   x+=d
  }
 }
 for(const sign of [-1,1]){
  let y=.086
  for(let j=0;y<h-.169;j++){
   const d=j%2?r(.26,.441):r(.473,.62),t=Math.min(h-y,r(.223,.381))
   if(r()<.53||y<1.33||y>h-.639){
    brick(sign*(X-d*.457),y+t*.5,-.087,d,t,r(.223,.367),tint(pick(rubble),r(.94,1.14)),ROCK,.047)
   }
   y+=t
  }
 }
}
export function facade(m,width,bays,h=4.899,ink=cream){
 const holes=bays.map(([x,y,w,h,type,flags,paint])=>({x,y,w,h,arch:type==='arch',door:type==='door',custom:typeof type==='function'?type:null,flags,paint}))
 const rows=[0,...new Set(holes.flatMap(q=>[q.y,q.y+q.h]).sort((a,b)=>a-b)),h]
 for(let j=0;j<rows.length-1;j++){
  let left=-width/2
  const y=rows[j],top=rows[j+1]
  for(const hole of holes.filter(q=>q.y<=y&&q.y+q.h>=top).sort((a,b)=>a.x-b.x)){
   plaster(m,left,hole.x-hole.w*.5,y,top,h,ink)
   left=hole.x+hole.w/2
  }
  plaster(m,left,width/2,y,top,h,ink)
 }
 m.box(0,h+.011,-.128,width,.166,.309,0x583629)
 for(const q of holes){
  m.aperture(q.x,q.y,q.w,q.h)
  m.local(q.x,q.y,0,0,()=>{
   if(q.custom)q.custom(m,q)
   else if(q.door)door(m,q.w,q.h)
   else windowBay(m,q)
  })
 }
 weather(m,width,h,holes)
}
