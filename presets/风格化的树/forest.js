import {paletteRow} from '../../src/lighting/light.js'
import {scene,resetSeed,branchOwner,V,TAU,cos,sin,sqrt,floor,exp,r,max,min,solids} from '../../src/materials/batches.js'
import {wood,pome} from './trees.js'
import {renderMarks,canopyAtlas} from '../../src/materials/brush.js'

import {palettes} from '../../src/materials/tree-colours.js'
import {grove} from '../../library/scenes.js'
export {grove}
const picks=[]
export function identify(ndc,camera){
 const probe=V()
 let best=1,tree=null
 for(const [point,id] of picks){
  probe.copy(point).project(camera)
  if(probe.z>=-1&&probe.z<best&&Math.hypot((probe.x-ndc.x)*innerWidth,(probe.y-ndc.y)*innerHeight)<28){
   best=probe.z;tree=grove[id][0]
  }
 }
 return tree
}
export function forestTrees(ground,rows=grove,upright=false){
 const grove=rows,modelOnly=rows.length===1
 const fruitSites=[]
 const shoots=[],forks=[]
 const owner=[],side=[],points=[],axes=[],scales=[],kinds=[],tones=[],dirs=[],species=[]
 if(!modelOnly)picks.length=0
 let id,ramp,foot,H,W,name,phase
 function stamp(p,n,size,value,dir,kind){
  if(!modelOnly&&points.length%7===0)picks.push([p,id])
  owner.push(id)
  side.push((p.x-grove[id][1])/grove[id][4],(p.z-grove[id][2])/grove[id][4])
  points.push(p);axes.push(n);scales.push(size);tones.push(value);dirs.push(dir);kinds.push(kind);species.push(ramp)
 }
 // Nested clusters, with independent tilt, taper, lobes and edge scale.
 function mass(center,w,h,d,a,pitch,bias=0,needle=false,detail=1){
  const u=V(cos(a)*cos(pitch),sin(pitch),sin(a)*cos(pitch)),v=V(-sin(a),0,cos(a))
  const up=v.clone().cross(u)
  const seed=r(0,TAU)
  detail*=grove[id][5].density
  const area=w*h+w*d+h*d
  const count=floor((5+area*(needle?45:63))*detail)
  const size=min(.262,.098+.163*sqrt(area))/sqrt(detail)
  const first=points.length
  for(let j=0;j<count;j++){
   const lat=r(-1,1),phi=j*2.39996+seed,t=sqrt(1-lat*lat)
   const x=t*cos(phi),z=t*sin(phi)
   const radius=(.94+.111*sin(phi*4+seed+lat*3)+.08*sin(lat*7+phi*3))*r(.64,1.18)
   const p=center.clone().addScaledVector(u,x*w*radius).addScaledVector(up,h*lat*radius).addScaledVector(v,d*z*radius)
   const norm=V().addScaledVector(u,x).addScaledVector(up,lat).addScaledVector(v,z)
   stamp(p,norm,size*r(.69,1.27),bias+.064*lat+r(-.045,.045),u,needle?1:0)
   // On broad crowns, fine branching and smaller dabs connect the outer
   // tufts to the main mass when viewed from below.
   if(!needle&&radius>.91&&j%3===0)shoots.push({center,p,norm,u,size,ramp,id,bias})
  }
  if(!needle&&grove[id][5].fruit){
   const outer=points.slice(first).filter(p=>p.y<center.y).sort((a,b)=>b.distanceToSquared(foot)-a.distanceToSquared(foot))[0]
   if(outer)fruitSites.push([id,outer.clone().add(V(0,-.064,0))])
  }
  if(!needle){
   // Connect outlying dabs by short forks, sharing the nearest inner
   // shoot. Omit spans already completely buried in pigment.
   const cluster=points.slice(first).map(p=>({p,d:p.distanceToSquared(center)}))
   cluster.sort((a,b)=>a.d-b.d)
   for(let i=0;i<cluster.length;i++){
    const {p,d}=cluster[i]
    let parent=center,gap=d
    for(let k=0;k<i;k++){
     const q=cluster[k].p,dist=p.distanceToSquared(q)
     if(dist<gap){gap=dist;parent=q}
    }
    if(gap>size*size*.36)forks.push([parent,p,name==='白桦',id])
   }
  }
 }
 const limb=(path,birch=false,sides=5)=>wood(path.map(([p,w])=>[...p,w]),birch,sides)
 function trunk(t,lean=0){
  if(upright)return foot.clone().add(V(0,H*t,0))
  return foot.clone().add(V(W*(.047*sin(t*7+phase)*t+lean*t),H*t,W*(.054*sin(t*9)*t+lean*t*.32)))
 }
 function stem(lean,width,birch=false){
  const chain=[-.025,.028,.105,.201,.349,.47,.55,.67,.79,.89,1].map(t=>[trunk(t,lean),width*(1.02-t*.93)*(t<.04?1.39:1)])
  limb(chain,birch,9)
  for(let i=0;i<5;i++){
   const a=i*TAU/5+phase
   limb([[trunk(.052,lean),width*.69],[foot.clone().add(V(cos(a)*width*1.7,.033,sin(a)*width*1.7)),width*.48],[foot.clone().add(V(cos(a)*width*3.47,-.057,sin(a)*width*3.47)),width*.09]],birch)
  }
 }
 function spire(){
  const larch=name==='落叶松',blue=name==='蓝杉',silver=name==='冷杉'
  const levels=H<2.5?6:silver?9:larch?11:12
  const lean=r(-.09,.10)
  stem(lean,.02*H)
  for(let i=0;i<levels;i++){
   const f=i/levels,t=(larch?.226:silver?.155:.121)+f*(larch?.719:silver?.764:.793)
   const length=W*(1-f)**(silver?1.09:blue?.91:.84)*(1+.066*sin(phase+3*i))
   const branches=floor((larch?6:8)-f*3)
   for(let j=0;j<branches;j++){
    const angle=j*TAU/branches+phase+i*2.39+r(-.22,.22)
    const u=V(cos(angle),0,sin(angle)),v=V(-u.z,0,u.x)
    const start=trunk(t+r(-.014,.014),lean),w=length*r(.71,1.14)
    const lift=silver?-.081:blue?.035:larch?.134:-.014
    const mid=start.clone().addScaledVector(u,w*.57).add(V(0,-w*.12,0))
    const tip=start.clone().addScaledVector(u,w).add(V(0,w*(lift+r(-.106,.146)),0))
    limb([[start,w*.032],[mid,w*.02],[tip,.004]],false,4)
    const massH=(larch?.145:silver?.156:.176)*W*(1-.63*f)
    const shade=r(-.067,.068)
    for(let k=0;k<3;k++){
     const p=k===0?start.clone().lerp(mid,.57):k===1?mid:tip
     const b=(1-.20*k),radius=.51*w+.036
     mass(p,radius*b,massH*b,radius*(larch?.69:.72)*b,angle,-.11+k*(silver?.12:.20),shade,true)
     if(k===2||larch)continue
     for(const s of [-1,1]){
      const bud=p.clone().addScaledVector(v,s*radius*.51).addScaledVector(u,radius*.19)
      mass(bud,radius*.66,massH*.47,radius*.30,angle+s*.71,.29,shade+.046,true)
     }
    }
   }
  }
  for(let k=0;k<15;k++){
   const t=.46+.035*k
   const radius=W*(.32-.018*k)
   mass(trunk(t,lean),radius*1.41,radius*.79,radius*.76,k*2.4,.91,r(-.07,.08),true)
  }
  // A single tapering leader keeps the tip sharp even on small trees.
  for(let j=0;j<92;j++){
   const f=j/92,a=phase+2.4*j,q=V(cos(a),0,sin(a))
   const p=trunk(.854+f*.155,lean).addScaledVector(q,W*(1-f)*r(.035,.142))
   stamp(p,q.clone().setY(.38),(.062+.098*(1-f))*min(1,W),.06+f*.1,q.clone().setY(1.34+f*4).normalize(),1)
  }
 }
 function column(){
  const lean=r(-.21,.13)
  stem(lean,.019*H)
  for(let i=0;i<38;i++){
   const t=.106+i*.0228,a=i*2.4+phase
   const w=W*(.704+.32*sin(t*Math.PI))*(1-.48*t)*min(1,(1.13-t)*3.5)
   const p=trunk(t,lean).add(V(w*.42*cos(a),0,w*.42*sin(a)))
   mass(p,w*r(.82,1.41),w*.57,w*.64,a,1.25,r(-.084,.095),true)
  }
 }
 function deciduous(){
  const birch=name==='白桦',fan=name==='银杏',oak=name==='栎树',red=name==='红枫'
  const lean=birch?.12:fan?-.07:red?.24:oak?-.13:.12
  const radius=H*(birch?.018:fan?.024:oak?.052:.037)
  const whorls=birch?24:fan?30:oak?27:23
  const trunkTip=birch||fan?1:.885
  const stemPoint=t=>trunk(t,lean).add(V(lean*W*.47*sin(7*t),0,.08*W*sin(t*10)))
  limb([-.042,.015,.069,.19,.28,.38,.51,.6,.7,.83,trunkTip].map(t=>[stemPoint(t),radius*(1.05-t)*(t<.03?1.48:1)]),birch,10)
  for(let i=0;i<whorls;i++){
   const f=i/whorls,a=phase+2.4*i+r(-.24,.29),u=V(cos(a),0,sin(a))
   const height=birch?.352+.63*f:fan?.414+.584*f:.497+.454*f
   const spread=fan?(.36+.74*sin(f*2.66)):(birch?.72+.28*sin(f*Math.PI):1)*sqrt(1-f**1.8)
   const w=spread*W*r(.52,.92)
   const start=stemPoint((.183+f*.48)*r(.88,1.08))
   const end=stemPoint(height).addScaledVector(u,w)
   end.y+=H*r(-.044,.054)
   const mid=start.clone().lerp(end,.49).add(V(.14*cos(a+1.7),H*(fan?.052:-.042),.14*sin(a+1.7)))
   const elbow=mid.clone().lerp(end,.54).add(V(r(-.118,.116),H*.021,r(-.12,.12)))
   limb([[start,radius*(birch?.377:.418)*(1-f*.70)],[mid,radius*.214],[elbow,radius*.112],[end,.006]],birch)
   const size=W*(birch?.309:oak?.397:fan?.281:.319)*r(.74,1.17)*(1-.25*f)
   const depth=size*(red?.36:fan?.68:oak?.78:birch?.94:.55)
   const tone=r(-.09,.078)
   mass(end,size,depth,size*.91,a,fan?.71:.13,tone)
   for(let k=0;k<6;k++){
    const b=TAU*k/6+a
    const q=end.clone().add(V(cos(b)*size*r(.57,1.09),r(-.45,1.03)*depth,sin(b)*size*r(.65,1)))
    const s=r(.36,.72)
    if(!(k%2))limb([[elbow,radius*.094],[q,.004]],birch,4)
    else forks.push([end,q,birch,id])
    mass(q,size*s,depth*s,size*s*.92,b,fan?.72:.21,tone+r(-.04,.06))
   }
  }
 }
 function umbrella(){
  const P=t=>foot.clone().add(V(W*(.31*sin(4.8*t)-.08*t),H*t,.12*W*sin(6*t)))
  limb([-.06,.025,.12,.23,.39,.50,.66,.78,.94].map(t=>[P(t),H*.051*(1.08-t)*(t<.03?1.53:1)]),false,10)
  for(let i=0;i<12;i++){
   const f=i/12,t=.334+.564*f,a=phase+i*2.4,u=V(cos(a),0,sin(a))
   const p=P(t),w=W*(1-f*.72)*r(.68,1.08)
   const mid=p.clone().addScaledVector(u,.53*w).add(V(0,-.056*H,0))
   const end=p.clone().addScaledVector(u,w).add(V(0,.063*H,0))
   limb([[P(t-.114),.024*H],[mid,.016*H],[end,.006*H]])
   for(let k=0;k<7;k++){
    const b=k*2.4+a,size=W*r(.25,.42)*(1-.28*f)
    const crest=end.clone().add(V(cos(b)*size,.034*H+r(-.085,.149),sin(b)*size*.66))
    limb([[mid,.011*H],[end.clone().lerp(crest,.53),.004*H],[crest,.008]],false,4)
    mass(crest,size,size*.373,size*.69,b,.094,r(-.08,.105),true,1.16)
    mass(crest.clone().add(V(0,.146*size,0)),size*.57,size*.36,size*.621,b,.21,.08,true)
   }
  }
  mass(P(.927),W*.517,W*.211,W*.46,.27,.13,.08,true)
 }
 for(id=0;id<grove.length;id++){
  branchOwner(id)
  let x,z
  ;[name,x,z,H,W]=grove[id]
  const spec=grove[id][5]
  if(spec.ownSeed)resetSeed(spec.seed)
  foot=V(x,ground(x,z)-.014,z);phase=r(0,TAU);ramp=palettes[name]
  ;({spire,column,umbrella,broad:deciduous})[spec.form]()
 }
 // Use a separate pass to leave the silhouettes and planting seed intact.
 for(const shoot of shoots){
  const {center,p,norm,u,size,bias}=shoot
  ramp=shoot.ramp;id=shoot.id;branchOwner(id)
  const fork=center.clone().lerp(p,.55).addScaledVector(u,.037)
  if(center.distanceTo(p)>.245){
   limb([[center,.011],[fork,.007],[p,.002]],grove[id][0]==='白桦',3)
  }
  for(let k=0;k<4;k++){
   const q=fork.clone().lerp(p,.22+.22*k)
   q.x+=size*r(-.25,.25);q.y-=size*r(.04,.39);q.z+=size*r(-.32,.32)
   stamp(q,norm,size*r(.42,.71),bias+r(-.09,.08),u,0)
  }
 }
 for(const [root,tip,birch,index] of forks){
  branchOwner(index)
  // A short fork curls up towards the leaf. Finish inside the dab so the
  // stem stays attached when the wind offsets its tips.
  const joint=root.clone().lerp(tip,.54)
  joint.y-=.017
  limb([[root,.0054],[joint,.0039],[tip,.0021]],birch,3)
 }
 const fruit=[]
 // Attach apples at the outer lower edge of distinct leaf clusters.
 for(const [index,row] of grove.entries()){
  const amount=row[5].fruit
  if(!amount)continue
  branchOwner(index)
  const sites=fruitSites.filter(([i])=>i===index)
  for(let j=0;j<Math.min(amount,sites.length);j++){
   const [,center]=sites[(j*53)%sites.length]
   const size=.072+.027*(.5+.5*cos(5*j))
   fruit.push([...center,size])
   pome(center,size)
   limb([[center,.011],[center.clone().add(V(.042,.153,0)),.009]],false,4)
  }
 }
 branchOwner(null)
 solids(true)
 if(fruit.length)scene.children.at(-1).userData.fruit=fruit
 // Keep only local pigment, normals and crown offsets. The shader samples
 // the current light-space depth of this tree and all its neighbours.
 const offsets=[],ink=[],directions=[],shape=[],normals=[]
 for(let i=0;i<points.length;i++){
  const p=points[i],n=axes[i],k=kinds[i],s=scales[i]
  normals.push(...n,owner[i])
  ink.push(paletteRow(species[i]),.188+.09*p.y/7+.038*n.y+.86*tones[i],r(-.018,.018))
  offsets.push(...p);directions.push(...dirs[i],k)
  shape.push(s*(k?1.61:1.27),s*r(.64,1.05),r(-.44,.44),floor(r(0,16)))
 }
 renderMarks(offsets,ink,directions,shape,canopyAtlas(),true,true,normals,side,upright)
}
