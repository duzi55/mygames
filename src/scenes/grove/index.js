import {MathUtils} from 'three'
import {scene} from '../../materials/batches.js'
import {fieldGround} from '../../environment/field-ground.js'
import {fieldVegetation} from '../../environment/vegetation.js'
import {routeCamera} from '../../camera/walk.js'
import {grovePlan,groveStart} from '../../../library/scenes.js'
import canopies from './canopies.json'

const {sin,cos,exp,PI}=Math
const {smoothstep}=MathUtils
const rad=PI/180
const curve=(d,c,s)=>exp(-((d-c)**2)/(s*s))
export function floorY(x,z){
 const d=groveStart-z
 return (.88*smoothstep(d,15,42)+4.8*smoothstep(d,38,80)-3.1*smoothstep(d,80,128))+
  .74*curve(d,0,9)+.78*curve(d,30,12)*sin(x*.125)+.9*curve(x,-14,17)*curve(d,75,14)
  +.45*sin(.1*x+.05*d)*cos(.12*d)+.26*sin(.18*x-.065*d)+.12*cos(.22*x+.24*d)
  +.05*sin(.43*x)*sin(.4*d)+.029*sin(.87*x-d)+.013*sin(2.2*x+1.07*d)
  +smoothstep(d,81,199)*(4.6*sin(.048*x+.019*d)+3.9*cos(x*.059-d*.072)+2.6*cos(d*.054))
}
export function trail(z){
 const d=groveStart-z
 return 1.13*sin(d*.32-.78)+1.4*sin(.14*d+.15)+2.3*curve(d,34,9)-14.8*curve(d,68,11)-8.6*curve(d,83,10)
}

export const view={immersive:true,startZ:groveStart,far:345,flightBounds:[-46,46,-56,46],flightSpeed:4}
export function frame(camera){
 camera.position.set(0,floorY(0,groveStart)+2.55,groveStart)
 camera.rotation.set(-2.65*rad,0,0,'YXZ')
 camera.fov=48.75
 camera.updateProjectionMatrix()
 camera.updateMatrixWorld()
}

// The regular scene player and recorder share the comparison planting.
export function pathCamera(request,overview){
 return routeCamera(request,overview,trail,floorY,1,{
  startZ:groveStart,endZ:-42,far:view.far,speed:3.6,shift:()=>0,
  frame(camera,t,yaw,pitch){
   const leave=smoothstep(t,0,.085)
   const {x,y,z}=camera.position
   const ahead=Math.atan2(trail(z-12)-x,12)
   camera.fov=48.75+leave*5
   camera.position.x=x*leave
   camera.position.y=MathUtils.lerp(floorY(0,groveStart)+2.55,y,leave)
   camera.rotation.set(pitch-2.65*rad,yaw-ahead*leave,0,'YXZ')
  }
 })
}

export function build(season,request){
 const rows=grovePlan()
 const field=fieldGround(rows,floorY,trail)
 const plants=fieldVegetation(rows,floorY,request,canopies,{impostors:true})
 scene.add(plants.root)
 return {
  shadowSpan:102,
  animate(_,eye){
   field(eye)
   if(plants.update(eye))request?.()
  },
  async still(eye,mode){
   field(eye)
   return plants.still(eye,mode)
  }
 }
}
