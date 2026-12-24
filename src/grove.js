import {light} from '../presets/风格化的树/light.js'
import {understory} from './understory.js'
import {dryBrush} from './fringe.js'
import * as T from 'three'
import {wind,gust} from '../presets/风格化的树/wind.js'
import {scene,V,C,r,choose,sin,cos,exp,abs,sqrt,TAU,max,min,floor,sat,palette,tri,stem,heightAt,solids,resetSeed} from '../presets/风格化的树/common.js'
import {paint,renderMarks,fir,autumn} from '../presets/风格化的树/trees.js'
import {forestTrees,grove} from '../presets/风格化的树/forest.js'
import {meadowGreen as grass} from './land.js'
const earth=palette('433033 604033 835533 a7753e c6934f deb66a f6d48c fde7b0')
const rx=12.6,rz=9.55
export const trail=z=>1.68*sin(.594*z-.58)+z*.124+.24*cos(1.21*z+.36)
const bank=(x,z)=>abs(x-trail(z))-(.79+.026*z+.089*cos(z*1.36))
const earthY=(x,z)=>.12-.073*z+.077*sin(.82*x+.26*z)+.056*cos(z*1.24-x*.32)
export const floorY=(x,z)=>earthY(x,z)+sat(bank(x,z)*.96)*(.34+.34*sin(x*.87)*cos(z*.56)+.54*exp(-.081*(x+6)**2-.19*z*z)+.81*exp(-.24*(z+8)**2))+.012*sin(4*x-1.6*z)
const reach=a=>1+.037*cos(7*a)+.024*sin(11*a)+.017*sin(15*a)+.008*cos(29*a)
export const inBounds=(x,z,pad=0)=>Math.hypot(x/rx,z/rz)<reach(Math.atan2(z/rz,x/rx))-pad
export function forest(){
 resetSeed(437216)
 const brush=paint(),shadow=forestTrees(floorY)
 resetSeed(581177)
 const plants=understory(grass)
 const offsets=[],ink=[],angles=[],sizes=[]
 function dab(p,w,h,a,c){
  offsets.push(...p);ink.push(...c)
  angles.push(1,heightAt(p),0,0);sizes.push(w,h,a,floor(r(0,16)))
 }
 // Keep brush marks on the slope when seen at eye height.
 function onSoil(p,w,h,a,c){
  const {x,z}=p
  offsets.push(...p);ink.push(...c)
  angles.push((floorY(x+.06,z)-floorY(x-.06,z))/.12,0,(floorY(x,z+.06)-floorY(x,z-.06))/.12,-1)
  sizes.push(w,h,a,floor(r(0,16)))
 }
 const ground=(x,z,up=0)=>V(x,floorY(x,z)+up,z)
 // Soft filtered canopy shadows, punctuated by a few bright patches.
 const sample=(x,z)=>{
  const d=bank(x,z)
  let shade=0
  for(let j=0;j<6;j++){
   const a=j*2.39996
   shade+=sat(shadow(ground(x+.20*cos(a),z+.19*sin(a))))/6
  }
  const wave=.062*sin(3*x+cos(2.8*z))+.061*cos(2.88*z-x)+.042*sin(8*x+z*5)
  let base=.711-.302*shade+wave*.89
  for(const [,u,v,h,w] of grove){
   const l=(x-u)**2+(z-v)**2
   if(l<w*w*2)base-=.27*exp(-l*3/(w*w))
  }
  return sat(base+.052*z/9+.075*exp(-d*d))
 }
 let last=[]
 for(let j=0;j<=122;j++){
  const row=[],segments=6+3*j
  for(let i=0;i<segments;i++){
   const a=TAU*i/segments,f=j/122*reach(a)
   const x=rx*cos(a)*f,z=rz*sin(a)*f,p=ground(x,z)
   const t=sample(x,z)+r(-.042,.04)
   const c=earth(t-.06).lerp(grass(t-.091),sat(.49+bank(x,z)*4.57+r(-.24,.24)))
   row.push([p,c])
  }
  if(last.length){
   let m=0,n=0
   while(m<last.length||n<segments){
    const [u,A]=last[m%last.length],[v,B]=row[n%segments]
    const [w,C]=(m+1)*segments<(n+1)*last.length?last[++m%last.length]:row[++n%segments]
    tri(u,v,w,A,B,C)
   }
  }
  last=row
 }
 resetSeed(42351)
 for(let i=0;i<18100;i++){
  const x=r(-13,13),z=r(-9.87,9.87)
  if(!inBounds(x,z,.006))continue
  const t=sample(x,z),k=bank(x,z)+r(-.139,.125)
  const p=ground(x,z,.031)
  const path=k<0
  const tint=path?earth(t+r(-.212,.072)):grass(t+r(-.158,.046))
  onSoil(p,r(.121,.44),r(.082,.233),r(-.51,.51),tint)
  if(path||!inBounds(x,z,.024))continue
  const height=r(.088,.224)*(.92+.27*sin(3*z+x*1.7)+.164*cos(4*x-2*z))
  plants.turf(ground(x,z,-.018),t,height)
 }
 // Broken, low strokes fill the gaps between plants on shaded banks.
 for(let i=0;i<15100;i++){
  const z=r(-rz,rz),x=trail(z)+r(-4.7,4.7)
  if(bank(x,z)<.04||!inBounds(x,z,.04))continue
  const t=sample(x,z)
  onSoil(ground(x,z,r(.022,.039)),r(.082,.286),r(.054,.137),r(-.75,.72)+.55*sin(2*z+x),
    grass(t+r(-.218,.042)).lerp(fir(t),.15))
 }
 const edge=dryBrush(brush,1.19)
 edge.rim(f=>{
  const a=TAU*f
  return ground(rx*cos(a)*reach(a),rz*sin(a)*reach(a))
 },(x,z)=>{
  const t=.69+.07*sin(x*3+z)+.046*sin(5*z)
  return bank(x,z)<0?earth(t):grass(t)
 })
 // Two colour trails keep following the road after the meadow runs out.
 for(const sign of [-1,1]){
  const rand=edge.roll
  let last=8
  while(last<10.5&&inBounds(trail(sign*last),sign*last))last+=.02
  for(let i=0;i<950;i++){
   const f=rand()**1.47,d=f*2.61-.27
   const z=sign*(last+d),u=rand(-1,1)
   const x=trail(z)+u*(.77+.026*z)*(1-.34*f)
   const t=sat(f+.17*sin(9*u)+.14*u*u)
   if(rand()<t**1.41)continue
   const leaf=rand()<.047
   const c=leaf?autumn(rand(.54,1)):earth(rand(.52,.92))
   const w=rand(.23,.66)*(1-.61*f)*(leaf?.56:1)
   const slope=Math.atan2(1,5*(trail(z+.1)-trail(z-.1)))
   edge.dab(x,earthY(x,z)+rand(.012,.055),z,w,w*rand(.34,.77),slope+rand(-.61,.61),
    c.lerp(C(0xfffcf4),t*t*(leaf?.5:.96)),.028,-.094)
  }
 }
 edge.finish()
 // Rounded border stipples stay tied to the outer ring.
 for(let i=0;i<2600;i++){
  const a=TAU*i/2600,f=reach(a)-r(.004,.04)
  const x=rx*cos(a)*f,z=rz*sin(a)*f
  const t=sample(x,z)+r(-.128,.14)
  dab(ground(x,z,.028),r(.135,.297),r(.068,.154),r(-.42,.51),bank(x,z)<0?earth(t):grass(t))
 }
 // Lower woodland plants sit in small groups, with roots set into the slope.
 resetSeed(892316)
 for(let i=0;i<617;i++){
  const x=r(-rx,rx),z=r(-rz,rz)
  if(!inBounds(x,z,.061)||bank(x,z)<.127)continue
  const root=ground(x,z,-.013),tone=sample(x,z)
  const h=r(.159,.431)
  plants.rosette(root,tone,h,i%2===0)
  if(i%6)continue
  stem(root.y)
  const tint=C([0xffeec2,0xffb528,0xf56728,0xfff4d6,0xffdf83][floor(i/6)%5])
  for(let j=0;j<6;j++){
   const a=j*2.4+i,u=V(cos(a),0,sin(a))
   const q=root.clone().addScaledVector(u,r(.06,.267)).add(V(0,h*r(.71,1.13)+.12,0))
   const green=fir(tone-.10)
   for(const v of [V(.005,0,0),V(0,0,.005)]){
    tri(root,q,q.clone().add(v),green)
    tri(root,root.clone().add(v),q.clone().add(v),green)
   }
   dab(q,.099,.074,a,tint);dab(q.clone().add(V(0,.013,.017)),.043,.036,.2,C(0xff9124))
  }
  stem()
 }
 // Wood sorrel spreads along the dappled edge of the path.
 resetSeed(22535)
 for(let i=0;i<486;i++){
  const z=r(-8.6,9.36),side=i%2?1:-1,x=trail(z)+side*r(.61,4.21)
  const size=r(.088,.172)
  for(let k=0;k<5;k++){
   const u=x+r(-.25,.25),v=z+r(-.19,.19)
   if(bank(u,v)<.027||!inBounds(u,v,.034))continue
   const t=sample(u,v)
   onSoil(ground(u,v,.018),size*1.83,size*1.4,r(-1,1),grass(t-.236))
   plants.sorrel(ground(u,v,-.008),t,size*r(.78,1.27))
  }
 }
 plants.finish()
 resetSeed(402774)
 // A scatter of fallen leaves and small brushy shrubs around the trunks.
 for(const [species,x,z,h,w] of grove){
  const flame=['红枫','白桦','银杏','落叶松'].includes(species)
  for(let i=0;i<88;i++){
   const a=r(0,TAU),s=w*r(.087,1.53),u=x+cos(a)*s,v=z+sin(a)*s
   if(!inBounds(u,v,.027))continue
   const q=ground(u,v,r(.024,.044)),color=flame?autumn(r(.36,.96)):earth(r(.33,.91))
   onSoil(q,r(.064,.143),r(.036,.094),r(-2,2),color)
  }
  for(let i=0;i<3;i++){
   const u=x+r(-.91,.86),v=z+r(-.85,.75)
   if(bank(u,v)<.23||!inBounds(u,v,.084))continue
   const p=ground(u,v,-.027),t=sample(u,v)
   stem(p.y)
   const size=r(.224,.539)
   for(let k=0;k<75;k++){
    const a=r(0,TAU),lat=r(.04,1),distance=size*sqrt(1-lat*lat)*r(.68,1)
    const q=p.clone().add(V(distance*cos(a),size*lat*.81,distance*sin(a)))
    const c=fir(t-.34+.29*lat-.125*cos(a)+r(-.09,.06))
    dab(q,r(.159,.243),r(.083,.175),r(-.42,.45),c)
   }
   stem()
  }
 }
 for(let i=0;i<355;i++){
  const z=r(-9.24,9.36),x=trail(z)+r(-.84,.84)
  if(!inBounds(x,z,.035))continue
  const p=ground(x,z,.036)
  onSoil(p,r(.072,.165),r(.044,.092),r(-2,2),autumn(r(.36,.99)))
 }
 for(let i=0;i<54;i++){
  const a=TAU*(.515+.47*i/54),radius=r(.80,.945)*reach(a)
  const x=rx*radius*cos(a),z=rz*radius*sin(a)
  if(bank(x,z)<.44)continue
  const h=r(.42,1.65),w=r(.51,1.08)
  const y=floorY(x,z),base=sample(x,z)*.51
  stem(y)
  for(let j=0;j<280;j++){
   const u=r(-1,1),v=r(-1,1)
   if(u*u+v*v>=1)continue
   const k=sqrt(1-u*u-v*v)*r(.62,1)
   dab(V(x+w*u,y+h*k,z+w*v),r(.24,.51),r(.14,.38),r(-.55,.55),
    fir(base+.285*k-.17*u+r(-.166,.042)))
  }
  stem()
 }
 renderMarks(offsets,ink,angles,sizes,brush)
 solids()
 return {brush,animate:fallingLeaves()}
}

