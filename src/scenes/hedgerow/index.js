import * as T from 'three'
import {scene} from '../../materials/batches.js'
import {routeCamera} from '../../camera/walk.js'
import {hedgerowPlan} from '../../../library/scenes.js'
import {fieldVegetation} from '../../environment/vegetation.js'
import {fieldGround} from '../../environment/field-ground.js'
import canopies from './canopies.json'

const {sin,cos}=Math
const {smoothstep,clamp,lerp}=T.MathUtils
export const trail=z=>1.81*sin(z*.091)-.97*sin(z*.187)+.29*sin(z*.32)+.58*cos(.21*z)
export function floorY(x,z){
 const bank=smoothstep(z,24,121)
 const hill=3.25*smoothstep(-z,-17,21)+1.68*sin(.072*x+.43)*cos(.045*z)
 return 11.7*bank+hill+.28*sin(.18*x+.061*z)+.27*cos(.21*z-.099*x)
  +.055*sin(.61*x-.42*z)+.028*sin(.57*z+.83*x)+.009*sin(2.3*z-x)
  +smoothstep(-z,25,154)*(3.2+2.58*sin(x*.035+z*.023)+1.42*cos(x*.083-z*.056))
}

export const view={immersive:true,far:340,startZ:96,flightBounds:[-46,46,-32,111],flightSpeed:3.7}
export const pathCamera=(request,overview)=>routeCamera(request,overview,trail,floorY,1,{
 startZ:view.startZ,endZ:-5.34,speed:3.76,far:view.far,shift:()=>0,
 frame(cam,t,yaw,pitch){
  const {x,z}=cam.position
  const near=smoothstep(t,.31,.77),atTrees=smoothstep(t,.81,1)
  const bend=smoothstep(t,.36,.58)*(1-smoothstep(t,.61,.72))
  const ahead=lerp(33,10,near)
  const aim=Math.atan2(trail(z-ahead)-x,ahead)
  cam.fov=clamp(48/Math.sqrt(cam.aspect),37,56)+near*10+atTrees*15
  cam.rotation.set(pitch-.105-.042*bend+.12*near+.176*atTrees,
   yaw+.068*(1-near)-aim*.52+.226*bend-.062*atTrees,0,'YXZ')
 }
})

export function build(season,request){
 const rows=hedgerowPlan()
 const landscape=fieldGround(rows,floorY,trail)
 const plants=fieldVegetation(rows,floorY,request,canopies)
 scene.add(plants.root)
 return {shadowSpan:88,animate(_,eye){
  landscape(eye)
  if(plants.update(eye))request?.()
 }}
}
