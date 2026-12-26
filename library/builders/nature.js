import * as T from 'three'
import {boundsOf} from '../../src/core/assemble.js'
import {disposeObject} from '../../src/core/resources.js'
import {recipe,byId} from '../catalog.js'
import {coast} from '../../src/environment/coast.js'
import {fernRock} from '../../src/environment/fern-rock.js'
import {water} from '../../src/environment/water.js'
import {stoneGroup} from '../models/stone.js'
import {paint} from '../../src/materials/brush.js'

// The walkable coast has a sea-level origin. Do not centre the horizon
// or lift the seabed to y=0 as for a tabletop specimen.
export function buildCoast(options,site){
 const ref=recipe('nature.coast',options)
 const root=new T.Group()
 root.name=byId[ref.id].name
 root.userData.recipe=ref
 const {update}=coast(root,ref.params,site)
 return {root,content:root,bounds:boundsOf(root),recipe:ref,update,dispose:()=>disposeObject(root)}
}

export const builders={
 coast:(a,p,content)=>coast(content,p,{preview:true}).update,
 rock:(a,p)=>a.id==='nature.fern-rock'?fernRock(p):stoneGroup(a),
 water:(a,p)=>{
  const flow=water(paint(),[])
  return t=>flow(t*p.speed)
 }
}
