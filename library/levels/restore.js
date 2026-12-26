import * as T from 'three'
import {capture,air} from '../../src/materials/batches.js'
import {brushEdges} from '../../src/materials/coverage.js'
import {clock,wind,gust} from '../../src/environment/wind.js'
import {light} from '../../src/lighting/light.js'
import {setLightPower} from '../../src/lighting/local-lights.js'
import {disposeObject,shareResources} from '../../src/core/resources.js'
import {byId} from '../catalog.js'
import {bytes} from './decode.js'

function geometry({attributes,instances,index,casters}){
 const g=instances!=null?new T.InstancedBufferGeometry():new T.BufferGeometry()
 if(instances!=null)g.instanceCount=instances
 for(const [name,[lo,step,data,perInstance]] of Object.entries(attributes)){
  const packed=new Uint16Array(bytes(data)),values=new Float32Array(packed.length),size=lo.length
  for(let i=0;i<values.length;i++)values[i]=lo[i%size]+step[i%size]*packed[i]
  const Attribute=perInstance?T.InstancedBufferAttribute:T.BufferAttribute
  g.setAttribute(name,new Attribute(values,size))
 }
 if(index){
  const Type=[,Uint8Array,Uint16Array,,Uint32Array][index[0]]
  const indices=new Type(bytes(index[1]))
  g.setIndex(new T.BufferAttribute(indices,1))
  if(casters){
   const mask=new Uint8Array(bytes(casters)),shadow=[]
   for(let i=0,t=0;i<indices.length;i+=3,t++)if(mask[t>>3]&(1<<(t&7)))
    shadow.push(indices[i],indices[i+1],indices[i+2])
   const depth=new T.BufferGeometry()
   depth.setAttribute('position',g.attributes.position)
   depth.setIndex(shadow)
   g.userData.caster=depth
  }
 }
 return g
}
async function texture({url,field,...settings}){
 if(field){
  const {inflateSync}=await import('fflate')
  const data=inflateSync(new Uint8Array(bytes(url)))
  return Object.assign(new T.DataTexture(data,...field),settings,{needsUpdate:true})
 }
 const image=new Image()
 image.src=url
 await image.decode()
 return Object.assign(new T.Texture(image),settings,{needsUpdate:true})
}
async function restoreMaterial(record,loadTexture){
 if(record.color){
  const {map,color,...settings}=record
  return new T.MeshBasicMaterial({...settings,color:new T.Color().fromArray(color),map:map?await loadTexture(map):null})
 }
 const {uniforms:values,brush,...source}=record
 const uniforms={...light,seconds:clock,air,windPower:wind,gustPoint:gust,brushSamples:{value:0}}
 for(const [name,value] of Object.entries(values)){
  if(value===null||typeof value!=='object'){uniforms[name]={value};continue}
  if(value.vector){
   const Type=[,,T.Vector2,T.Vector3,T.Vector4][value.vector.length]
   uniforms[name]={value:new Type().fromArray(value.vector)}
  }else if(value.color)uniforms[name]={value:new T.Color().fromArray(value.color)}
  else uniforms[name]={value:await loadTexture(value)}
 }
 return new T.ShaderMaterial({...source,defines:{...source.defines},uniforms,...(brush?brushEdges:{})})
}

// The source sprites face the camera. Preserve their centres and colours
// while rotating them in the local frame of a placed miniature.
function faceEye(mesh){
 const local=new T.Quaternion(),rotation=new T.Quaternion(),m=new T.Matrix4()
 const p=new T.Vector3(),s=new T.Vector3()
 return camera=>{
  mesh.getWorldQuaternion(local).invert().multiply(camera.getWorldQuaternion(rotation))
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m)
   m.decompose(p,rotation,s)
   mesh.setMatrixAt(i,m.compose(p,local,s))
  }
  mesh.instanceMatrix.needsUpdate=true
 }
}
async function restoreSurfaces(root,record){
 const textures=new Map()
 const loadTexture=t=>{
  const key=[t.wrapS,t.wrapT,t.flipY,t.colorSpace,t.field,t.minFilter,t.magFilter,t.generateMipmaps,t.anisotropy,t.url].join('|')
  if(!textures.has(key))textures.set(key,texture(t))
  return textures.get(key)
 }
 const materials=await Promise.all(record.materials.map(m=>restoreMaterial(m,loadTexture)))
 for(const data of record.meshes){
  const g=geometry(data),m=materials[data.material],batch=data.batch
  const mesh=batch?new T.InstancedMesh(g,m,batch.count):new T.Mesh(g,m)
  if(batch){
   mesh.instanceMatrix.array.set(new Float32Array(bytes(batch.matrices)))
   if(batch.colors)mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(bytes(batch.colors)),3)
   if(batch.billboard)mesh.userData.billboard=true
  }
  mesh.matrix.fromArray(data.matrix)
  mesh.matrixAutoUpdate=false
  mesh.visible=data.visible
  mesh.renderOrder=data.order
  mesh.frustumCulled=!batch&&!g.isInstancedBufferGeometry
  if(data.solid)mesh.userData.solidOccluder=true
  root.add(mesh)
 }
 for(const lamp of record.lamps){
  const source=new T.PointLight(new T.Color().fromArray(lamp.color),lamp.intensity,lamp.distance)
  source.matrix.fromArray(lamp.matrix)
  source.matrixAutoUpdate=false
  source.userData={groveLight:true,baseIntensity:lamp.base??lamp.intensity,span:lamp.span}
  root.add(source)
 }
}

