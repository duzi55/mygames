import {fernRock} from '../../src/environment/fern-rock.js'
import {water} from '../../src/environment/water.js'
import {stoneGroup} from '../models/stone.js'
import {paint} from '../../src/materials/brush.js'

export const builders={
 rock:(a,p)=>a.id==='nature.fern-rock'?fernRock(p):stoneGroup(a),
 water:(a,p)=>{
  const flow=water(paint(),[])
  return t=>flow(t*p.speed)
 }
}
