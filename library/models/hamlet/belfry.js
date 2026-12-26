import {V,mix,tint,TAU,rubble,timber} from './mason.js'
import {CHALK,ROCK,OAK,IRON,SLATE,GLASS} from '../../../src/materials/house-paint.js'
import {walls,steps,oak,beam,iron,ashlar} from './joinery.js'
import {roof,slate} from './roof.js'
import {facade} from './wall.js'

const brass=0xb88240,stone=0xdbc6a1
const {sin,cos,PI}=Math
// Bell openings have a deep stone reveal. The bell and the yoke inside
// are shared between the four sides of the tower.
function bellWindow(m,{w,h}){
 const {face,bar,brick,pick,r}=m
 const R=w*.5,spring=h-R,depth=-.503
 const curve=(j,u,z)=>V((R+u)*cos(PI*j/11),spring+(R+u)*sin(PI*j/11),z)
 for(let j=0;j<11;j++){
  const a=curve(j,0,.116),b=curve(j+1,0,.116),t=j===5?.268:r(.122,.214),color=pick(rubble)
  face([a,b,curve(j+1,t,.12),curve(j,t,.12)],color)
  face([a,b,curve(j+1,0,depth),curve(j,0,depth)],color,ROCK,{ao:[1,1,.51,.51]})
  face([curve(j,t,.12),curve(j+1,t,.12),curve(j+1,t,0),curve(j,t,0)],color)
  m.contact(.51,()=>face([curve(j,0,depth),curve(j+1,0,depth),curve(j+1,0,-1.079),curve(j,0,-1.079)],0x735b49))
  face([curve(j,0,.002),curve(j+1,0,.002),V(b.x,h+.066,.002),V(a.x,h+.066,.002)],stone,CHALK)
 }
 for(const s of [-1,1]){
  const a=s*R
  m.contact(.488,()=>face([V(a,0,depth),V(a,spring,depth),V(a,spring,-1.079),V(a,0,-1.079)],0x745e4d))
  for(let i=0;i<5;i++)brick(a+s*.081,(i+.5)*spring/5,-.158,.171,spring/5,.543,pick(rubble),ROCK,.049)
  brick(a+s*.081,spring-.036,-.129,.247,.118,.608,0xc9ab7f)
  bar(V(a*.86,.01,-.235),V(a*.86,spring+.14,-.221),.066,.096,0x4c3831)
  brick(s*.476,-.282,.114,.159,.342,.311,0xaa896b)
 }
 for(let j=0;j<4;j++)bar(V(-R,spring-.351+.146*j,-.153),V(R,spring-.34+.146*j,-.162),.077,.107,pick(timber))
 brick(0,-.085,-.035,w+.743,.198,.835,0xb79876)
}
function bell(m,top,size){
 const p=t=>V(0,top+size*t,0)
 const marks=[[0,.43],[.085,.46],[.177,.347],[.334,.28],[.667,.252],[.77,.18],[.825,.071]]
 for(let j=1;j<marks.length;j++){
  const [u,a]=marks[j-1],[v,b]=marks[j]
  m.rod(p(u),p(v),size*a,j===1?0xc2883d:0x9b6a40,size*b,12,IRON)
 }
 m.rod(p(-.126),p(.93),size*.056,iron,size*.048)
 m.rod(p(-.134),p(-.049),size*.106,brass,size*.079)
}
// Narrower courses gradually bend into the open copper lantern.
function spire(m,y,w,tall,ink){
 const {at,block,face,rod,bar,r,level,pick}=m
 const neck=w*.253,peak=y+tall
 const curve=t=>neck+(w-neck)*(1-t)**1.51
 const ring=(offset,width)=>[[-1,-1],[1,-1],[1,1],[-1,1]]
  .map(([i,j])=>V(width*i/2+.068*sin(offset*.614),y+offset,width*j/2+.074*sin(offset*.393)))
 const wrap=(j,u,t,d=0)=>{
  const b=ring(tall*t,curve(t)+d)
  const p=mix(b[j],b[(j+1)%4],u)
  p.y+=(.083*cos(6.284*u)+.036*sin(u*12+j*1.47))*(1-t)
  return p
 }
 face(ring(0,w),beam,OAK)
 const colors=[0x4b3947,0x613c45,0x4d3541,0x60424a,0x393342,0x594054]
 for(let j=0;j<4;j++){
  for(let i=0;i<12;i++){
   const a=i/12,b=(i+1)/12
   const count=Math.max(3,Math.round(curve(a)*2.84))
   for(let q=0;q<count;q++){
    const u=q/count,v=(q+1)/count
    const A=wrap(j,u,a),B=wrap(j,v,a),C=wrap(j,v,b),D=wrap(j,u,b)
    const dye=tint(r()<.47?pick(colors):ink,r(.798,1.198))
    face([A,B,C,D],dye,SLATE,{uv:[[u*curve(a),a*tall],[v*curve(a),a*tall],[v*curve(a),b*tall],[u*curve(a),b*tall]]})
    if(r()<.376)level(1,()=>{
     const t=a+r(.027,.079)
     const p=wrap(j,u,a,.066),l=wrap(j,v,a-.003,.062)
     face([p,l,wrap(j,v-.012,t,.017),wrap(j,u,t+.004,.024)],tint(dye,r(.77,1.23)),SLATE)
    })
   }
   rod(wrap(j,0,a),wrap(j,0,b),.062,tint(ink,.718),.059,6,SLATE)
   for(let k=1;k<5;k++){
    const t=k/5
    rod(wrap(j,t,a,.039),wrap(j,t,b,.039),.024,tint(ink,.789),.021,5,SLATE)
   }
  }
  for(let i=0;i<8;i++)bar(wrap(j,i/8,0),wrap(j,(i+1)/8,0),.138,.13,pick(timber))
 }
 block(.021,peak,-.006,neck+.147,.182,neck+.133,iron)
 const h=neck*1.177
 block(0,peak+h*.216,0,neck,.48*h,neck,tint(ink,.777),OAK)
 block(0,peak+h*.456,0,neck+.077,.12,neck+.077,beam)
 for(const x of [-1,1])for(const z of [-1,1])bar(V(x*neck*.429,peak+h*.439,z*neck*.431),V(x*neck*.4,peak+h,z*neck*.422),.106,.11,oak)
 bell(m,peak+.599*h,neck*.457)
 const ledge=peak+h,tip=ledge+neck*1.848
 block(0,ledge,0,neck*1.426,.113,neck*1.426,beam)
 const flare=(t,s)=>ring(ledge-y+t*(tip-ledge),s*neck)
 const tiers=[flare(0,1.499),flare(.225,.85),flare(.57,.409),flare(1,.045)]
 for(let j=0;j<4;j++){
  const k=(j+1)%4
  for(let i=1;i<tiers.length;i++){
   const a=tiers[i-1],b=tiers[i]
   face([a[j],a[k],b[k],b[j]],ink,SLATE)
   rod(a[j],b[j],.044,tint(ink,.817),.031,5,SLATE)
  }
 }
 const finial=tip+w*.407
 rod(V(.016,tip-.174,0),V(.017,finial,0),.058,iron,.013,6,IRON)
 rod(V(0,tip+.077,0),V(0,tip+.268,0),.111,brass,.067,7,IRON)
 level(1,()=>{
  at(0,finial-.482,0,.34,()=>{
   rod(V(-.421,0,0),V(.579,0,0),.024,iron,.019,5,IRON)
   face([V(-.397,.19,0),V(-.12,.087,0),V(-.12,-.066,0),V(-.45,-.105,0)],brass,IRON)
   face([V(.32,.116,0),V(.62,0,0),V(.32,-.084,0)],brass,IRON)
  })
 })
}

