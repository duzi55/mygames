import {byId,recipe,hasImpostor} from '../../catalog.js'
import {atlases} from './prepared.js'
import {instantiate} from './render.js'

// The immutable catalogue atlas can serve any wind and placement. Changes
// to the source recipe produce a fresh set of views, shared across callers.
const custom=new Map()
async function generate(ref){
 const [{createAsset},{bakeImpostor}]=await Promise.all([import('../../create.js'),import('./bake.js')])
 const asset=await createAsset(ref.id,ref.params)
 try{return bakeImpostor(asset)}
 finally{asset.dispose()}
}
export async function readImpostor(id,options={}){
 const a=byId[id]
 if(!hasImpostor(a))throw Error('没有植被贴图 '+id)
 const ref=recipe(id,options)
 if('wind' in ref.params)ref.params.wind=a.defaults.wind
 const standard=Object.keys(a.defaults).every(k=>a.defaults[k]===ref.params[k])
 if(standard&&atlases[id])return atlases[id]()
 const key=JSON.stringify(ref)
 if(!custom.has(key)){
  const promise=generate(ref)
  custom.set(key,promise)
  if(custom.size>3)custom.delete(custom.keys().next().value)
  promise.catch(()=>{if(custom.get(key)===promise)custom.delete(key)})
 }
 return custom.get(key)
}
export async function createImpostor(id,options={}){
 return instantiate(await readImpostor(id,options),recipe(id,options))
}
export {instantiate}
