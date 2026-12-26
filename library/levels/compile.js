import * as T from 'three'
import {deflateSync} from 'fflate'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {light} from '../../src/lighting/light.js'
import {byId} from '../catalog.js'
import {crownLevels} from './crowns.js'
import {cloudLevels} from './clouds.js'
import {reduceMesh} from './reduce.js'

// This is the authoring path. None of these dependencies or buffers are
// needed to display an already prepared level in a game.
function encode(array){
 const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength)
 let value=''
 for(let i=0;i<bytes.length;i+=16384)value+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return btoa(value)
}

function packAttribute(attr){
 const {itemSize}=attr
 // Packed colours and material indices can be normalized bytes. Read
 // the value the original shader sees, including for interleaved data.
 const array=attr.normalized||attr.isInterleavedBufferAttribute
  ?Float32Array.from({length:attr.count*itemSize},(_,i)=>attr.getComponent(Math.floor(i/itemSize),i%itemSize))
  :attr.array
 const low=Array(itemSize).fill(Infinity),hi=Array(itemSize).fill(-Infinity)
 for(let i=0;i<array.length;i++){
  const k=i%itemSize
  low[k]=Math.min(low[k],array[i]);hi[k]=Math.max(hi[k],array[i])
 }
 const step=hi.map((v,k)=>(v-low[k])/65535)
 const values=new Uint16Array(array.length)
 for(let i=0;i<values.length;i++){
  const k=i%itemSize
  values[i]=step[k]?Math.round((array[i]-low[k])/step[k]):0
 }
 return [low,step,encode(values),attr.isInstancedBufferAttribute?1:0]
}

// In a brush data atlas the fourth channel can hold an independent
// pigment or position. Canvas compositing would erase RGB where A is 0.
function packField(tex,limit){
 const {data,width,height}=tex.image
 // Trail atlases store metric distance and side in two independent channels.
 const channels=tex.format===T.RGFormat?2:4
 if(!(data instanceof Uint8Array)||![T.RGBAFormat,T.RGFormat].includes(tex.format)||tex.type!==T.UnsignedByteType)
  throw Error('缩略数据纹理需要 RG8 或 RGBA8')
 const step=Math.ceil(Math.max(width,height)/limit)
 const w=Math.ceil(width/step),h=Math.ceil(height/step)
 const field=step===1?data:new Uint8Array(w*h*channels)
 if(step>1)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const endX=Math.min(width,(x+1)*step),endY=Math.min(height,(y+1)*step)
  const count=(endX-x*step)*(endY-y*step)
  for(let c=0;c<channels;c++){
   let value=0
   for(let j=y*step;j<endY;j++)for(let i=x*step;i<endX;i++)value+=data[(j*width+i)*channels+c]
   field[(y*w+x)*channels+c]=Math.round(value/count)
  }
 }
 const {wrapS,wrapT,flipY,colorSpace,magFilter,minFilter,generateMipmaps,anisotropy}=tex
 return {field:channels===2?[w,h,tex.format]:[w,h],url:encode(deflateSync(field)),wrapS,wrapT,flipY,colorSpace,magFilter,minFilter,generateMipmaps,anisotropy}
}

function packTexture(tex,limit){
 if(tex.isDataTexture)return packField(tex,limit)
 const img=tex.image
 const c=document.createElement('canvas')
 const scale=Math.min(1,limit/Math.max(img.width,img.height))
 c.width=Math.ceil(img.width*scale);c.height=Math.ceil(img.height*scale)
 const context=c.getContext('2d')
 context.imageSmoothingQuality='high'
 context.drawImage(img,0,0,c.width,c.height)
 return {url:c.toDataURL('image/webp',.94),wrapS:tex.wrapS,wrapT:tex.wrapT,flipY:tex.flipY,colorSpace:tex.colorSpace}
}

// Capture material programs, never a screenshot. All light, depth and
// environment uniforms will be rebound to the receiving scene.
function packMaterial(m,level){
 const limit=level==='middle'?512:256
 const settings={side:m.side,depthWrite:m.depthWrite,transparent:m.transparent}
 if(m.isMeshBasicMaterial)return {...settings,color:m.color.toArray(),vertexColors:m.vertexColors,opacity:m.opacity,
  blending:m.blending,map:m.map&&packTexture(m.map,limit)}
 if(!m.isShaderMaterial)throw Error('不支持的缩略材质 '+m.type)
 const uniforms={}
 for(const [name,u] of Object.entries(m.uniforms)){
  if(name in light||['seconds','gustPoint','air','windPower','brushSamples'].includes(name))continue
  const v=u.value
  if(v?.isTexture)uniforms[name]=packTexture(v,limit)
  else if(v?.isColor)uniforms[name]={color:v.toArray()}
  else if(v?.isVector2||v?.isVector3||v?.isVector4)uniforms[name]={vector:v.toArray()}
  else if(v===null||typeof v==='number'||typeof v==='boolean')uniforms[name]=v
  else throw Error('缺少缩略材质参数处理 '+name)
 }
 return {...settings,vertexShader:m.vertexShader,fragmentShader:m.fragmentShader,defines:m.defines,uniforms,
  brush:!!m.alphaToCoverage}
}

// A builder may exclude surface decoration from its depth pass. Retain
// membership through vertex remapping when both meshes use one position
// array. In particular, individual tile lips should not shadow a roof.
function markCasters(g,draft){
 if(!draft?.index||draft.attributes.position!==g.attributes.position||!g.index||draft.index.count===g.index.count)return g
 const copy=new T.BufferGeometry()
 copy.attributes={...g.attributes}
 copy.setIndex(g.index)
 const mask=new Uint8Array(g.attributes.position.count)
 for(const vertex of draft.index.array)mask[vertex]=1
 copy.setAttribute('thumbnailCaster',new T.BufferAttribute(mask,1))
 return copy
}

