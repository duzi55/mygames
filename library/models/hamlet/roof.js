import {V,mix,tint,timber} from './mason.js'
import {OAK,CHALK,ROCK} from '../../../src/materials/house-paint.js'
import {oak,beam} from './joinery.js'
import {courses,caps} from './tiles.js'

export const clay=0x994632,slate=0x443647
const {sin,cos,PI,ceil,min,max}=Math
// Continuous, slightly sunken ridge with hand-hewn hips. The four sheets
// share the same corner curves, including the lip of the eaves.
export function roof(m,y,w,d,h,ink=clay,hip=.67,gable=0xd7c4a0,eave=.456){
 const {r,face,pick,bar}=m
 const W=w*.5+eave,D=d*.5+eave
 const crest=hip?max(.169,W-D*hip):W
 const shift=hip?r(-.237,.226):0,twist=r(-.138,.134)
 const sag=r(.042,.088)*h,phase=r(-PI,PI)
 const peak=x=>V(crest*x+shift,y+h+.117*(x*x-.32)+twist*x-.044*sin(x*3+phase),twist+.046*sin(x*4.7))
 const rim=(a,b)=>V(a*W+.024*cos(b*7+3*a),y+.132+.079*a*a+.042*b*b+.083*sin(a*4.04+b*3+phase)+twist*.72*a,b*D+.046*sin(a*4.6+b))
 const slope=(a,b,t)=>{
  const p=mix(rim(a,b),peak(a),t)
  p.y-=sag*sin(t*PI)+.139*sin(phase+5*a+5*b)*t*(1-t)
  return p
 }
 const rafter=(f,n)=>{
  for(let i=0;i<n;i++){
   const a=i/n,b=(i+1)/n
   const points=[f(a,0),f(b,0),f(b,.428),f(a,.428)]
   for(const q of points)q.y-=.146
   face(points,pick(timber),OAK)
  }
 }
 for(const s of [-1,1]){
  const sheet=(u,t)=>slope(2*u-1,s,t)
  const end=(u,t)=>slope(s,2*u-1,t)
  courses(m,sheet,W*2,crest*2,Math.hypot(D,h),ink)
  rafter(sheet,ceil(W*2))
  if(hip){
   courses(m,end,D*2,0,Math.hypot(W-crest,h),ink)
   rafter(end,ceil(D*2))
  }else{
   // Close the gable underneath both slopes, with a real verge overhang.
   for(const b of [-1,1]){
    for(let j=0;j<7;j++){
     const A=slope(s,b,j/7),B=slope(s,b,(j+1)/7)
     A.x=B.x=s*w*.5
     const cap=d*.5
     A.z=max(-cap,min(cap,A.z));B.z=max(-cap,min(cap,B.z))
     face([A,B,V(B.x,y-.054,B.z),V(A.x,y-.054,A.z)],gable,gable===beam?OAK:CHALK)
     const p=slope(s,b,j/7),q=slope(s,b,(j+1)/7)
     p.y-=.11;q.y-=.11
     bar(p,q,.184,.164,pick(timber))
    }
   }
  }
  if(hip)for(const b of [-1,1])caps(m,t=>slope(s,b,t),ceil(Math.hypot(D,h)*1.85),.135,false,tint(ink,r(.784,1.024)))
 }
 caps(m,t=>peak(2*t-1),max(2,ceil(4.1*crest)),.168,true,ink)
 // A ceiling seals the opening above the interior at grazing angles.
 const ceiling=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>V(a*(w*.5+.12),y+.021,b*(d*.5+.12)))
 face(ceiling,beam,OAK)
}

export function leanTo(m,w,d,y,rise,ink=clay,posts=2){
 const {bar,brick,pick}=m
 const point=(t,b)=>V((t-.5)*w,y+.19*(t-.46)**2-.068*sin(t*4.6)+b*rise-.064*sin(b*PI),d-(d+.13)*b)
 courses(m,point,w,w,Math.hypot(d,rise),ink)
 for(let i=0;i<5;i++){
  const a=i/5,b=(i+1)/5
  const q=[point(a,0),point(b,0),point(b,1),point(a,1)].map(p=>p.add(V(0,-.126,0)))
  m.face(q,pick(timber),OAK)
  bar(q[0],q[3],.107,.14,beam)
 }
 for(let j=0;j<posts;j++){
  const t=j/(posts-1),x=(w-.54)*(t-.5),z=d-.252
  const a=V(x,.162,z),b=point(t,.14)
  b.y-=.086;b.x=x+(t-.5)*.117
  bar(a,b,.175,.178,oak)
  const sign=x>0?1:-1
  bar(V(x,y-.722,z),V(x-.55*sign,y-.12,z),.126,.138,oak)
  brick(x,.18,z,.29,.36,.29,0x9f8b74,ROCK)
 }
 bar(V(-w/2,y-.19,d-.231),V(w/2,y-.125,d-.231),.149,.163,beam)
}
