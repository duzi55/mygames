import {assemble} from '../src/core/assemble.js'
export {disposeObject} from '../src/core/resources.js'
export {boundsOf} from '../src/core/assemble.js'
import {audioAsset} from './music.js'
import {byId,hasImpostor} from './catalog.js'

// Each asset category compiles into its own code-split chunk in web builds,
// so inspecting a tree or camp item never downloads unrelated 3D generators.
const loaders={
 tree:()=>import('./builders/tree.js'),
 plant:()=>import('./builders/plant.js'),
 animal:()=>import('./builders/animal.js'),
 nature:()=>import('./builders/nature.js'),
 camp:()=>import('./builders/camp.js'),
 sky:()=>import('./builders/sky.js'),
 house:()=>import('./builders/house.js'),
 shrine:()=>import('./builders/shrine.js')
}
function loadCategory(category){
 const loader=loaders[category]
 if(!loader)throw Error('未知素材分类 '+category)
 // Let native import() deduplicate successful loads. Never retain a rejected
 // promise for the lifetime of the gallery.
 return loader()
}

// Each asset owns a group. The in-world coast keeps its sea-level origin.
// Use the same function in other scenes or in the single-asset inspector.
export async function createAsset(id,options={},site={}){
 const a=byId[id]
 if(!a)throw Error('未知素材 '+id)
 if(a.kind==='audio')return audioAsset(a)
 const mod=await loadCategory(a.category)
 if(a.kind==='coast'&&!site.preview)return mod.buildCoast(options,site)
 if(a.kind==='gltf')return assemble(id,options,mod.builders,await mod.loadModel(a.file))
 return assemble(id,options,mod.builders)
}

// Explicit opt-in. Neither browsing the catalogue nor creating the original
// asset loads the thumbnail compiler or any reduced geometry.
export async function createThumbnail(id,level,options={},paths){
 if(!byId[id]||byId[id].kind==='audio')throw Error('没有三维缩略图 '+id)
 if(level==='near')return {...await createAsset(id,options,{preview:true}),level}
 if(level==='impostor'&&hasImpostor(byId[id])){
  const {createImpostor}=await import('./levels/impostors/request.js')
  return createImpostor(id,options)
 }
 if(level!=='middle'&&level!=='far')throw Error('未知缩略层级 '+level)
 const {loadLevel}=await import('./levels/request.js')
 return loadLevel(id,level,options,createAsset,byId[id].kind==='trail'?paths:undefined)
}
