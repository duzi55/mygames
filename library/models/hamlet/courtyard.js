import {mason,V,mix,tint,triad,TAU,rubble} from './mason.js'
import {sprays} from './sprays.js'
import {oats} from './oats.js'
import {ROCK,OAK,GREEN,SOIL} from '../../../src/materials/house-paint.js'

const {sin,cos,max,abs,min,hypot,exp,floor}=Math
const clamp=x=>max(0,min(1,x))
const edgeShape=(x,z)=>Math.pow((abs(x)/6.34)**2.72+(abs(z-.236)/5.04)**2.72,1/2.72)+.052*cos(x*2.287+z*.831)+.032*sin(z*3.531+x)
const path=x=>-.82-.32*x+.27*sin(1.9*x)
const doorway=(x,z)=>1-clamp((abs(x-path(z-3.12))-.42)*1.38+max(0,2.5-z)*1.22)
const wallDist=(x,z)=>max(abs(x)-4.065,abs(z)-2.742)
function dyed(x,z){
 const warm=.49+.153*sin(x*1.85-z*.76)+.196*sin(z*4.32+x*.651)+.088*cos((x+z)*6.88)
 const field=triad(0x747631,0xdbab4e,clamp(warm+.176*Math.cos(z*2.33+x*.513)))
 const s=clamp(.75+(wallDist(x,z)-.54)*.873)
 const grass=triad(0x4c5630,field,s)
 const path=triad(0x978067,0xe4bf80,warm)
 const pigment=triad(grass,path,clamp(doorway(x,z)*.965))
 return tint(pigment,.69+.31*clamp(wallDist(x,z)*2.8))
}