// The same asset and tier can be planted repeatedly. The prototype owns
// immutable buffers and textures. Transforms, light controls and animation
// uniforms belong to the live instance, including simultaneous requests.
const prototypes=new WeakMap()
async function buildPrototype(record,shared){
 const group=new T.Group()
 if(record.meshes)await restoreSurfaces(group,record)
 else if(record.cloud){
  const {paintCloud}=await import('./cloud-view.js')
  group.add(paintCloud(record))
 }
 else{
  const {crownBrushes,paintTreeProxy}=await import('../models/tree-distance.js')
  const {id,params}=record.recipe
  const atlas=crownBrushes(shared)({id,data:record})
  const middle=record.level==='middle'
  if(record.leaves)capture(group,()=>paintTreeProxy({id,data:record},atlas,middle))
  else{
   const {hedgePlan,paintHedge}=await import('../models/hedgerow.js')
   group.position.fromArray(record.offset)
   capture(group,()=>paintHedge(hedgePlan({params},()=>0),middle?1:0,atlas))
  }
 }
 for(const mesh of group.children){
  if(!mesh.isMesh)continue
  const m=mesh.material
  shared.add(mesh.geometry)
  if(mesh.geometry.userData.caster)shared.add(mesh.geometry.userData.caster)
  if(m.map)shared.add(m.map)
  for(const [name,u] of Object.entries(m.uniforms||{})){
   if(!(name in light)&&u.value?.isTexture)shared.add(u.value)
  }
  // The reduced tier is already the intended geometry. Do not clone a
  // second, interactive draft or let it replace the pen strokes on drag.
  if(mesh.userData.draft){mesh.userData.draft.dispose();delete mesh.userData.draft}
 }
 return group
}

function liveMaterial(material,windPower,progress){
 if(!material.isShaderMaterial)return material.clone()
 const {vertexShader,fragmentShader,defines,side,depthWrite,transparent,alphaToCoverage}=material
 const uniforms={}
 for(const [name,u] of Object.entries(material.uniforms)){
  if(name in light)continue
  const v=u.value
  uniforms[name]={value:ArrayBuffer.isView(v)?v.slice():v?.isTexture||!v?.clone?v:v.clone()}
 }
 Object.assign(uniforms,light,{seconds:clock,air,windPower,gustPoint:gust})
 if(uniforms.t)uniforms.t=progress
 return new T.ShaderMaterial({vertexShader,fragmentShader,defines:{...defines,ASSET_THUMBNAIL:1},side,depthWrite,transparent,
  uniforms,...(alphaToCoverage?brushEdges:{})})
}

function acquire(record,root,onRelease){
 if(!prototypes.has(record)){
  const shared=new Set()
  prototypes.set(record,{ready:buildPrototype(record,shared),shared,users:0})
 }
 const entry=prototypes.get(record)
 entry.users++
 shareResources(root,entry.shared,()=>{
  onRelease()
  if(--entry.users)return
  prototypes.delete(record)
  for(const x of entry.shared)x.dispose()
 })
 return entry.ready
}

// Match createAsset's pivot, scale, bounds and lifecycle. A thumbnail is
// a small 3D asset and can be lit, rotated and viewed from overhead.
export async function restoreLevel(record,recipe=record.recipe){
 const {level}=record
 const {id,params}=recipe
 const root=new T.Group()
 root.name=byId[id].name
 root.userData={recipe,level}
 let disposed=false
 function dispose(){
  if(disposed)return
  disposed=true;disposeObject(root)
 }
 try{
  const prototype=await acquire(record,root,()=>{disposed=true})
  const content=prototype.clone()
  root.add(content)
  const windPower=params.wind==null?wind:{value:params.wind}
  const progress={value:0},billboards=[],materials=new Map()
  for(const mesh of content.children){
   if(!mesh.isMesh)continue
   const m=mesh.material
   if(!materials.has(m))materials.set(m,liveMaterial(m,windPower,progress))
   mesh.material=materials.get(m)
   if(mesh.geometry.userData.caster)mesh.userData.draft=mesh.geometry.userData.caster
   if(mesh.userData.billboard)billboards.push(faceEye(mesh))
  }
  if(params.lightPower!=null)setLightPower(root,params.lightPower)
  const bounds=new T.Box3(...record.bounds.map(p=>new T.Vector3(...p)))
  if(record.cloud){
   const {cloudWeather}=await import('../../src/environment/cloud-weather.js')
   const update=cloudWeather(content.children[0],params,byId[id].form,root)
   return {root,content,recipe,bounds,update,level,dispose}
  }
  const tides=[...materials.values()].map(m=>m.uniforms).filter(u=>u?.tideTime)
  let previous=0
  function update(elapsed,camera){
   progress.value=elapsed*(params.speed??1)
   for(const u of tides){
    u.tideTime.value+=(elapsed-previous)*params.speed
    u.swell.value=params.swell
   }
   previous=elapsed
   if(camera)for(const face of billboards)face(camera)
  }
  return {root,content,recipe,bounds,update,level,dispose}
 }catch(error){dispose();throw error}
}
