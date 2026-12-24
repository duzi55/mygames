import * as T from 'three'
import {audioAsset} from './music.js'
import {byId,recipe} from './catalog.js'
import {treeRow} from './scenes.js'
import {capture,V,r,resetSeed,solids} from '../presets/风格化的树/common.js'
import {forestTrees} from '../presets/风格化的树/forest.js'
import {trees,paint} from '../presets/风格化的树/trees.js'
import {understory} from '../src/understory.js'
import {meadowGreen,sampleLand} from '../src/land.js'
import {cirrus} from '../src/cloud.js'
import {whiteWolf} from '../src/wolf.js'
import {water} from '../src/water.js'
import {camp,tent} from '../src/camp.js'
import {longleaf} from '../presets/风格化的树/longleaf.js'
import {shrinePiece} from '../src/shrine-kit.js'
import {loadProp} from './kaykit/load.js'

function vegetation(id,p){
 const plants=understory(meadowGreen)
 const flowers=['plant.aster','plant.lupine'].includes(id)
 const make=({flower}={})=>{
  for(let i=0;i<p.count;i++){
   const a=i*2.4,d=Math.sqrt(i)*.087
   const v=V(d*Math.cos(a),0,d*Math.sin(a))
   const h=r(.72,1.24),l=p.tone+r(-.085,.09)
   if(flowers){
    plants.turf(v,l,.12*h)
    flower(v,l,h*(id==='plant.aster'?.315:.48),id==='plant.lupine')
   }else if(id==='plant.tuft')plants.turf(v,l,.19*h)
   else if(id==='plant.sorrel')plants.sorrel(v,l,.159*h)
   else plants.rosette(v,l,.37*h,id==='plant.fern')
  }
  plants.finish()
 }
 if(flowers){sampleLand(paint(),make);solids()}
 else make()
}
const builders={
 longleaf:(a,p)=>longleaf({...p,height:p.canopy}),
 shrine:a=>shrinePiece(a.id),
 tree:(a,p)=>{forestTrees(()=>0,[treeRow({id:a.id,...p})])},
 signature:(a,p)=>{trees(true,a.part,p.seed)},
 plant:(a,p)=>vegetation(a.id,p),
 wolf:(a,p,root)=>{
  const wolf=whiteWolf(p,()=>0)
  root.add(wolf.root)
  return t=>wolf.pose(t*p.pace,0,0,0,0,{scan:.18,sniff:0})
 },
 tent:()=>{sampleLand(paint(),()=>tent());solids()},
 fire:(a,p)=>{
  let tick
  sampleLand(paint(),()=>{tick=camp(true,p.flame)})
  solids()
  return (t,camera)=>tick(t*p.pace,camera)
 },
 cloud:(a,p)=>{cirrus(paint(),p.seed)},
 water:(a,p)=>{
  const flow=water(false,paint(),[])
  return t=>flow(t*p.speed)
 },
 rock:(a,p,root)=>{
  sampleLand(paint(),({rock:stone})=>{
   const rock=(x,y,z,w,h,d,cap)=>stone(x,y,z,w,h,d,cap,false,true)
   if(a.id==='nature.boulder'){
    rock(0,.4,0,.85,.59,.63,true)
    rock(.66,.16,.3,.34,.23,.26,true)
    rock(-.64,.07,.35,.22,.125,.18,true)
   }else for(let i=0;i<8;i++){
    const w=r(.125,.271),x=Math.cos(i*2.4)*.16*Math.sqrt(i),z=Math.sin(i*2.4)*.145*Math.sqrt(i)
    rock(x,w*.35,z,w,w*.54,w*.78,i%3===0)
   }
  })
  solids()
  const mesh=root.children.at(-1)
  mesh.userData.solidOccluder=true
  mesh.material.fragmentShader=mesh.material.fragmentShader.replace(
   'gl_FragColor=vec4(illuminate(ink,world,0.,.68),1.);',`
   vec3 axis=normalize(cross(dFdx(world),dFdy(world)));
   float f=dot(axis,beam);
   vec3 tone=mix(vec3(.62,.74,.85),vec3(1.58,1.49,1.25),smoothstep(-.3,.78,f));
   gl_FragColor=vec4(illuminate(ink*tone,world+.025*axis,0.,f),1.);`)
 }
}
export function boundsOf(root){
 root.updateMatrixWorld(true)
 const box=new T.Box3(),pt=V()
 root.traverse(obj=>{
  if(!obj.geometry||obj.isInstancedMesh)return
  const g=obj.geometry.attributes
  const b=new T.Box3().setFromBufferAttribute(g.anchor||g.position)
  if(g.dims){
   const size=g.dims
   for(let i=0;i<g.anchor.count;i++){
    pt.fromBufferAttribute(g.anchor,i)
    pt.y+=size.getY(i)+.6*size.getW(i)
    pt.x+=g.facing.getX(i)*size.getZ(i);pt.z+=g.facing.getY(i)*size.getZ(i)
    b.expandByPoint(pt)
   }
  }
  if(g.shape)b.expandByScalar(.056)
  b.applyMatrix4(obj.matrixWorld)
  box.union(b)
 })
 return box
}
export function disposeObject(root){
 const resources=new Set()
 root.traverse(o=>{
  if(!o.geometry)return
  const m=o.material
  for(const x of [o.geometry,o.userData.draft,m,m.map,m.uniforms?.brush?.value,m.uniforms?.paintAtlas?.value,o.isInstancedMesh?o:null])
   if(x)resources.add(x)
 })
 resources.forEach(x=>x.dispose())
 root.removeFromParent()
}
// One invocation owns one Three group. Coordinates are centred on its base.
// Use the same function in other scenes or in the single-asset inspector.
export async function createAsset(id,options={}){
 const a=byId[id]
 if(a?.kind==='audio')return audioAsset(a)
 if(a?.kind!=='gltf')return createProceduralAsset(id,options)
 return assemble(id,options,await loadProp(a.file))
}
// Synchronous path for loading procedural scene plans within a single frame.
export function createProceduralAsset(id,options={}){
 if(byId[id]?.kind==='gltf')throw Error('外部模型请使用 createAsset')
 return assemble(id,options)
}
function assemble(id,options,prop){
 const ref=recipe(id,options),a=byId[id],p=ref.params
 const root=new T.Group(),content=new T.Group()
 root.name=a.name;root.userData.recipe=ref
 root.add(content)
 let update
 if(prop)content.add(prop)
 else update=capture(content,()=>{
  resetSeed(p.seed||1)
  return builders[a.kind](a,p,content)
 })
 // Each asset may carry its own wind setting, while all clocks stay in sync.
 if(p.wind!==undefined){
  const windPower={value:p.wind}
  root.traverse(obj=>{
   const uniforms=obj.material?.uniforms
   if(uniforms?.windPower)uniforms.windPower=windPower
  })
 }
 update?.(0,new T.Camera())
 const b=boundsOf(content),center=b.getCenter(V())
 content.position.set(-center.x,-b.min.y,-center.z)
 root.scale.set(p.width||1,p.tall||1,p.depth||p.width||1)
 const bounds=boundsOf(root)
 return {root,content,bounds,recipe:ref,update,dispose:()=>disposeObject(root)}
}
