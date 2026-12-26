import {paletteRow} from '../../lighting/light.js'
import {wind} from '../../environment/wind.js'
import {assemble} from '../../core/assemble.js'
import {scenery} from '../../../library/scenery.js'
import {seasonalPaint} from './shrine-seasons.js'
import {shrinePlan} from '../../../library/scenes.js'
import {V,C,scene,tri,solids,r,TAU,sin,cos,sat,resetSeed,palette} from '../../materials/batches.js'
import {paint,renderMarks,autumn,fir} from '../../materials/brush.js'
import {dryBrush} from '../../materials/fringe.js'
import {meadowGreen,sampleLand} from '../../environment/land.js'
import {understory} from '../../environment/understory.js'

const path=z=>-.09-.68*Math.max(0,z-4.32)**1.45
const ground=(x,z)=>.009+.036*sin(x*2+z)*cos(z*2.3)+.21*sat((Math.abs(x)-3.95)*.97)*sat(4-z)
const rim=t=>{
 const a=TAU*t,d=1+.028*cos(7*a)+.019*sin(14*a)+.013*cos(25*a)
 return V(6.34*d*cos(a),0,.52+5.69*d*sin(a))
}
function level(x,z){
 return .57+.124*sin(1.65*x+z)+.107*cos(3.46*z-x)+.06*sin(x*3-z*5)
}
const trail=palette('574f43 777264 ac9d77 d1be8c e1cc95')
function tint(x,z){
 const u=sat((1.08-Math.abs(x-path(z)))*3.8)*sat(3*(z-3.88))
 return meadowGreen(level(x,z)).lerp(trail(.61+.157*sin(x*4-z)),u)
}
function meadow(brush){
 const edge=dryBrush(brush,.92)
 const floor=(a,t)=>{
  const p=rim(a);p.x*=t;p.z=.52+(p.z-.52)*t
  p.y=ground(p.x,p.z)
  return p
 }
 let prev
 for(let i=0;i<=183;i++){
  const line=[]
  for(let j=0;j<=39;j++){
   const p=floor(i/183,j/39),c=tint(p.x,p.z).multiplyScalar(r(.87,1.14))
   line.push([p,c])
   if(i&&j){
    const [a,A]=line[j-1],[b,B]=prev[j-1],[d,D]=prev[j]
    tri(a,b,p,A,B,c);tri(b,d,p,B,D,c)
   }
  }
  prev=line
 }
 edge.rim(t=>floor(t,1),tint)
 const plants=understory(meadowGreen)
 sampleLand(brush,({flower})=>{
  for(let i=0;i<6500;i++){
   const p=floor(r(),Math.sqrt(r())),{x,z}=p
   if(Math.abs(x)<4.6&&z<1.53&&z>-2.32||Math.abs(x)<3.95&&z>=1.53&&z<3.38)continue
   const trail=z>3.38&&Math.abs(x-path(z))<(z<4.39?1.48:.92)
   const l=level(x,z)
   edge.dab(x,p.y+.017,z,r(.11,.38),r(.04,.17),r(-.46,.44),tint(x,z).multiplyScalar(r(.68,1.44)))
   if(trail||i%3)continue
   const h=r(.088,.223)
   plants.turf(p,l,h)
   if(i%11===0)plants.rosette(p,l,h*2.1,true)
   if(i%5===0&&z>2.24)flower(p,l,h*1.67,i%2===0)
  }
  for(let j=0;j<76;j++){
   const x=r(.43,3.53),z=r(4.38,5.69)
   if(x*x/39+(z-.52)**2/31>.95)continue
   flower(V(x,ground(x,z),z),.66,r(.15,.34),j%4!==0)
  }
 })
 plants.finish()
 for(let i=0;i<1150;i++){
  const z=r(4.35,7.19),x=path(z)+r(-1,1),u=sat((z-5.71)*.78)
  if(r()<u)continue
  edge.dab(x,ground(x,z)+.041,z,r(.11,.35),r(.048,.142),r(-.47,.49),
   trail(r(.35,.86)).lerp(C(0xfffefa),u*.71))
 }
 edge.finish()
 solids()
}
// Mounded undergrowth is kept low beside the lamps and broken up into
// small patches. Local normals and offsets drive the shared crown shader.
function thickets(brush){
 const batch=[[],[],[],[]],normals=[],radials=[]
 for(const [x,y,z,w,h] of [
  [-3.48,.47,2,1.03,.82],[-4.43,.08,1.95,1.28,1.16],[-5.17,.13,2.35,.61,.79],
  [3.21,.45,2.03,.87,1.58],[3.02,1.44,1.97,.79,1.54],[3.2,2.38,1.85,.85,1.22],[4.72,.11,1.86,.93,.88],
  [2.86,0,3.59,1.37,.66],[1.98,0,3.89,.96,.64],[1.23,0,4.31,.59,.4],
  [-2.99,0,3.78,1.08,.73],[-3.64,0,4.26,.65,.38],
  [4.45,0,3.25,.84,.69],[2.46,0,4.51,.78,.42]
 ]){
  for(let i=0;i<17;i++){
   const a=r(0,TAU),d=r(.1,.94)
   const center=V(x+w*d*cos(a),y+h*(.83-d*.58),z+.58*w*d*sin(a))
   const size=w*r(.21,.42),bias=r(-.15,.115)
   for(let j=0;j<104;j++){
    const v=V(r(-1,1),r(-1,1),r(-1,1)).normalize()
    const p=center.clone().addScaledVector(v,size*r(.57,1.04))
    if(p.y<ground(p.x,p.z))continue
    const height=(p.y-y)/h
    batch[0].push(...p)
    batch[1].push(paletteRow(height<.23?fir:autumn),.24+.24*height+.07*v.y+bias,r(-.018,.018))
    batch[2].push(1,.084,0,0)
    normals.push(...v,0)
    radials.push(.65*(p.x-x)/w,.65*(p.z-z)/w)
    batch[3].push(r(.081,.192),r(.051,.137),r(-.86,.86),Math.floor(r(0,16)))
   }
  }
 }
 return renderMarks(...batch,brush,true,false,normals,radials)
}
export function shrine(){
 resetSeed(82162)
 const brush=paint()
 const {register,...seasonPaint}=seasonalPaint()
 meadow(brush)
 register(scene,'meadow')
 register(thickets(brush),'shrubs')
 for(const {id,x,y,z,params} of shrinePlan()){
  const {root,content}=assemble(id,params,scenery)
  // Use the original base pivot for planting, not the visual centre
  // of the canopy used by the single-specimen inspector.
  if(id==='tree.longleaf')content.position.set(0,0,0)
  if(id==='shrine.gate'||id==='shrine.stairs')content.position.z=0
  if(id==='shrine.lantern')root.scale.setScalar(.90)
  if(id==='tree.maple')root.scale.z=.69
  root.position.set(x,y??ground(x,z)-.055,z)
  if(id==='shrine.fox')root.rotation.y=-.095
  // Draw solid architecture first so hidden leaves fail the depth test.
  if(id.startsWith('shrine.'))root.renderOrder=-2
  // The scene wind slider drives the planted copies.
  root.traverse(({material})=>{
   if(material?.uniforms?.windPower)material.uniforms.windPower=wind
  })
  register(root,id)
  scene.add(root)
 }
 return seasonPaint
}
