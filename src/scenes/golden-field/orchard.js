import {scene,resetSeed,r,palette,V,TAU,litSolids} from '../../materials/batches.js'
import {paint} from '../../materials/brush.js'
import {sampleLand} from '../../environment/land.js'
import {fieldVegetation} from '../../environment/vegetation.js'
import {hillOrchard,hillHedges} from '../../../library/scenes.js'
import {understory} from '../../environment/understory.js'
import {grassMargin,swale,west,east,crossSlope,headgate,terrace} from './country.js'
import {cultivated,headland,trail} from './landscape.js'
import canopies from './canopies.json'

export function orchard(ground,sites,request,outerFloor){
 const rows=[],rootBeds=[]
 const standards=[...hillOrchard,...headland.map(p=>['oak',...p]),
  ['oak',swale(81),81,3.46,1.57],['oak',swale(79),79,2.1,1.17],
  ['apple',27.93,east(27.93),2.48,1.28],['oak',-52,west(-52),3.9,1.98]]
 // Break the inland crest with little stands above the arable boundary.
 for(const [cx,cz,h] of [[-84,99,4.31],[-104,123,4.88],[-82,58,3.71],
   [-104,24,3.08],[-64,148,3.68],[16,162,3.98],[83,119,3.87],[92,34,4.93]]){
  for(let i=0;i<5;i++)standards.push([i===1?'juniper':'oak',
   cx+i*1.65+2.1*Math.sin(i+cz),cz+i*1.58,h*(.54+.43*Math.cos(i*.71)**2),1.84])
 }
 // Sparse windbreaks on the low land beyond the inlet. Carry the
 // irregular dark edge of the near fields into the haze in small groups.
 for(const [x,z,k] of [[-96,1,4],[-129,-18,3],[-108,-36,5],[-81,3,2],[-114,30,4]]){
  for(let i=0;i<k;i++)standards.push(['oak',x+1.67*i,z-.71*i+Math.cos(i*3.72),1.74+.85*Math.sin(.78*i+z),1.25])
 }
 for(const [i,[name,x,z,height,w]] of standards.entries()){
  const id='tree.'+name
  rows.push({id,x,z,scale:height/canopies[id].size[1],yaw:(i*2.39)%TAU})
  if(ground.heightAt(x,z)!==null)rootBeds.push([x,z,w])
 }
 function hedge(x,z,yaw,bushHeight,hedgeLength,seed){
  rows.push({id:'plant.hedgerow',x,z,yaw,params:{bushHeight,hedgeLength,seed,density:.88}})
  for(let i=-1;i<=1;i++)rootBeds.push([x+i*.34*hedgeLength*Math.cos(yaw),z+i*.34*hedgeLength*Math.sin(yaw),bushHeight*.81])
 }
 hillHedges.forEach((row,i)=>hedge(...row,4719+i*831))
 // The house study supplies planting beds only. Every visible shrub here
 // uses the gallery's shared roots, tips and full forked stems on approach.
 for(const [i,[x,z,radius,height]] of sites.entries()){
  if(!cultivated(x,z,.18)||rootBeds.some(([px,pz,size])=>Math.hypot(x-px,z-pz)<size*.83))continue
  const axis=.46*Math.sin(2*i)
  // Fit a shortened hedge along the wall if a full bed would cross
  // the stone apron. Keep both the gate and the side lanes passable.
  for(let length=Math.min(6.85,Math.max(2,1.81*radius));length>=2;length=Math.max(2,length*.71)){
   const yaw=[axis,axis+1.24,axis-.93].find(a=>[-.45,-.22,.22,.45].every(f=>
    cultivated(x+f*length*Math.cos(a),z+f*length*Math.sin(a),.27)))
   if(yaw!==undefined){
    hedge(x,z,yaw,Math.min(1.74,height*.84),length,6315+132*i)
    break
   }
   if(length===2)break
  }
 }
 for(const [line,rows] of [
  [crossSlope,[[-8.4,1.53,3.96],[-5.12,1.04,3.23],[-1.83,.64,2.38],[1.28,.76,2.74]]],
  [west,[[-48.7,1.21,5.31],[-57,1.82,5.66],[-39.71,.83,4.23],[-22.52,.95,3.53]]],
  [east,[[19.7,1.11,4.2],[27.5,1.7,3.8],[35.4,.83,6.21],[50.65,1.63,4.53]]],
  [terrace,[[-53.81,.86,3.62],[-42.88,.925,3.12],[-40.6,.57,2.45],[-24.5,.89,3.27]]],
  [headgate,[[-31.32,1.52,4.57],[-20.72,1.32,4.75],[-12.5,1.31,3.8]]]]){
  for(const [x,h,w] of rows)hedge(x,line(x),Math.atan2(line(x-1.2)-line(x+1.2),2.4),h,w,8972+rows.length*105+Math.round(x*8))
 }
 for(const z of [21,31,38,47,81,88,97,102,119]){
  hedge(swale(z),z,1.43-.08*Math.sin(z),.86+.53*Math.cos(z*.2),3.68,7311+z)
 }
 const plants=understory(palette('27322a 313f2a 5f6627 818332 ab9d42 d3b554'),true,true)
 resetSeed(5819)
 for(const [x,z,radius] of rootBeds){
  ground.underpaint?.(x,z,radius*.82,.89)
  for(let i=0;i<7+radius*9;i++){
   const a=r(0,TAU),d=radius*r(.22,1.24),u=x+d*Math.cos(a),v=z+d*Math.sin(a)
   if(!cultivated(u,v))continue
   const p=V(u,ground.heightAt(u,v)-.016,v)
   if(i%4===0)plants.rosette(p,r(.28,.63),r(.16,.33))
   else plants.turf(p,r(.26,.69),r(.087,.26))
  }
 }
 // The last full heads give way to cut straw, then the broad slope wash.
 // Keep the ground-locked turf atlas and its cupped leaves common to both.
 const straw=palette('503f22 75502a 987131 c19147 e1ad57 f3ce76 ffe6b3')
 resetSeed(1813)
 for(let i=0;i<4390;i++){
  const z=r(24,87),d=r(-14,14),x=trail(z)+d
  const band=.46*Math.sin(x*.81+z*.48)+.35*Math.cos(z*.92-x*.16)
  if(Math.abs(d)<1.09||r()>.52+band||!cultivated(x,z,.1))continue
  const shade=r(.37,.81),height=r(.08,.23)*(1+.24*band)
  ground.underpaint?.(x,z,height*1.6,.33)
  for(let j=0;j<r(2,5);j++){
   const u=x+r(-.36,.34),v=z+r(-.13,.14)
   const p=V(u,ground.heightAt(u,v)-.014,v)
   plants.turf(p,shade,height*r(.65,1.05),straw)
  }
 }
 // Short, interrupted grazing patches below the walls. The village
 // has its own paving, lanes and planting beds instead of tall grain.
 resetSeed(961)
 const herbs=palette('2a3129 3c4829 505529 747635 919147 ada155 d1b26d')
 for(let i=0;i<5100;i++){
  const x=r(-25,27),z=r(-6,38)
  const patch=.52*Math.sin(x*.712+z*.387)+.36*Math.cos(z*1.08-x*.75)
  if(z<5&&Math.abs(x)<15||!cultivated(x,z,.18)||r()>.56+patch)continue
  const h=r(.11,.29),t=r(.19,.69)
  ground.underpaint?.(x,z,h*1.26,.49)
  for(let j=0;j<4;j++){
   const u=x+r(-.366,.345),v=z+r(-.157,.175)
   if(!cultivated(u,v))continue
   const p=V(u,ground.heightAt(u,v)-.014,v)
   if(j===0&&r()<.28)plants.rosette(p,t,h*1.24)
   else plants.turf(p,t,h*r(.6,1.06),herbs)
  }
 }
 // Let sorrel run in cool colonies, with a few flowering edges at
 // the drier shoulders. Avoid a regular distribution of isolated tufts.
 const bloom=[]
 const banks=palette('1e3431 34432a 59632d 818339 a9a549 cdb25c')
 resetSeed(7701)
 for(let i=0;i<12300;i++){
  const z=r(1,134),x=r(-60,59)
  const wet=grassMargin(x,z)
  if(wet<.27||Math.abs(x-trail(z))<1.23||!cultivated(x,z))continue
  const patch=.5+.29*Math.cos(1.22*x-.65*z)+.24*Math.sin(x*.57+z*1.527)
  if(r()>.22+.81*patch)continue
  const width=r(.34,1.09),up=r(.14,.31),shade=r(.29,.61)+.16*patch
  const colony=r(),count=Math.floor(6+width*10)
  const bloomEdge=colony>.876&&wet<.989
  const az=r(-1.55,1.55)
  ground.underpaint?.(x,z,width*.58,.83)
  for(let j=0;j<count;j++){
   const a=r(0,TAU),d=Math.sqrt(r())
   const u=x+d*width*(Math.cos(a)*Math.cos(az)-.52*Math.sin(a)*Math.sin(az))
   const v=z+d*width*(Math.cos(a)*Math.sin(az)+.52*Math.sin(a)*Math.cos(az))
   if(grassMargin(u,v)<.11||Math.abs(u-trail(v))<.77||!cultivated(u,v))continue
   const p=V(u,ground.heightAt(u,v)-.017,v)
   const h=up*(1-.59*d*d)*r(.68,1.25),t=shade+r(-.07,.1)
   if(colony<.21&&j%3===0)plants.sorrel(p,t,h*1.24)
   else if(colony<.39&&j%4===0)plants.rosette(p,t,h*1.36)
   else plants.turf(p,t,h,banks)
   if(bloomEdge&&j%3===0)bloom.push([p,t,h+r(.087,.152)])
  }
 }
 // Put the broadest leaves below the irregular line of the last
 // wheat stems. They catch the light outside and fall into olive
 // half-tones beneath the crop.
 const tussocks=palette('241e16 35301b 494521 67702e 919338 b9a549 d0b756')
 resetSeed(51097)
 for(let j=0;j<36200;j++){
  const x=r(-61,57),z=r(4,136)
  const wet=grassMargin(x,z)
  if(wet<.038||wet>.69||Math.abs(x-trail(z))<1.18||!cultivated(x,z))continue
  const w=r(.21,.43),height=r(.141,.282),shade=.153+wet*.47+r(-.04,.133)
  for(let k=0;k<5;k++){
   const u=x+w*r(-1,1),v=z+w*r(-1,1)
   const p=V(u,ground.heightAt(u,v)-.018,v)
   plants.turf(p,shade+r(-.053,.051),height*r(.68,1.23),tussocks)
  }
 }
 if(bloom.length){
  sampleLand(paint(),({flower})=>{for(const [p,t,h] of bloom)flower(p,t,h,false)})
  litSolids()
 }
 const roots=plants.finish(17)
 const plantsByDistance=fieldVegetation(rows,(x,z)=>ground.heightAt(x,z)??outerFloor(x,z),request,canopies,{impostors:true})
 scene.add(plantsByDistance.root)
 return {prepare:plantsByDistance.prepare,update(eye){
  roots(eye)
  if(plantsByDistance.update(eye))request?.()
 }}
}