function packCasters(g){
 const flags=g.attributes.thumbnailCaster
 if(!flags)return
 const indices=g.index.array,mask=new Uint8Array(Math.ceil(indices.length/24))
 for(let i=0,t=0;i<indices.length;i+=3,t++){
  const n=flags.getX(indices[i])+flags.getX(indices[i+1])+flags.getX(indices[i+2])
  if(n>=2)mask[t>>3]|=1<<(t&7)
 }
 g.deleteAttribute('thumbnailCaster')
 return encode(mask)
}

// Bake the rest pose only for miniature figures. Merge surfaces that share
// a material and coordinate frame. Keep local coordinates for timber and
// stone so procedural grain stays locked to the same boards and steps.
function collect(asset){
 const groups=new Map(),lamps=[]
 const pose=asset.content.userData.thumbnailPose
 asset.root.updateMatrixWorld(true)
 asset.root.traverse(o=>{
  if(o.userData.groveLight){
   lamps.push({matrix:o.matrixWorld.toArray(),color:o.color.toArray(),intensity:o.intensity,
    base:o.userData.baseIntensity,distance:o.distance,span:o.userData.span})
  }
  if(!o.isMesh||!o.geometry.attributes.position.count)return
  const g=markCasters(o.geometry,o.userData.solidOccluder&&o.userData.draft)
  const matrix=pose?new T.Matrix4().toArray():o.matrixWorld.toArray()
  const solid=!!o.userData.solidOccluder
  const key=g.isInstancedBufferGeometry||o.isInstancedMesh?o.uuid:[o.material.uuid,solid,o.visible,o.renderOrder,...matrix,
   !!g.index,...Object.keys(g.attributes).filter(k=>!pose?.ignoreUV||k!=='uv').sort()].join(':')
  if(!groups.has(key)){
   // Capture the positions and colours of instanced props, including the
   // painted core and rising sparks around a light source.
   const batch=o.isInstancedMesh?{count:o.count,matrices:encode(o.instanceMatrix.array.subarray(0,o.count*16)),
    colors:o.instanceColor&&encode(o.instanceColor.array.subarray(0,o.count*3)),billboard:o.userData.billboard}:undefined
   groups.set(key,{material:o.material,matrix,solid,visible:o.visible,order:o.renderOrder,batch,parts:[],ranges:[]})
  }
  groups.get(key).ranges.push(o.userData.lod)
  if(pose){
   const part=g.clone().applyMatrix4(o.matrixWorld)
   if(pose.ignoreUV)part.deleteAttribute('uv')
   groups.get(key).parts.push(part)
  }else groups.get(key).parts.push(g)
 })
 return {groups:[...groups.values()],lamps,pose}
}

// A tiny eye or mouth line can disappear under an error budget measured
// against the whole figure. Bound each component's error before batching.
async function reduceGroup(parts,ranges,level,span){
 const authored=ranges.some(range=>Array.isArray(range))
 // Some builders already order their indices by importance. Follow that
 // choice before decimation, without changing the source's draw range.
 if(authored)parts=parts.map((part,i)=>{
  const end=ranges[i]?.[level==='middle'?1:0]
  if(!part.index||!(end>0&&end<part.index.count)||end%3)return part
  const subset=new T.BufferGeometry()
  subset.attributes={...part.attributes}
  subset.setIndex(new T.BufferAttribute(part.index.array.subarray(0,end),1))
  return subset
 })
 if(parts.length===1)return reduceMesh(parts[0],level,span,authored)
 if(span){
  const reduced=await Promise.all(parts.map(part=>reduceMesh(part,level,span)))
  const merged=mergeGeometries(reduced)
  for(const part of reduced)part.dispose()
  return merged
 }
 const merged=mergeGeometries(parts)
 try{return await reduceMesh(merged,level,0,authored)}
 finally{merged.dispose()}
}

async function meshLevels(asset){
 const {groups,lamps,pose}=collect(asset)
 const span=pose?Math.max(...asset.bounds.getSize(new T.Vector3())):0
 const records={}
 for(const level of ['middle','far']){
  const materials=[],meshes=[],ids=new Map()
  for(const {material,matrix,solid,visible,order,parts,ranges,batch} of groups){
   const g=await reduceGroup(parts,ranges,level,span)
   if(!ids.has(material)){
    ids.set(material,materials.length)
    materials.push(packMaterial(material,level))
   }
   meshes.push({material:ids.get(material),matrix,solid,visible,order,batch,instances:g.instanceCount,casters:packCasters(g),
    attributes:Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,packAttribute(a)])),
    index:g.index&&[g.index.array.BYTES_PER_ELEMENT,encode(g.index.array)]})
   g.dispose()
  }
  records[level]={materials,meshes,lamps}
 }
 if(pose)for(const {parts} of groups)for(const part of parts)part.dispose()
 return records
}

export async function compileLevels(asset){
 const {recipe,bounds}=asset
 const {kind,category}=byId[recipe.id]
 const size=bounds.getSize(new T.Vector3()).toArray()
 let data,hasCrown=false
 if(category==='tree')asset.root.traverse(o=>{if(o.userData.treePart==='crown')hasCrown=true})
 if(hasCrown)data=crownLevels(asset)
 else if(kind==='cloudBank')data=cloudLevels(asset,encode,packAttribute)
 else if(kind==='hedgerow'){
  const offset=asset.content.position.toArray()
  data={middle:{offset},far:{offset}}
 }else data=await meshLevels(asset)
 for(const [level,record] of Object.entries(data)){
  Object.assign(record,{recipe,level,size,bounds:[bounds.min.toArray(),bounds.max.toArray()]})
 }
 return data
}