export function belfry(m,{w=4.14,h=13.05,foot=0,ink=0x523444}={}){
 const {block,brick,r,bar,pick}=m
 const sill=h-3.828

 block(0,(sill-foot-.16)*.5,0,w-.724,sill+foot-.16,w-.724,0x3f3028,OAK)
 block(0,(.246-foot)*.5,0,w+.159,.246+foot,w+.158,ashlar,ROCK)
 walls(m,w,w,(span,side)=>{
  const holes=[[0,sill,1.14,2.175,bellWindow],[r(-.147,.111),h*.374,.227,.761],[r(-.086,.154),h*.546,.239,.906]]
  if(!side)holes.push([0,.39,1.53,2.733,'door'])
  facade(m,span,holes,h,stone)
  if(!side)steps(m,0,1.928,3)
  for(const s of [-1,1]){
   const x=s*(w/2-.279)
   bar(V(x,-.042,.123),V(x-.036*s,h*.557,.075),.543,.503,0xcbb38c,CHALK,.622,.021)
   brick(x,h*.558,.087,.401,.186,.434,0xa48262)
   for(let j=0;j<7;j++){
    const t=r(.63,h*.503)
    brick(x,t,.294*(1-t*.056),r(.297,.427),r(.117,.269),.145,pick(rubble))
   }
  }
  for(let j=0;j<7;j++)bar(V((j-3)*w/7,h-.327,.144),V((j-3)*w/7,h+.018,.255),.164,.182,pick(timber))
 })
 bar(V(-w*.426,sill+1.911,.061),V(w*.426,sill+1.911,.061),.24,.24,beam)
 bell(m,sill+.47,1.67)
 block(0,h-.08,0,w+.32,.18,w+.32,0x927358,ROCK)
 block(0,sill-.34,0,w+.145,.097,w+.145,0xb09978,ROCK)
 spire(m,h,w+.61,5.58,ink)
}

