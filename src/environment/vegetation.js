import * as T from 'three'
import {blendPlant} from '../materials/plant-transition.js'
import {capture} from '../materials/batches.js'
import {light} from '../lighting/light.js'
import {wind} from './wind.js'
import {disposeObject,shareResources} from '../core/resources.js'
import {assemble} from '../core/assemble.js'
import {byId,recipe} from '../../library/catalog.js'
import {hedgePlan,paintHedge} from '../../library/models/hedgerow.js'
import {treePlan,paintTreeProxy,crownBrushes} from '../../library/models/tree-distance.js'
import {prepared} from '../../library/levels/prepared.js'
import {atlases} from '../../library/levels/impostors/prepared.js'

// Start and end of each transition in projected pixels, plus an absolute
// distance limit in metres. Zooming cannot bring in a whole distant forest.
const treeBands=[[105,168,62],[262,388,19]]
const shrubBands=[[25,44,39],[93,158,11]]
const {smoothstep,clamp}=T.MathUtils

function planPatch(row,ground,distant){
 const low=byId[row.id].kind==='hedgerow'
 let plan
 if(low){
  const params=recipe(row.id,row.params).params
  plan=capture(new T.Group(),()=>hedgePlan({...row,params},ground))
  const box=new T.Box3(),point=new T.Vector3()
  for(const {root,h,w} of plan.plants){
   box.expandByPoint(point.copy(root).addScalar(-w*1.75))
   box.expandByPoint(point.copy(root).addScalar(w*1.75).setY(root.y+h*1.35))
  }
  plan.sphere=box.getBoundingSphere(new T.Sphere())
 }else plan=treePlan(row,ground,distant[row.id])
 return {id:row.id,low,plan,layers:[null,null,null],weights:[0,0],targets:[0,0],bands:low?shrubBands:treeBands}
}

// The same catalogue geometry can be used at several plantings. Each has
// its own transform and transition, without cloning materials or textures.
function instance(group,asset){
 asset.root.updateMatrixWorld(true)
 group.userData.recipe=asset.recipe
 asset.root.traverse(source=>{
  if(!source.isMesh)return
  const mesh=new T.Mesh(source.geometry,source.material)
  mesh.matrix.copy(source.matrixWorld)
  mesh.matrixAutoUpdate=false
  mesh.frustumCulled=source.frustumCulled
  mesh.userData.treePart=source.userData.treePart
  mesh.userData.draft=source.userData.draft
  group.add(mesh)
 })
}

function blendLayer(){
 const {material}=this
 material.uniforms.plantOpacity.value=this.userData.plantOpacity
 material.uniformsNeedUpdate=true
}

function scaleSprays(){
 const {material}=this
 material.uniforms.sprayScale.value=this.userData.spraySize
 material.uniformsNeedUpdate=true
}

function show(layer,visible,amount,showWood){
 if(!layer)return
 if(layer.blend){
  layer.group.visible=visible&&amount>.001
  for(const mesh of layer.group.children)mesh.userData.plantOpacity=amount
  return
 }
 layer.crown.visible=amount>.001
 layer.crown.userData.spraySize=amount
 if(layer.wood)layer.wood.visible=showWood
 layer.group.visible=visible&&(layer.crown.visible||!!layer.wood?.visible)
}

// Module requests are initiated only inside the approach radius. A slow
// download leaves the previous tier intact, and never spawns models for
// a camera position the player has already left.
function onApproach(load,request){
 let value,loading,retry=0
 function wait(){
  if(value)return Promise.resolve(value)
  return loading??=load().then(result=>value=result).finally(()=>{loading=null})
 }
 function read(){
  if(!value&&!loading&&performance.now()>retry){
   wait().then(()=>request?.(),err=>{
    console.warn('植被细节载入失败，保留当前层级',err)
    retry=performance.now()+3000
   })
  }
  return value
 }
 return {read,wait}
}

