// Synchronous subset for the shrine. Never import an entire preview category.
import {treeForms} from './models/trees.js'
import {stoneGroup} from './models/stone.js'
import {shrinePiece} from './models/shrine-kit.js'

export const scenery={...treeForms,rock:stoneGroup,shrine:(a,p)=>shrinePiece(a.id,p.lightPower)}