// The smaller turrets are part of the castle ranges. The little domed
// pavilion and pointed roofs share the same octagonal stone drum.
export function turret(m,{w=2.27,h=7.3,cap=3.4,ink=slate,foot=0,hood='spire'}={}){
 const {rod,at,block,level,bar,r,pick,brick,face}=m
 const sides=8,apothem=cos(PI/sides)
 const drum=(y,t,d,c,k)=>rod(V(0,y,0),V(0,y+t,0),d*.5,c,d*.5,sides,k)
 drum(-foot,h+foot,w,0xcbb695,CHALK)
 drum(h-.337,.24,w+.212,ashlar,ROCK)
 drum(h-.089,.163,w+.388,beam,OAK)
 for(let i=0;i<sides;i++){
  const a=TAU*i/sides,b=w*apothem*.5
  at(b*sin(a),0,b*cos(a),a,()=>{
   const u=w*.128
   block(0,h-1.125,.025,u,.839,.092,0x34272b,OAK)
   brick(0,h-1.567,.051,u+.149,.084,.164,0xa68468)
   level(1,()=>{
    for(const s of [-1,1]){
     brick(u*.56*s,h-1.157,.048,.062,.78,.113,pick(rubble))
     bar(V(s*w*.126,h-.423,.043),V(s*w*.123,h+.034,w*.099),.089,.12,pick(timber))
    }
    for(let j=0;j<8;j++){
     const y=r(h-4.279,h-.567),x=r(-.411,.417)
     if(Math.abs(x)<u&&y>h-1.73)continue
     brick(x,y,.011,r(.076,.249),r(.051,.171),.051,pick(rubble))
    }
   })
  })
 }
 const tiers=hood==='cupola'?[[0,.635],[.13,.527],[.29,.482],[.42,.509],[.58,.378],[.756,.182],[.915,.056],[1,.026]]:
  hood==='needle'?[[0,.648],[.084,.44],[.327,.291],[.68,.141],[1,.024]]:
  [[0,.629],[.136,.514],[.527,.266],[.855,.086],[1,.026]]
 const atRing=(i,[f,k])=>{
  const a=TAU*(i+.5)/sides
  return V(w*k*sin(a)+.039*sin(f*4),h+cap*f+.036*cos(a*3)*(1-f),w*k*cos(a))
 }
 for(let i=0;i<sides;i++)for(let j=1;j<tiers.length;j++){
  const a=atRing(i,tiers[j-1]),b=atRing(i+1,tiers[j-1]),c=atRing(i+1,tiers[j]),d=atRing(i,tiers[j])
  face([a,b,c,d],tint(ink,r(.87,1.126)),SLATE)
  rod(a,d,.036,tint(ink,.666),.021,4,SLATE)
  if(j===1)bar(a,b,.112,.124,pick(timber))
 }
 rod(V(0,h+cap-.163,0),V(-.016,h+cap+.681,0),.053,iron,.014,5,IRON)
 drum(h+cap,.113,.146,brass,IRON)
}

