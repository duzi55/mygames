export {forest as build,floorY} from './grove.js'
export {identify} from '../../../presets/风格化的树/forest.js'
import {trail,floorY,inBounds} from './grove.js'
import {routeCamera} from '../../camera/walk.js'
export const pathCamera=(request,overview)=>routeCamera(request,overview,trail,floorY)
import {roam as followWolf} from '../../camera/roam.js'
import {instinct} from './instinct.js'
export const roam=(canvas,request)=>followWolf(canvas,request,{inBounds,floorY,trail,instinct})

export const view={woodland:true,homeTilt:.541,shadowSpan:32}