export function fieldVegetation(rows,ground,request,distant,{impostors=false}={}){
 const root=new T.Group(),shared=new Set(),brush=crownBrushes(shared)
 // A close-up hedge atlas can outlive its last patch when the camera
 // backs away. Its lifetime belongs to this stand, even if now hidden.
 shareResources(root,shared,()=>{for(const item of shared)item.dispose()})
 const patches=rows.map(row=>planPatch(row,ground,distant)),pool=new Map(),middle=new Map()
 if(impostors){
  // Start handing off below the atlas resolution. Even small shrubs
  // have a sizeable overlap at eye level on a narrow mobile display.
  const tree=[[71,149,71],[218,359,22]],hedge=[[22,48,44],[83,153,14]]
  for(const p of patches)p.bands=p.low?hedge:tree
 }
 const details=onApproach(()=>import('../../library/builders/tree.js').then(m=>m.builders),request)
 const cards=new Map()
 for(const {id,low,plan} of patches){
  if(!cards.has(id))cards.set(id,onApproach(async()=>{
   const {readImpostor,instantiate}=await import('../../library/levels/impostors/request.js')
   const record=await readImpostor(id)
   return plants=>instantiate(record,record.recipe,plants)
  },request))
  if(low||middle.has(id))continue
  middle.set(id,onApproach(async()=>{
   if(prepared[id])return prepared[id].middle()
   // Unbundled development builds use the same seed and compiler.
   const [{crownLevels},{builders}]=await Promise.all([
    import('../../library/levels/crowns.js'),import('../../library/builders/tree.js')
   ])
   const tree=assemble(id,plan.data.recipe.params,builders)
   try{return {...plan.data,...crownLevels(tree).middle}}
   finally{tree.dispose()}
  },request))
 }
 function place(group,plan){
  group.position.copy(plan.position)
  group.rotation.y=plan.yaw
  group.scale.setScalar(plan.scale)
 }
 function build(p,level,source){
  const {plan,id,low}=p
  if(level===3){
   const asset=source(plan.plants)
   if(!low)place(asset.root,plan)
   delete asset.content.userData.treePart
   asset.content.material.uniforms.air={value:.00165}
   asset.content.material.uniforms.windPower=wind
   if(impostors)blendPlant(asset.content.material,true)
   root.add(asset.root)
   p.card=asset
   return
  }
  const group=new T.Group()
  const atlas=level===2&&!low?null:brush(plan,level)
  group.name=id+' / '+level
  if(low)capture(group,()=>paintHedge(plan,level,atlas))
  else{
   place(group,plan)
   const key=id+'/'+level
   if(!pool.has(key)){
    // One immutable geometry per species and tier, including the many
    // repeated copies along the distant ridge.
    let asset
    if(level===2)asset=assemble(id,plan.data.recipe.params,source)
    else{
     const data=source||plan.data,template=new T.Group()
     capture(template,()=>paintTreeProxy({data},atlas,level===1))
     asset={root:template,recipe:data.recipe,dispose:()=>disposeObject(template,shared)}
    }
    pool.set(key,{asset,uses:0})
   }
   const model=pool.get(key)
   model.uses++
   instance(group,model.asset)
  }
  const layer={group,blend:impostors}
  for(const mesh of group.children){
   const {material,userData}=mesh
   layer[userData.treePart]=mesh
   // Only the permanent object registers with the shared solar pass.
   // It borrows its replacement's geometry and full world transform.
   if(level)delete userData.treePart
   if(material.uniforms.windPower)material.uniforms.windPower=wind
   material.uniforms.air={value:.00165}
   if(mesh===layer.crown){
    material.defines.GRADED_SPRAYS=1
    material.uniforms.sprayScale={value:1}
    mesh.onBeforeRender=scaleSprays
   }else material.defines.RIDGED_BARK=1
   if(impostors){
    blendPlant(material)
    mesh.onBeforeRender=blendLayer
   }
   userData.fixed=false
  }
  root.add(group)
  p.layers[level]=layer
 }
 function release(p,level){
  const {group}=p.layers[level]
  if(!p.low){
   const key=p.id+'/'+level,record=pool.get(key)
   group.removeFromParent()
   if(!--record.uses){
    record.asset.dispose()
    pool.delete(key)
   }
  }else disposeObject(group,shared)
  p.layers[level]=null
  p.weights[level-1]=0
 }
 for(const p of patches)build(p,0)
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),eye=new T.Vector3()
 const queue=[]
 function select(camera,mode){
  const fixed=mode==='near'?2:mode==='middle'?1:mode==='far'?0:null
  camera.updateWorldMatrix(true,false)
  eye.setFromMatrixPosition(camera.matrixWorld)
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const focal=.5*clamp(light.canvasHeight.value,740,1040)*camera.projectionMatrix.elements[5]
  queue.length=0
  for(const p of patches){
   const {layers,plan,targets,bands}=p
   p.visible=frustum.intersectsSphere(plan.sphere)
   let nearest=Infinity,pixels=0
   function measure(root,h){
    const d=Math.max(.1,Math.hypot(root.x-eye.x,root.y+h*.47-eye.y,root.z-eye.z))
    nearest=Math.min(nearest,d)
    pixels=Math.max(pixels,h*focal/(camera.isPerspectiveCamera?d:1))
   }
   if(p.low)for(const {root,h} of plan.plants)measure(root,h)
   else measure(plan.origin,plan.h)
   // Prepare nearby plants on both sides of the player, including
   // just behind them. No visible gap on reversing or turning round.
   const anticipate=impostors&&(p.visible||nearest<16)
   for(let i=0;i<2;i++){
    const [start,end,limit]=bands[i]
    const size=camera.isPerspectiveCamera?Math.min(pixels,start*limit/nearest):pixels
    targets[i]=fixed===null?smoothstep(size,start,end):Number(fixed===i+1)
    const needed=mode?targets[i]>0:size>start*(impostors?.68:.84)
    if((p.visible||anticipate)&&needed&&!layers[i+1]){
     const reader=i?details:middle.get(p.id)
     const source=p.low||(mode?reader.wait():reader.read())
     if(source)queue.push({p,level:i+1,priority:size/start,source})
    }
    // A split view revisits both sides every time the sun changes. Keep
    // its requested models resident. Walks still evict distant geometry.
    if(!mode&&layers[i+1]&&size<start*(impostors?.52:.68)&&
      (!impostors||p.weights[i]===0))release(p,i+1)
   }
   // Comparisons change only the fully distant patches. For walks,
   // retain a panel until the first three-dimensional tier can take over.
   const far=!targets[0]&&!targets[1]
   // A player built without the catalogue can still use the small
   // geometry. Never bake a forest synchronously during a walk.
   p.useCard=mode&&mode!=='entry'?mode==='impostor'&&far:impostors&&!!atlases[p.id]
   // Keep the small panel material resident for the return trip.
   // All patches of a species share one atlas.
   if(p.visible&&p.useCard&&!p.card){
    const reader=cards.get(p.id)
    const source=mode?reader.wait():reader.read()
    if(source)queue.push({p,level:3,priority:1/nearest,source})
   }
   if(!mode&&!impostors&&p.card&&targets[0]===1&&p.weights[0]===1){
    p.card.dispose()
    p.card=null
    p.mix=0
   }
  }
  // Discard stale priorities every frame. A large jump along the path
  // spreads work across frames and the coarse representation covers gaps.
  queue.sort((a,b)=>b.priority-a.priority)
 }
 const lastEye=new T.Vector3()
 function update(camera){
  lastEye.copy(eye)
  select(camera)
  // A long rail seek or Home skips the approach entirely. Start the
  // new shot with its best resident level, so a distant panel cannot
  // fill the foreground while a ready 3D hedge is still fading in.
  // Ordinary travel, turns in place and late arrivals always blend.
  const cut=impostors&&lastEye.distanceToSquared(eye)>10*10
  const start=performance.now()
  let built=0,pending=false
  for(const {p,level,source} of queue){
   if(built>=(level===3?18:4)||built&&performance.now()-start>=3){pending=true;break}
   build(p,level,source)
   built++
  }
  return display(cut)||pending
 }
 // Resolve the opening view under the existing loading cover. An oak
 // beside the lens starts at full detail, without briefly filling the
 // screen with its distant shape. Slow downloads keep streaming into
 // the normal handoff after the deadline. Retired scenes own no work.
 async function prepare(camera,current=()=>true){
  select(camera,'entry')
  const jobs=queue.slice(),ready=[]
  let collecting=true
  const loading=Promise.all(jobs.map(async (job,i)=>{
   try{
    const source=await job.source
    if(collecting)ready[i]=source
    else if(root.parent)request?.()
   }catch{/* update retries through the same reader, keeping the base tree */}
  }))
  let timer
  const timeout=new Promise(resolve=>{timer=setTimeout(resolve,2200)})
  await Promise.race([loading,timeout])
  clearTimeout(timer)
  collecting=false
  if(!current())return
  // Preserve the seed order even if the network delivers species out of order.
  for(const [i,source] of ready.entries()){
   const {p,level}=jobs[i]
   if(!source||(level===3?p.card:p.layers[level]))continue
   build(p,level,source)
  }
  display(true)
 }
 // A fixed comparison must never capture a fallback or a half-finished
 // transition. Await exactly the requested modules, even on a cold cache.
 async function still(camera,mode){
  if(!['auto','near','middle','far','impostor'].includes(mode))throw Error('未知植被档位 '+mode)
  select(camera,mode)
  const sources=await Promise.all(queue.map(job=>job.source))
  queue.forEach(({p,level},i)=>build(p,level,sources[i]))
  display(true)
  return patches.map(({id,layers,card})=>({
   id,shown:card?.root.visible?[3]:layers.flatMap((layer,i)=>layer?.group.visible?[i]:[]),
   panels:card?.root.visible?card.content.geometry.instanceCount:0
  }))
 }
 function display(instant){
  let pending=false
  for(const p of patches){
   const {visible,layers,targets,weights,card}=p
   const step=impostors?.047:.16
   for(let i=0;i<2;i++){
    const target=layers[i+1]?targets[i]:0
    weights[i]=instant?target:weights[i]+clamp(target-weights[i],-step,step)
    if(visible&&Math.abs(weights[i]-target)>.0001)pending=true
   }
   const fine=weights[1],mid=layers[1]?weights[0]:fine
   // Keep the old silhouette covered until the incoming sprays overlap.
   // Avoid both a hard swap and a screen-space grid of dithered holes.
   const incoming=t=>smoothstep(t,0,.63)
   const outgoing=t=>1-smoothstep(t,.39,1)
   const distant=outgoing(Math.max(mid,fine))
   // After a cut into a yet-unloaded grove, use the resident 3D
   // proxy until its branches arrive. The atlas is only useful again
   // on the way out. Prime it while fully hidden by the middle tier.
   if(impostors&&instant)p.holdMesh=targets[0]>.98&&distant>0
   if(p.holdMesh&&(!distant||targets[0]<.84))p.holdMesh=false
   let mix=0
   if(card){
    // Once streamed, the panel occupies the far tier throughout the
    // approach. Do not bring the fallback back between it and the model.
    const target=p.useCard&&!p.holdMesh?1:0
    const previous=p.mix||0
    mix=p.mix=instant||(impostors&&!distant)?target:previous+clamp(target-previous,-step,step)
    if(visible&&Math.abs(mix-target)>.0001)pending=true
    const fade=incoming(mix)*distant
    card.root.visible=visible&&fade>.001
    const uniforms=card.content.material.uniforms
    if(impostors)uniforms.plantOpacity.value=fade
    else uniforms.fade.value=fade
   }
   const caster=fine>=.55?layers[2]:mid>=.55?layers[1]:null
   // A walking field keeps the original low-poly depth proxy alive.
   // Moving the eye through a blend should not also switch the shadow.
   if(!impostors)for(const part of ['wood','crown']){
    const base=layers[0][part]
    if(base)base.userData.shadowSource=!caster&&mix>=.55?(part==='wood'?false:card.content):caster?.[part]||null
   }
   show(layers[0],visible,distant*outgoing(mix),mix<.55&&fine<.55&&(!layers[1]?.wood||mid<.55))
   show(layers[1],visible,incoming(mid)*outgoing(fine),mid>=.55&&fine<.55)
   show(layers[2],visible,incoming(fine),fine>=.55)
  }
  return pending
 }
 return {root,update,still,prepare}
}
