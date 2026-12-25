import {solids,litSolids,resetSeed} from '../materials/batches.js'
import {land,finishStrokes} from './land.js'
import {water} from './water.js'

export function stream(brush,makeCamp){
 resetSeed(82162)
 land(!makeCamp)
 let animate
 if(makeCamp){
  solids()
  animate=makeCamp()
  litSolids()
 }
 finishStrokes(brush)
 const flow=water(brush)
 solids()
 return {brush,animate,flow}
}