function rose(m,y){
 const {rod,face,pick}=m
 const n=24
 const p=(i,r,z)=>V(r*sin(TAU*i/n),y+r*cos(TAU*i/n),z)
 rod(V(0,y,-.038),V(0,y,.053),.819,0x263037,.816,n,GLASS)
 for(let j=0;j<n;j++){
  const a=p(j,.731,.179),b=p(j+1,.731,.179),k=j%3?.873:.912
  const ink=pick(rubble)
  face([a,b,p(j+1,k,.18),p(j,k,.18)],ink)
  face([a,b,p(j+1,.731,.043),p(j,.731,.043)],ink)
  face([p(j,k,.18),p(j+1,k,.18),p(j+1,k,0),p(j,k,0)],ink)
  if(j%3===0)rod(p(j,.07,.151),p(j,.754,.151),.046,ashlar,.052,5)
 }
 rod(V(0,y,.101),V(0,y,.196),.231,ashlar,.198,12)
 rod(V(0,y,.171),V(0,y,.268),.135,brass,.114,10,IRON)
}
export function chapel(m,{w=4.76,d=7.35,h=5.52,foot=0}={}){
 const {block,at,brick,bar,pick}=m
 block(0,(h-foot)/2,0,w-.727,h+foot,d-.713,0x392e2c,OAK)
 block(0,(.27-foot)*.5,0,w+.13,.27+foot,d+.157,ashlar,ROCK)
 at(0,0,0,PI/2,()=>roof(m,h,d,w,2.585,0x834136,0,stone,.329))
 walls(m,w,d,(span,i)=>{
  if(i%2===1){
   const bays=[-1,0,1].map(j=>[j*d*.29,1.74,.852,2.775,'arch'])
   facade(m,span,bays,h,stone)
   for(const x of [-3.384,-1.076,1.076,3.384]){
    bar(V(x,0,.329),V(x,4.29,.211),.448,.737,0xc9b396,CHALK,.689)
    for(let k=0;k<3;k++)brick(x,.48+k*1.429,.296,.434-k*.029,.14,.794-.071*k,pick(rubble))
    brick(x,4.291,.214,.464,.184,.655,0x904939)
   }
  }else if(!i){
   facade(m,span,[[0,.277,1.591,2.519,'door'],[-1.554,1.777,.422,1.797,'arch'],[1.554,1.777,.422,1.797,'arch']],h,stone)
   steps(m,0,2.23)
   rose(m,4.547)
   for(const s of [-1,1])bar(V(0,7.928,.027),V(s*2.237,5.644,.051),.161,.19,pick(timber))
  }else facade(m,span,[[0,2.41,1.037,2.449,'arch']],h,stone)
 })
 at(0,0,-d*.341,0,()=>turret(m,{w:1.906,h:8.66,cap:3.17,ink:0x673b42,foot}))
}
