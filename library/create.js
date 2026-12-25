import {assemble} from './assemble.js'
export {disposeObject,boundsOf} from './assemble.js'
import {audioAsset} from './music.js'
import {byId} from './catalog.js'

// Each asset category compiles into its own code-split chunk in web builds,
// so inspecting a tree or camp item never downloads unrelated 3D generators.
const loaders={
 tree:()=>import('./builders/tree.js'),
 plant:()=>import('./builders/plant.js'),
 animal:()=>import('./builders/animal.js'),
 nature:()=>import('./builders/nature.js'),
 camp:()=>import('./builders/camp.js'),
 sky:()=>import('./builders/sky.js'),
 shrine:()=>import('./builders/shrine.js')
}
const cache=new Map()
function loadCategory(category){
 if(!cache.has(category)){
  const loader=loaders[category]
  if(!loader)throw Error('未知素材分类 '+category)
  cache.set(category,loader())
 }
 return cache.get(category)
}

// One invocation owns one Three group. Coordinates are centred on its base.
// Use the same function in other scenes or in the single-asset inspector.
export async function createAsset(id,options={}){
 const a=byId[id]
 if(!a)throw Error('未知素材 '+id)
 if(a.kind==='audio')return audioAsset(a)
 const mod=await loadCategory(a.category)
 if(a.kind==='gltf')return assemble(id,options,mod.builders,await mod.loadModel(a.file))
 return assemble(id,options,mod.builders)
}
