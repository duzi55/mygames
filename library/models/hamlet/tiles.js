import {V,mix,tint,timber,fired,rubble} from './mason.js'
import {CHALK,OAK,CLAY,IRON,RIDGE} from '../../../src/materials/house-paint.js'
const {sin,cos,abs,max,min,round,floor}=Math

// Compact colour families on each slope. A course grows from the eaves
// toward the ridge. Each lower lip projects beyond the preceding tile.
export function courses(m,surface,width,crest,length,base=0x984331,hue=1){
 const {face,pick,bar,fine,r}=m
 const rows=Math.max(3,round(length/(m.street?.413:.326)))
 const P=(x,v,h=0)=>{
  const p=surface(x,v)
  p.y+=h
  return p
 }
 const band=t=>width*(1-t)+crest*t
 for(let i=0;i<rows;i++){
  const a=i/rows,b=(i+1)/rows
  const lo=band(a),hi=band(b)
  const n=Math.ceil(lo/(m.street?1.057:.59))
  for(let j=0;j<n;j++){
   const l=j/n,u=(j+1)/n
   const ink=tint(base,(m.street?.897:.728)+.082*sin(i+.37*j))
   const verts=[P(l,a),P(u,a),P(u,b),P(l,b)]
   if(hi<.001)verts.pop()
   face(verts,ink,CLAY)
  }
  fine(()=>{
   const count=max(1,round((lo+hi)*.5/(m.street?.352:.285))),offset=r(-.4,.36)
   const joints=Array.from({length:count+1},(_,i)=>i===0||i===count?i/count:(i+offset+r(-.157,.157))/count)
   for(let j=0;j<count;j++){
    const x=joints[j],z=joints[j+1],p=(x+z)*.5
    // Keep the brush direction down the pitch even on the hipped ends.
    const skew=sin(p*23+i*.46)*.04+.069*sin(p*9.45+i*.24)+.059*cos(p*6.7-i*1.35)
    const col=tint(r()<.71?base:pick(fired),hue*(r(.924,1.072)+skew))
    const lift=r(.031,.056),y0=a-r(.028,.238)/rows
    if(m.street){
     const A=P(x,y0+.029/rows,lift*.67),B=P(z,y0+r(-.031,.076)/rows,lift)
     const C=P(z,b+.014/rows,.011),D=P(x,b+.014/rows,.011)
     const uv=[[x*lo,y0*length],[z*lo,y0*length],[z*lo,b*length],[x*lo,b*length]]
     m.level(i===0?0:1,()=>{
      face(hi<.0001?[A,B,D]:[A,B,C,D],col,CLAY,{uv})
      if(!i||r()<.209){
       const down=V(0,i?-.024:-.054,0)
       face([A,B,B.clone().add(down),A.clone().add(down)],tint(col,r(.63,.91)),CLAY)
      }
     })
     continue
    }
    const lips=[
     P(x,y0+.06/rows,lift*.51),P(x+(z-x)*.166,y0+r(-.046,.072)/rows,lift*.872),
     P(x+(z-x)*.644,y0+r(-.041,.06)/rows,lift*1.137),
     P(z,y0+r(-.021,.095)/rows,lift*.7)
    ]
    const top=[P(z,b+.028/rows,.016),P(x,b+.028/rows,.016)]
    if(hi<.0001)top.splice(0,2,P(.5,b,.011))
    for(let h=0;h<3;h++){
     const A=lips[h],B=lips[h+1],C=top[0],D=top.at(-1)
     const t=[0,.166,.644,1]
     const q=mix(D,C,t[h]),e=mix(D,C,t[h+1])
     const uv=[[x*lo+t[h]*(z-x)*lo,y0*length],[x*lo+t[h+1]*(z-x)*lo,y0*length],
      [x*lo+t[h+1]*(z-x)*lo,b*length],[x*lo+t[h]*(z-x)*lo,b*length]]
     face(hi<.0001?[A,B,q]:[A,B,e,q],col,CLAY,{uv})
     const down=V(0,i?-.024:-.066,0)
     face([A,B,B.clone().add(down),A.clone().add(down)],tint(col,r(.633,.945)),CLAY)
    }
    if(r()<.23){
     const foot=mix(lips[1],lips[2],r(.22,.7)),peak=mix(top[0],top.at(-1),.49)
     const a=mix(foot,peak,.087),b=mix(foot,peak,r(.31,.876))
     a.y+=.004;b.y+=.004
     const v=lips[2].clone().sub(lips[1]).multiplyScalar(r(.078,.38))
     face([a,a.clone().add(v),b.clone().addScaledVector(v,.325),b],tint(col,r(.87,1.42)),CLAY)
    }
   }
  })
 }
 const count=Math.ceil(width/(m.street?.654:.456))
 for(let i=0;i<count;i++){
  const t=i/count,q=(i+1.013)/count,A=P(t,0,.005),B=P(q,0,.005)
  bar(A.clone().add(V(0,-.091,0)),B.clone().add(V(0,-.091,0)),.157,.138,pick(timber),OAK,1,.033)
  const b=P((t+q)/2,0,-.236),e=P((t+q)/2,.303,-.327)
  if(width>2.5&&length>2.56)bar(b,e,r(.119,.155),.176,pick([0x45312c,0x533027,0x412526]))
 }
}