// Fallen leaves lift, rotate and settle near the trees that shed them.
function fallingLeaves(){
 const origins=grove.filter(([s])=>['红枫','栎树','白桦','银杏','落叶松','山樱'].includes(s))
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-.81,0,0,-.14,.17,-.41,1,0,0,-.81,0,0,1,0,0,.04,-.17,.52],3))
 g.setAttribute('color',new T.Float32BufferAttribute([1,.94,.83,1,1,1,1,.96,1,.65,.6,.56,.61,.58,.57,.74,.68,.63],3))
 const mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),42)
 const leaves=[]
 for(let i=0;i<mesh.count;i++){
  const [kind,x,z,h,w]=choose(origins)
  const a=r(0,TAU),u=x+cos(a)*w*.87,v=z+sin(a)*w
  mesh.setColorAt(i,C(kind==='山樱'?0xffaf8e:kind==='红枫'?0xf2591a:choose([0xffca44,0xff9622,0xe99920])))
  leaves.push({u,v,h:h*r(.48,.77),a,phase:r(),speed:r(.08,.184),size:r(.047,.096)})
 }
 mesh.frustumCulled=false;scene.add(mesh)
 let time=0,last=0
 const o=new T.Object3D()
 return t=>{
  mesh.material.color.setScalar(.094+.906*light.sky.value.x)
  time+=min(.24,t-last)*wind.value*2.3;last=t
  for(let i=0;i<leaves.length;i++){
   const {u,v,h,a,phase,speed,size}=leaves[i]
   const k=(phase+time*speed)%1,theta=k*TAU
   const x=u+.43*sin(theta*1.72+a)+.8*k,z=v+.39*sin(theta*1.28-a)
   const y=floorY(x,z)+(1-k)*h+.07
   const distance=(x-gust.value[0])**2+(z-gust.value[2])**2
   const puff=gust.value[3]*exp(-distance*.37)
   o.position.set(x+.36*puff,y+.13*puff,z)
   o.rotation.set(a+theta*2.4,theta*3,theta*.45+.43*sin(theta*4.25))
   o.scale.setScalar(size*min(1,k*6,(1-k)*7)*(inBounds(x,z)?1:0))
   o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
  }
  mesh.instanceMatrix.needsUpdate=true
 }
}
