import {trees} from '../../presets/风格化的树/trees.js'
import {camp} from '../camp.js'
import {stream} from './stream.js'
import {campGrass} from '../land.js'
import {canopyGaps} from '../habitat.js'
import {meadowWash} from '../grassland.js'

export function build(){
 const result=stream(trees(false),camp)
 const open=canopyGaps([{x:-3.02,z:-.61,radius:1.65},{x:2.95,z:-1.76,radius:1.79}])
 const meadow=meadowWash({bladeHeight:.205,tone:.54})
 const update=meadow.sow(campGrass(open))
 const fire=result.animate
 return {...result,animate(t,eye){fire(t,eye);update(eye)}}
}
