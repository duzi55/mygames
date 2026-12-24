import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {paintProp} from './paint.js'
import barrel from './barrel.gltf'
import pail from './bucket_water.gltf'
import logs from './resource_lumber.gltf'
import cart from './wheelbarrow.gltf'
import barrelBin from './barrel.bin'
import pailBin from './bucket_water.bin'
import logsBin from './resource_lumber.bin'
import cartBin from './wheelbarrow.bin'
const models={barrel:[barrel,barrelBin],bucket_water:[pail,pailBin],resource_lumber:[logs,logsBin],wheelbarrow:[cart,cartBin]}
export async function loadProp(file){
 const [data,bin]=models[file]
 const gltf={...data,buffers:[{...data.buffers[0],uri:bin}],materials:[{}],textures:[],images:[]}
 const {scene}=await new GLTFLoader().parseAsync(JSON.stringify(gltf),'')
 paintProp(scene,file)
 return scene
}