// Half-round, lapped caps wrap both the hip and the central ridge.
export function caps(m,path,count,size,ridge=false,clay){
 const {r,pick,strip,face}=m
 for(let i=0;i<count;i++){
  const a=(i-.077)/count,b=(i+1.037)/count
  const p=path(a),q=path(b),axis=q.clone().sub(p).normalize()
  const u=V(0,1,0).cross(axis).normalize(),v=axis.clone().cross(u)
  const sections=m.street?3:5
  const ring=(P,R)=>Array.from({length:sections+1},(_,j)=>{
   const angle=3.59*(j/sections-.5)
   return P.clone().addScaledVector(u,R*sin(angle)).addScaledVector(v,R*cos(angle))
  })
  const width=size*r(.903,1.084)
  p.y+=.036;q.y+=.033
  const A=ring(p,width),B=ring(q,width*1.12),ink=tint(clay||pick(fired),ridge?r(.947,1.152):r(.818,1.052))
  strip(A,B,ink,RIDGE)
  face(A,tint(ink,.671),RIDGE);face(B,tint(ink,.727),RIDGE)
 }
}

export function hipRoof(m,height=1){
 const {bar,face,pick,r,fine}=m
 const W=4.705,D=3.291,top=1.723
 const peak=k=>V(top*k-.276,4.891+2.542*height+.143*k*k+.051*k-.041*sin(k*4.26),-.148+k*.058)
 const rim=(a,b)=>V(W*a+.023*cos(6*b+3*a),4.891+.054*cos(a*3.68+.644*b)+.117*a*a+.063*b*b-.109*a+.044*sin(5*b+7*a),D*b+.03*sin(6*a+b))
 const sheet=(a,b,t)=>{
  const p=mix(rim(a,b),peak(a),t)
  p.y-=.227*sin(t*Math.PI)+.044*sin(a*6+b*2.7)*t*(1-t)
  return p
 }
 for(const s of [-1,1]){
  // Front and back, with a displaced ridge and an unequal sweep at the corners.
  const main=(u,t)=>sheet(2*u-1,s,t)
  const hip=(u,t)=>sheet(s,2*u-1,t)
  courses(m,main,W*2,top*2,4.152,s===1?0x98432e:0x9d4934)
  courses(m,hip,D*2,0,4.061,0x9e4532)
  for(const [point,n] of [[main,20],[hip,15]]){
   const below=(u,t)=>point(u,t).add(V(0,-.157,0))
   for(let j=0;j<n;j++){
    const p=j/n,q=(j+1)/n
    face([below(p,0),below(q,0),below(q,.314),below(p,.314)],pick(timber),OAK)
   }
  }
  for(const b of [-1,1])caps(m,t=>sheet(s,b,t),14,.143)
 }
 caps(m,t=>peak(2*t-1),11,.178,true)
}

export function portico(m,x,y,w,d){
 const {bar,brick,face,local,pick,r,fine}=m
 local(x,0,0,0,()=>{
  const point=(t,b)=>V((t-.5)*w,y+.196*(t-.45)**2-.072*sin(t*5.08)+b*.677-.1*sin(b*3.14159),d-(d+.09)*b)
  courses(m,point,w,w,Math.hypot(d,.76),0x934131)
  for(let j=0;j<7;j++){
   const a=point(j/7,0),b=point((j+1)/7,0),c=point((j+1)/7,1),e=point(j/7,1)
   face([a,b,c,e].map(p=>p.clone().add(V(0,-.114,0))),pick(timber),OAK)
   bar(a.add(V(0,-.12,0)),e.add(V(0,-.14,0)),.108,.112,pick(timber))
  }
  for(const s of [-1,1]){
   const a=s*(w/2-.276),b=a+s*.079,Z=d-.321
   const h=point(.5+a/w,.11).y-.098
   brick(a,.192,Z,.359,.379,.387,0x9d8665)
   brick(a,.391,Z,.416,.11,.393,0xb7a283)
   bar(V(a,.35,Z),V(b,h,Z+.025),.196,.216,pick(timber),OAK,.888)
   bar(V(b,h-.725,Z),V(b-s*.56,h-.083,Z-.009),.119,.154,0x623b2a)
   bar(V(b,h-.806,Z-.018),V(b,h+.089,Z-.673),.139,.145,0x523428)
   bar(V(b,h-.099,Z),V(b,h+.477,.052),.149,.176,pick(timber))
   brick(b,h-.14,Z,.287,.216,.276,pick(timber),OAK)
   bar(V(a,.486,Z+.113),V(b,h-.266,Z+.132),.021,.019,0xa5744c,OAK,.49)
   fine(()=>{
    for(const v of [.48,h-.354])brick(a+(b-a)*v/h,v,Z,.201,.061,.23,0x473337,IRON)
   })
  }
  bar(V(-w/2+.089,y-.199,d-.235),V(w/2-.049,y-.084,d-.237),.177,.164,0x513126)
 })
}

export function chimney(m,x,z,y){
 const {local,r,brick,box,bar,face,pick,cyl}=m
 local(x,y,z,-.07,()=>{
  box(-.035,-1.306,0,.772,2.591,.752,0xd2b892,CHALK,.057)
  for(let j=0;j<6;j++)for(const s of [-1,1]){
   const X=s*(j%2?.249:.321),Y=-.337-j*.239
   brick(X,Y,.251,r(.226,.412),.21,r(.216,.374),pick(rubble))
  }
  for(const [yy,w,h,c] of [[-.168,.964,.148,0x885341],[.004,.886,.237,0xc28d64],[.121,1.03,.108,0x834536]]){
   brick(.021,yy,0,w,h,w*.876,c,CLAY,.071)
  }
  for(const x of [-.182,.209]){
   const h=x>0?.379:.515
   cyl(V(x,.152,0),V(x+.022,h,0),.164,.115,0x98573b,CLAY,8)
   cyl(V(x+.022,h-.065,0),V(x+.026,h+.026,0),.141,.144,0xb76545,CLAY,8)
   cyl(V(x+.026,h+.026,0),V(x+.026,h+.031,0),.105,.103,0x332427,IRON,8)
  }
 })
}
