import {shrinePiece} from '../../src/shrine-kit.js'

export const builders={
 shrine:(a,p)=>shrinePiece(a.id,p.lightPower)
}
