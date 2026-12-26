import {fernRock} from '../../src/environment/fern-rock.js'
import {water} from '../../src/environment/water.js'
import {paintedTerrain} from '../../src/environment/terrain.js'
import {paintedTrail} from '../../src/environment/painted-trail.js'
import {stoneGroup} from '../models/stone.js'
import {paint} from '../../src/materials/brush.js'

function hillside(params){
 return paintedTerrain({
  ...(params??{groundStyle:0,plotSize:8,shortGrass:0,ochre:34}),bounds:[-4,-4,4,4],segments:[136,136],
  floorY:params?(x,z)=>.52*Math.exp(-((x+1.62-.36*z)**2*.31+(z+1.62)**2*.27))+
   .25*Math.exp(-((x-1.85+.23*z)**2*.56+(z+.84)**2*.33))-.071*z+
   .048*Math.sin(1.61*x+.75*z)+.036*Math.cos(3.5*z-1.62*x)+.014*Math.sin(5.2*z+.58*x):
   (x,z)=>.37*Math.sin(.8*x+.35*z)+.17*Math.cos(1.64*z-.18*x)-.07*z+.055*Math.sin(3.1*x+2.1*z),
  margin:(x,z)=>{
   const a=Math.atan2(z,x)
   return 3.6+.16*Math.sin(a*5)+.113*Math.cos(a*8)+.066*Math.sin(a*13)-Math.hypot(x,z)
  }
 })
}
export const builders={
 terrain:(a,p,content)=>{content.add(hillside(p).mesh)},
 trail:(a,p,content)=>{
  const hill=hillside()
  const curve=Array.from({length:42},(_,i)=>{
   const z=4-i*8/41
   return [1.07*Math.sin(z*1.08-.57)+.16*z,z]
  })
  content.add(hill.mesh)
  content.trail=paintedTrail(hill,[curve],p,{editable:true})
  content.trail.example=[curve]
 },
 rock:(a,p)=>a.id==='nature.fern-rock'?fernRock(p):stoneGroup(a),
 water:(a,p)=>{
  const flow=water(paint(),[])
  return t=>flow(t*p.speed)
 }
}
