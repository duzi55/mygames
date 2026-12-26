import {V,tint,timber} from './mason.js'
import {OAK,ROCK} from '../../../src/materials/house-paint.js'
import {walls,steps,chimney,oak,beam} from './joinery.js'
import {roof,leanTo,clay} from './roof.js'
import {facade} from './wall.js'
const shutters=[0x526553,0x436769,0x686944,0x744330,0x476766,0x5f6758]

export function dwelling(m,{w=10,d=6.2,h=5.45,rise=2.55,hip=.88,story=true,
 porch=true,flue=true,render=0xd8c199,tiles=clay,foot=0,formal=false}={}){
 const {r,block,at,bar,pick}=m
 const ink=tint(render,r(.931,1.04)),col=tint(tiles,r(.852,1.087))
 const paint=pick(shutters)
 // The exterior has real openings on all four sides. A smaller, dark
 // interior closes the reveals without bringing the glazing forward.
 block(0,h*.5,0,w-.713,h-.06,d-.707,0x382b2d,OAK)
 block(0,(.154-foot)/2,0,w+.096,.154+foot,d+.092,tint(0x99866b,r(.933,1.077)),ROCK)
 walls(m,w,d,(span,side)=>{
  const main=side===0
  const n=Math.max(1,Math.floor(span/(formal?1.942:2.236)))
  const unit=span/n
  const door=main?Math.floor((n-1)*.5):-1
  const bays=[]
  const canopy=porch&&h>3.03
  const board=()=>[r(2.48,3.051),r()<.347?r(.167,1.25):r(2.443,3.055)]
  for(let j=0;j<n;j++){
   const x=(j-(n-1)*.5)*unit
   if(story&&(formal||r()<.822||door===j)){
    const size=formal?r(.814,.997):r(.681,.918)
    const H=Math.min(1.29,(h-2.168)*.47)
    const arch=formal||r()<.246
    const flags=arch||r()<.19?null:board()
    bays.push([x+r(-.052,.073),h-H-.602+r(-.094,.042),size,H,arch?'arch':'square',flags,paint])
   }
   if(door===j)bays.push([x,.256,1.36,2.125,'door'])
   else if(main||r()<.743){
    const upper=story&&h<4.89
    const tall=formal&&!upper||r()<.322
    const width=tall?.769:r(.359,.672)
    const H=upper?.811:tall?1.186:r(.674,.943)
    const flags=!formal&&!upper&&r()<.53?board():null
    bays.push([x,r(.97,1.177),width,H,formal&&tall?'arch':'square',flags,paint])
   }
  }
  facade(m,span,bays,h,ink)
  if(main){
   const x=(door-(n-1)*.5)*unit
   steps(m,x,1.771)
   if(canopy)at(x,0,0,0,()=>leanTo(m,Math.min(span*.621,5.12),1.691,2.267,.546,col))
  }
  if(formal)for(let i=0;i<=n;i++){
   const x=(i-n*.5)*unit*.992
   bar(V(x,-.041,.035),V(x+.034,h-.29,.025),.298,.249,tint(ink,.936),ROCK,.83)
  }
 })
 roof(m,h,w,d,rise,col,hip,ink)
 if(flue)chimney(m,(r()<.5?-1:1)*w*.236,h+rise+r(.365,.776),-.104*d)
}

// A timber threshing barn with projecting purlins, louvres and heavy braces.
// The ridge runs into the depth of the scene, the doorway faces +Z.
export function barn(m,{w=5.71,h=2.96,d=6.42,rise=2.14,foot=0}={}){
 const {r,block,rod,at,level,pick,bar}=m
 const wood=tint(0x784831,r(.8,1.16)),tiles=tint(0x9f4f36,r(.9,1.08))
 block(0,h/2,0,w,h,d,tint(wood,.67),OAK)
 block(0,(.27-foot)/2,0,w+.139,.27+foot,d+.13,0x827566,ROCK)
 at(0,0,0,Math.PI/2,()=>roof(m,h,d,w,rise,tiles,0,beam,.374))
 walls(m,w,d,(span,i)=>{
  const end=i%2===0
  const planks=Math.ceil(span/.293)
  for(let j=0;j<planks;j++){
   const x=((j+.5)/planks-.5)*span
   if(!i&&Math.abs(x)<span*.254)continue
   const height=end?h+(rise-.279)*(1-Math.abs(2*x/span)):h
   const ink=tint(pick(timber),r(.872,1.161))
   bar(V(x,-.016,.012),V(x+r(-.018,.02),height,.021),span/planks*.939,.073,ink)
  }
  const chunks=end?4:5
  for(let j=0;j<=chunks;j++){
   const x=span*(j/chunks-.5)
   if(i===0&&j===2)continue
   block(x,h*.5,.055,.146,h+.08,.156,beam)
   if(end&&j>0&&j<chunks)block(x,h+(j===2?.47:.23)*rise,.062,.142,(j===2?.971:.48)*rise,.154,oak)
  }
  block(0,h-.068,.052,span+.119,.179,.191,beam)
  if(end){
   for(const s of [-1,1])rod(V(0,h+rise-.104,.164),V(s*span*.5,h+.17,.164),.118,oak,.127,4)
   block(0,h+.197,.051,span+.45,.101,.146,oak)
   level(1,()=>{
    for(let j=0;j<4;j++)block(0,h+.476+j*.143,.148,1.09,.076,.094,0x97603b)
   })
  }
  if(!i){
   const b=span*.486,k=h-.258
   block(0,k*.5,.105,b,k,.089,0x291f20)
   for(const s of [-1,1]){
    at(s*b*.5,0,.189,s*r(.015,.29),()=>{
     block(-s*b*.238,k*.51,0,b*.467,k*.972,.102,wood,OAK)
     for(const j of [.116,.859])block(-s*b*.238,k*j,.063,b*.469,.134,.078,oak)
     rod(V(-s*b*.442,.11*k,.08),V(-s*b*.036,k*.866,.08),.083,oak,.083,4)
     block(-s*b*.444,1.159,.138,.076,.26,.082,0x27232a)
    })
   }
  }else{
   block(0,.374,.086,span,.124,.121,beam)
   for(const s of [-1,1]){
    rod(V(s*(span*.5-.058),.57,.086),V(s*span*.116,h-.07,.086),.103,oak,.107,4)
    if(!end)block(s*span*.226,h-.55,.069,.706,.46,.054,0x282027)
   }
  }
 })
}
