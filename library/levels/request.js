import {byId,recipe} from '../catalog.js'
import {prepared} from './prepared.js'
import {restoreLevel} from './restore.js'

// Share an in-flight compilation for matching custom recipes. Never cache
// live objects, GPU resources or failed promises.
const recent=new Map()
async function buildCustom(ref,createAsset){
 const key=JSON.stringify(ref)
 if(!recent.has(key)){
  const pending=(async()=>{
   const {compileLevels}=await import('./compile.js')
   const source=await createAsset(ref.id,ref.params,{preview:true})
   try{return await compileLevels(source)}
   finally{source.dispose()}
  })()
  recent.set(key,pending)
  if(recent.size>4)recent.delete(recent.keys().next().value)
  pending.catch(()=>{if(recent.get(key)===pending)recent.delete(key)})
 }
 return recent.get(key)
}

export async function loadLevel(id,level,options,createAsset){
 const ref=recipe(id,options)
 const {defaults}=byId[id]
 const params={...ref.params}
 // These controls change uniforms or playback, never the geometry.
 for(const key of ['wind','speed','swell','cloudCover','cloudShade','opticalDepth','pace','lightPower'])if(key in params)params[key]=defaults[key]
 const standard=Object.entries(params).every(([k,v])=>v===defaults[k])
 const read=standard&&prepared[id]?.[level]
 const record=read?await read():(await buildCustom({...ref,params},createAsset))[level]
 return restoreLevel(record,ref)
}
