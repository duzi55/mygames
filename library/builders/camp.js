import {camp,tent} from '../models/camp.js'
import {sampleLand} from '../../src/environment/land.js'
import {litSolids} from '../../src/materials/batches.js'
import {paint} from '../../src/materials/brush.js'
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
