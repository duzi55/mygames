import {shrinePiece} from '../models/shrine-kit.js'

export const builders={
 shrine:(a,p)=>shrinePiece(a.id,p.lightPower)
}
