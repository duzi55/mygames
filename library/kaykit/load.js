import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshBasicMaterial,Float32BufferAttribute} from 'three'
import texture from './hexagons_medieval.png'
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
 const gltf={...data,buffers:[{...data.buffers[0],uri:bin}],images:[{...data.images[0],uri:texture}]}
 const {scene}=await new GLTFLoader().parseAsync(JSON.stringify(gltf),'')
 scene.traverse(o=>{
  if(!o.isMesh)return
  const original=o.material
  const n=o.geometry.attributes.normal,colors=[]
  for(let i=0;i<n.count;i++){
   const k=.75+.64*n.getY(i)-.35*n.getX(i)+.23*n.getZ(i)
   colors.push(k*1.08,k,k*.91)
  }
  o.geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  o.material=new MeshBasicMaterial({map:original.map,vertexColors:true})
  original.dispose()
 })
 return scene
}
