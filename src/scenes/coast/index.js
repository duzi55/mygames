import * as T from 'three'
import {scene,resetSeed} from '../../materials/batches.js'
import {coast,shoreZ,beachY} from '../../environment/coast.js'
import {routeCamera} from '../../camera/walk.js'
import {recipe} from '../../../library/catalog.js'
import {baySky,cloudRelief} from './sky.js'

const {smoothstep}=T.MathUtils
const {sin,cos,exp}=Math
export const metresPerUnit=4
export const view={immersive:true,far:1550,flightBounds:[-13,13,-7.5,38],flightSpeed:1.31}
export const trail=z=>.73*sin(z*.367)*sin(z*.137)+.43*sin(z*.71)*smoothstep(z,2,9)
export function height(x,z,d=z-shoreZ(x)){
 if(d<=1.35)return beachY(x,d)
 // Plain test slope above the swash. The asset itself ends at d=1.25.
 const rise=Math.min(T.MathUtils.lerp(d,z,smoothstep(z,2,14)),55)
 const slope=.074*rise+.171*T.MathUtils.clamp(z-3,0,52)+.12*sin(.38*x+.25*z)+.059*cos(.49*z-.28*x)
 const spit=.36*exp(-((x-13.4)**2*.069+(z+8.4)**2*.094))
 return T.MathUtils.lerp(beachY(x,d),spit+slope,smoothstep(d,1.35,4.83))
}
export const floorY=(x,z)=>Math.max(.012,height(x,z))

export const pathCamera=(request,camera)=>routeCamera(request,camera,trail,floorY,metresPerUnit,{
 startZ:32,endZ:.22,far:view.far,speed:2.82,lookAhead:4,
 shift:()=>0,
 fov:(aspect,t)=>T.MathUtils.clamp(39/Math.sqrt(aspect),31,46)+9*smoothstep(t,.73,1),
 pitch:(t,aspect)=>-.095-.02*smoothstep(t,.22,.64)-.079*smoothstep(t,.84,.996)-.083*Math.max(0,1-aspect),
 heading:(t,heading)=>heading*.33*(1-smoothstep(t,.7,.92))+.093+.552*smoothstep(t,.655,.981)
})

export function build(){
 resetSeed(7281)
 const clouds=cloudRelief()
 const inlandRows=[...Array.from({length:15},(_,i)=>1.5+i*.25),
  ...Array.from({length:75},(_,i)=>5.5+i*.5),48,56,72,110,240,500,2000]
 const bay=coast(scene,recipe('nature.coast').params,{shore:shoreZ,height,inlandRows})
 scene.add(baySky(bay.atlas,clouds))
 return {animate:bay.update}
}
