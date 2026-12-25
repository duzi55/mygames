import {camp,tent} from '../../src/camp.js'
import {sampleLand} from '../../src/land.js'
import {litSolids} from '../../presets/风格化的树/common.js'
import {paint} from '../../presets/风格化的树/trees.js'
import {loadProp} from '../kaykit/load.js'

export const builders={
 tent:(a,p)=>{sampleLand(paint(),()=>tent(p.lightPower));litSolids()},
 fire:(a,p)=>{
  let tick
  sampleLand(paint(),()=>{tick=camp(true,p.flame)})
  litSolids()
  return (t,camera)=>tick(t*p.pace,camera)
 }
}
export const loadModel=file=>loadProp(file)