export function courtyard(root,mat){
 const m=mason(root,mat,44631)
 const {face,brick,pick,contact,r,fine,cyl,bar}=m
 const {dab,finish}=sprays(root)
 const ground=(x,z)=>.009+.018*sin(x*1.3+z)*sin(z*3+x*1.44)
 function smear(x,z,w,h,angle,ink){
  const dx=cos(angle),dz=sin(angle)
  dab(V(x,ground(x,z)+r(.008,.028),z),V(dx*w,0,dz*w),V(-dz*h,0,dx*h),V(0,1,0),ink,false)
 }
 fine(()=>{
  const d=.179
  for(let j=-28;j<34;j++)for(let i=-36;i<37;i++){
   const x=i*d,z=j*d
   if(edgeShape(x,z)>.872+r(-.023,.054))continue
   const points=[[x,z],[x+d,z],[x+d,z+d],[x,z+d]]
   face(points.map(([x,z])=>V(x,ground(x,z),z)),0,SOIL,{ink:points.map(([x,z])=>dyed(x,z))})
  }
 })
 for(let i=0;i<15377;i++){
  const x=r(-7.854,7.88),z=r(-5.8,6.083),edge=edgeShape(x,z)
  if(wallDist(x,z)<-.035||edge>1.21)continue
  const a=.139*sin(x+z*1.76)+r(-.42,.29)
  const fade=clamp((edge-.866)/.342)
  if(r()<fade*.908)continue
  const span=r(.128,.659)*(1-.37*fade)
  const col=triad(tint(dyed(x,z),r(.68,1.26)),0xfff9ea,fade*fade)
  smear(x,z,span,span*r(.127,.451),a,col)
  if(edge>.825){
   const f=triad(col,0xfff9ea,clamp((edge-.779)/.48))
   smear(x+r(-.24,.24),z+r(-.12,.12),span*r(.43,1.52),span*r(.08,.34),a+.18,f)
  }
 }

 for(let j=0;j<8;j++){
  const z=3.907+j*.293
  for(let i=-1;i<=1;i++)if(j<3||r()>.52){
   const x=path(z-3.12)+.416*i+r(-.087,.078)
   m.local(x,.003,z+r(-.066,.058),r(-.35,.35),()=>{
    const w=r(.281,.463)
    brick(0,0,0,w,r(.083,.129),r(.202,.299),pick([0xb5a481,0xaf9774,0xc7ae85,0xb09872]),ROCK,.164)
   })
  }
 }
 for(let j=0;j<918;j++){
  const x=r(-6.003,6.04),z=r(-4.688,5.82)
  if(wallDist(x,z)<.015||edgeShape(x,z)>1.077)continue
  const w=r(.034,.137)
  if(j%6===1)brick(x,.018,z,w,w*.59,w*.831,pick(rubble),ROCK,.179)
  else smear(x,z,w*1.4,.068,r(-1,1),tint(pick(rubble),r(.63,1.2)))
 }

 function spray(x,y,z,width,height,depth,col,n,thick=true){
  if(thick){
   const rings=[]
   for(const [v,k] of [[-.073,.644],[.368,.929],[.76,.748],[.935,.336]]){
    const ring=[]
    for(let j=0;j<8;j++){
     const a=j*TAU/8+r(-.157,.159)
     ring.push(V(x+width*k*cos(a)*r(.865,1.102),y+height*(v+r(-.104,.104)),z+depth*k*sin(a)*r(.84,1.132)))
    }
    if(rings.length)m.strip(rings.at(-1),ring,tint(col,.83),GREEN)
    rings.push(ring)
   }
   face(rings.at(-1),col,GREEN)
  }
  const pigment=pick([0x8c9a39,0x858638,0xa69e37,0x758d38])
  for(let j=0;j<n;j++){
   const a=r(0,TAU),v=r(.068,1.15),k=Math.sqrt(max(.01,1-((v-.406)*1.344)**2))*r(.839,1.235)
   const p=V(x+cos(a)*width*k,y+v*height,z+sin(a)*depth*k)
   const axis=V(cos(a)*k,v*1.54-.33,sin(a)*k).normalize()
   const dir=V(-sin(a),r(-.798,.667),cos(a)).normalize()
   const span=min(.312,width*.495)*r(.341,1.072)
   const across=axis.clone().cross(dir).normalize().multiplyScalar(span*r(.392,.976))
   const tone=tint(triad(col,pigment,r(.08,.713)),r(.744,1.131))
   dab(p,dir.multiplyScalar(span),across,axis,tone)
   if(j%4===0)dab(p.clone().addScaledVector(axis,.036),dir.multiplyScalar(.573),across.clone().multiplyScalar(.654),axis,tint(tone,1.132))
  }
 }
 const greens=[0x455933,0x565c2a,0x354e36,0x6c752e,0x63652b,0x687d38]
 function bush(x,z,width,height){
  const count=9
  for(let j=0;j<count;j++){
   const a=j/count*TAU,t=r(.1,.78),u=width*r(.29,.742),v=height*r(.394,.988)*(1-t*.563)
   const X=x+cos(a)*t*width,Z=z+sin(a)*t*width
   if(doorway(X,Z)>.549)continue
   spray(X,.024,Z,u,v,u*.816,pick(greens),floor(62+188*u*v))
  }
 }
 for(const v of [[-4.059,2.673,1.164,1.624],[-4.747,1.841,.764,1.289],[-4.01,3.983,.862,.925],
  [-3.552,4.253,.45,.683],[-4.994,-.972,1.18,1.612],[3.888,2.843,.771,.844],
  [1.647,3.009,.446,.677],[4.749,-1.725,1,1.488],[3.141,-3.171,1.348,2.246],
  [-2.917,-2.96,1.21,1.639],[1.419,-3.25,.476,.77],[4.888,2.935,.488,.496]])bush(...v)

 // Turf strokes gather into low masses. Sparse stalks catch the light at
 // their boundaries, with yellow ears set just above the leaf line.
 for(let j=0;j<529;j++){
  const x=r(-6.471,6.51),z=r(-4.811,5.824)
  if(edgeShape(x,z)>1.015||wallDist(x,z)<.009||doorway(x,z)>.306)continue
  const tone=pick([0xa18233,0xb79239,0xcda344,0x938037,0x757333,0xd2a344,0x717632])
  const h=r(.089,.428),u=r(-.14,.073)
  for(let i=0;i<r(17,39);i++){
   const X=x+r(-.332,.341),Z=z+r(-.224,.22),t=h*r(.446,1.112),dx=u+r(-.094,.143),dz=r(-.052,.052)
   const d=V(dx,t,dz),p=V(X,.035,Z).addScaledVector(d,.443)
   const axis=V(r(-.657,.448),r(.27,1),r(-.43,.687)).normalize()
   const across=V(r(.023,.099),0,r(-.076,.07))
   dab(p,d,across,axis,tint(tone,r(.7,1.119)))
   if(i%5===2){
    const tip=p.clone().addScaledVector(d,.53)
    dab(tip,d.clone().multiplyScalar(.486),across.clone().multiplyScalar(.384),axis,0xddb755)
   }
  }
 }
 function ivy(x,z,dx,dz,h,span){
  for(let j=0;j<9;j++){
   const end=h*r(.492,1.064),a=r(-.476,.476)
   let prev=V(x,.064,z)
   for(let y=.127;y<end;y+=r(.064,.172)){
    const u=span*(a+.149*sin(j+y*4.116)+.054*sin(9.483*y))+.039*y
    const p=V(x+dx*u,y,z+dz*u)
    cyl(prev,p,.017,.016,0x55412a,OAK,4)
    prev=p
    if(r()<.69)spray(p.x,y,p.z,r(.089,.221),r(.098,.272),.147,pick(greens),r(7,21),false)
   }
  }
 }
 ivy(-3.917,2.831,1,0,4.464,.696)
 ivy(-4.145,2.373,0,-1,3.184,1.01)
 ivy(4.165,-2.422,0,1,3.415,1.03)
 ivy(3.507,-2.874,-1,0,2.726,1.085)

 function blooms(x,y,z,n,h,col){
  for(let i=0;i<n;i++){
   const base=V(x+r(-.279,.28),y,z+r(-.136,.139))
   const tip=base.clone().add(V(r(-.113,.15),h*r(.421,1.15),r(-.083,.076)))
   const axis=tip.clone().sub(base)
   dab(mix(base,tip,.5),axis,V(.022,0,.017),V(0,1,0),0x59702a)
   for(let k=0;k<4;k++){
    const n=V(r(-.784,.884),r(-.042,1),r(-1,1)).normalize()
    dab(tip.clone().addScaledVector(n,.023),V(r(.044,.095),.02,r(-.052,.077)),V(-.026,r(.062,.095),0),n,tint(col,r(.88,1.1)))
   }
  }
 }
 blooms(-3.39,.12,4.418,12,.41,0xe5aa3a)
 blooms(3.829,.047,3.289,21,.51,0xf7dd92)
 blooms(1.337,.061,3.881,14,.451,0xbd4b2d)
 blooms(-4.582,.311,3.387,15,.378,0xcb542f)
 for(let i=0;i<7;i++)spray(1.447+i*.167,3.059,3.034,.193,.181,.156,pick(greens),34,false)
 blooms(1.669,3.157,3.039,24,.212,0xc53928)
 blooms(2.317,3.17,3.042,14,.24,0xec663c)
 blooms(2.06,3.16,3.071,10,.19,0xebbb5d)
 oats(dab)
 m.finish('门前的石阶与麦草').userData.noMarks=true
 finish()
}
