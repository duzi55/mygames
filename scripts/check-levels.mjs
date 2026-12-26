// Compare the actual three-dimensional assets. No background, fake shadow,
// title or UI can contribute to the object masks or lighting measurements.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import assert from 'node:assert/strict'
import {options} from './options.mjs'
import {levelPlugin,prepareLevels} from './prepare-levels.mjs'
import {impostorPlugin,prepareImpostors} from './prepare-impostors.mjs'

const source=`
 import * as T from 'three'
 import {createAsset,createThumbnail} from './library/create.js'
 import {assets,byId,hasImpostor} from './library/catalog.js'
 import {light,setHour,setSunDirection,paletteRow} from './src/lighting/light.js'
 import {palette} from './src/materials/batches.js'
 import {compileLevels} from './library/levels/compile.js'
 import {bakeImpostor} from './library/levels/impostors/bake.js'
 import {restoreLevel} from './library/levels/restore.js'
 import {prepared} from './library/levels/prepared.js'
 import {treeShadows,paperShadow} from './src/lighting/shadows.js'
 import {localLights} from './src/lighting/local-lights.js'
 import {clock,wind} from './src/environment/wind.js'
 const canvas=document.createElement('canvas')
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,200)
 const high=new T.PerspectiveCamera(24,1,.01,500)
 const scene=new T.Scene(),lamps=localLights(),shadows=treeShadows(renderer)
 const side=160,gl=renderer.getContext()
 renderer.setSize(side,side,false)
 light.enabledForest.value=1
 light.canvasHeight.value=side
 wind.value=clock.value=0
 window.ids=assets.filter(a=>a.kind!=='audio').map(a=>a.id)
 // The web codec may change storage but never the painter's data.
 window.record=async([id,level])=>JSON.stringify(await prepared[id][level](),(_,value)=>{
  if(!(value instanceof ArrayBuffer))return value
  const bytes=new Uint8Array(value)
  let raw=''
  for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(raw)
 })
 const directions=[[-1,.72,.05],[1,.72,.05],[0,.72,1],[0,.72,-1],[0,1,0]]
 function shoot(dir,eye=camera){
  setSunDirection(dir?new T.Vector3(...dir):null)
  shadows.update()
  renderer.render(scene,eye)
  const pixels=new Uint8Array(side*side*4)
  gl.readPixels(0,0,side,side,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  if(gl.getError()||gl.isContextLost())throw Error('WebGL readback failed')
  return pixels
 }
 function compare(a,b){
  let area=0,both=0,sum=0,base=0,other=0
  for(let i=0;i<a.length;i+=4){
   if(a[i+3]<110&&b[i+3]<110)continue
   area++
   if(a[i+3]<110||b[i+3]<110)continue
   both++
   for(let j=i;j<i+3;j++){
    base+=a[j];other+=b[j]
    sum+=Math.abs(a[j]-b[j])
   }
  }
  if(both<15)throw Error('Empty or mismatched asset')
  return {overlap:both/area,difference:sum/(3*both),brightness:other/base}
 }
 const shape=root=>{
  const ids=[]
  root.traverse(o=>{if(o.geometry)ids.push(o.geometry.id)})
  return ids.join()
 }
 window.check=async id=>{
  const result=[]
  const a=byId[id],params='wind' in a.defaults?{wind:0}:{}
  let reference,fromAbove,bounds
  const levels=['near','middle','far']
  if(hasImpostor(a))levels.push('impostor')
  for(const level of levels){
   const model=await createThumbnail(id,level,params)
   if(model.level!==level||model.recipe.id!==id)throw Error('Incorrect level or asset')
   const {root}=model
   setHour(9)
   scene.add(root);lamps.attach(root)
   const pivot=model.bounds.getCenter(new T.Vector3())
   const size=model.bounds.getSize(new T.Vector3())
   if(!bounds)bounds=model.bounds.clone()
   if(bounds.min.distanceTo(model.bounds.min)+bounds.max.distanceTo(model.bounds.max)>.0001)throw Error('Moved pivot')
   const span=Math.max(...size)
   const overhead=['water','coast','grassland'].includes(a.kind)||size.y<span*.15
   camera.far=Math.max(200,span*5)
   high.far=Math.max(500,span*6)
   high.near=Math.max(.01,span*.0001)
   camera.top=camera.right=.68*span
   camera.bottom=camera.left=-camera.top
   camera.position.set(.26,overhead?1:.28,1).normalize().multiplyScalar(Math.max(50,span*2)).add(pivot)
   camera.lookAt(pivot);camera.updateProjectionMatrix()
   model.update?.(0,camera)
   const meshes=shape(root)
   const pixels=shoot()
   reference??=pixels
   const {calls,triangles}=renderer.info.render
   high.position.set(.25,1,.19).normalize().multiplyScalar(3.7*span).add(pivot)
   high.lookAt(pivot);high.updateProjectionMatrix()
   model.update?.(0,high)
   const elevated=shoot(null,high)
   fromAbove??=elevated
   // Compare default pigment above. Exercise the relighting control even
   // on white cloud presets authored with zero directional shading.
   if(a.kind==='cloudBank')model.update(0,camera,{shade:1})
   else model.update?.(0,camera)
   const images=directions.map(dir=>shoot(dir))
   const sun=Math.min(...images.slice(1).map(im=>compare(images[0],im).difference))
   if(a.kind==='cloudBank')model.update(0,camera)
   setHour(22)
   const night=compare(pixels,shoot()).brightness
   setHour(9)
   const sample={level,calls,triangles,...compare(reference,pixels),high:compare(fromAbove,elevated).overlap,sun,night}
   if(a.kind==='cloudBank'){
    model.update(0,camera,{coverage:0})
    if(shoot().some((v,i)=>i%4===3&&v>0))throw Error('Dissipated cloud visible '+id)
    const event=model.update(9,camera,{cycle:true,wind:.3})
    if(!Number.isFinite(event?.age))throw Error('Lost weather cycle '+id)
    model.update(0,camera,{wind:.3})
    if(compare(pixels,shoot()).difference>.01)throw Error('Cloud did not return to its initial pose '+id)
   }
   if(a.kind==='coast'){
    const p=model.recipe.params
    model.update(1.72,camera)
    const moved=shoot()
    p.speed=0
    model.update(2.72,camera)
    const paused=shoot()
    p.swell=.25
    model.update(3.72,camera)
    if(compare(pixels,moved).difference<.1||compare(moved,paused).difference>.1||compare(paused,shoot()).difference<.1)
     throw Error('Lost tide controls '+level)
   }
   // In open country a surface must be sunlit until real occluding
   // geometry is introduced. The screen camera never sees the blocker.
   if((hasImpostor(a)||a.category==='house')&&(level==='far'||level==='impostor')){
    // The side lit by the left sun can be entirely behind a facade.
    // Keep the side test and also shade the visible face of solid models.
    function block(x,z){
     shadows.attach(root,span*3.6)
     const dir=[x,.72,z],back=[-x,.72,-z],open=shoot(dir)
     const wall=new T.Mesh(new T.BoxGeometry(span*.08,span*3,span*2))
     wall.position.set(x*span*.82,span,z*span*.82)
     wall.rotation.y=z*Math.PI*.5
     wall.userData.solidOccluder=true
     wall.layers.set(2)
     scene.add(wall);shadows.attach(scene,span*3.6)
     const ratio=compare(open,shoot(dir)).brightness
     const reverse=shoot(back)
     wall.removeFromParent();wall.geometry.dispose();wall.material.dispose()
     shadows.attach(root,span*3.6)
     sample.unblocked=Math.max(sample.unblocked||0,compare(reverse,shoot(back)).difference)
     return ratio
    }
    sample.sideBlocked=block(-1,0)
    sample.blocked=a.category==='house'?block(0,1):sample.sideBlocked
    if(level==='impostor'){
     // Hide the visible panels and measure only the shadow they cast.
     // The depth pass must pick its own view when the sun crosses the sky.
     const paper=paperShadow(span*2)
     scene.add(paper);root.visible=false
     const top=new T.OrthographicCamera(-span*1.8,span*1.8,span*1.8,-span*1.8,.001,span*4)
     top.position.set(0,span*2,.001)
     top.lookAt(0,0,0)
     function center(x){
      const pixels=shoot([x,.85,0],top)
      let sum=0,total=0
      for(let i=3;i<pixels.length;i+=4){
       total+=pixels[i]
       sum+=pixels[i]*((i>>2)%side)
      }
      if(total<200)throw Error('Missing projected shadow '+id)
      return sum/total
     }
     sample.shadowTravel=center(-1)-center(1)
     root.visible=true
     paper.removeFromParent();paper.material.dispose();paper.geometry.dispose()
    }
    shadows.attach(null)
   }
   if(shape(root)!==meshes)throw Error('Light rebuilt '+id)
   lamps.attach(null);model.dispose()
   if(root.parent)throw Error('Leaked root '+id)
   result.push(sample)
  }
  return result
 }
 window.custom=async()=>{
  const id='tree.test-sapling'
  byId[id]={...byId['tree.silver-birch'],id,name:'缩略验证树'}
  const opts={width:.7,tall:1.2,seed:4414,wind:0}
  const source=await createAsset(id,opts)
  // A newly registered tree has no prepared record. Changing the wind
  // or the sun must not create a second atlas or alter its raw pigment.
  setHour(9)
  const [left,right]=await Promise.all([0,1].map(wind=>createThumbnail(id,'impostor',{...opts,wind})))
  const l=left.content,r=right.content
  const maps=l.material.uniforms
  if(!left.bounds.equals(source.bounds)||left.recipe.params.seed!==opts.seed||
     l.geometry!==r.geometry||maps.pigment.value!==r.material.uniforms.pigment.value||
     maps.windPower.value!==0||r.material.uniforms.windPower.value!==1)throw Error('Custom impostor lost placement or sharing')
  setHour(17.5);setSunDirection(new T.Vector3(1,.35,-.15))
  const pixels=bakeImpostor(source).pixels
  let n=0,disposed=0
  for(const key of ['pigment','relief','ramps']){
   const map=maps[key].value
   for(const value of map.image.data)if(value!==pixels[n++])throw Error('Lighting leaked into the atlas')
   map.addEventListener('dispose',()=>disposed++)
  }
  if(n!==pixels.length)throw Error('Incomplete atlas')
  left.dispose();left.dispose()
  if(disposed)throw Error('A live instance lost its atlas')
  right.dispose()
  if(disposed!==3)throw Error('Atlas leaked')
  setSunDirection(null);setHour(9)
  const [one,two,other]=await Promise.all(['middle','middle','far'].map(l=>createThumbnail(id,l,opts)))
  const a=one.content.children[0],b=two.content.children[0]
  const independent=one.root!==two.root&&a.material!==b.material&&a.material.uniforms.windPower!==b.material.uniforms.windPower
  const shared=shape(one.root)===shape(two.root)
  const matching=[one,two,other].every(a=>a.bounds.equals(source.bounds)&&a.recipe.params.seed===opts.seed)
  let released=0
  a.geometry.addEventListener('dispose',()=>released++)
  one.dispose();one.dispose()
  const retained=released===0
  // Simulate a new builder using a custom colour ramp and its own atlas.
  const row=paletteRow(palette('392c60 9d56c2 c791da'))
  source.root.traverse(o=>{
   if(o.userData.treePart!=='crown')return
   delete o.material.uniforms.brush.value.userData.brushType
   const {ink}=o.geometry.attributes
   for(let i=0;i<ink.count;i++)ink.setX(i,row)
  })
  const {far}=await compileLevels(source)
  if(!far.mask||!far.colours[0].startsWith('392c60'))throw Error('Lost custom brush or pigment')
  const custom=await restoreLevel(far)
  const crown=custom.content.children.find(o=>o.userData.treePart==='crown')
  if(!crown.material.defines.LEAF_CLUSTER)throw Error('Missing custom brush')
  custom.dispose()
  for(const m of [source,two,other])m.dispose()
  delete byId[id]
  const bad=await Promise.allSettled([createThumbnail('unknown','middle'),createThumbnail('tree.pine','bad'),createThumbnail('plant.sorrel','impostor'),
    createThumbnail('music.steps','far'),createThumbnail('tree.pine','middle',{missing:1})])
  return {independent,shared,matching,retained,released,rejected:bad.every(r=>r.status==='rejected')}
 }
 window.cycles=async()=>{
  // Reuse one renderer while alternating procedural, instanced, textured
  // and point-lit assets. No per-instance geometry or texture may remain.
  let first
  const ids=['tree.pine','plant.sorrel','camp.fire','shrine.lantern','sky.fair','nature.coast']
  renderer.setSize(80,80,false)
  for(let i=0;i<ids.length+20;i++){
   const model=await createThumbnail(ids[i%ids.length],(i+Math.floor(i/ids.length))%2?'middle':'far')
   const size=Math.max(...model.bounds.getSize(new T.Vector3()))
   const pivot=model.bounds.getCenter(new T.Vector3())
   camera.top=camera.right=.8*size
   camera.left=camera.bottom=-camera.top
   camera.far=Math.max(200,size*5)
   camera.position.set(2,4,18).normalize().multiplyScalar(Math.max(18,size*2)).add(pivot)
   camera.lookAt(pivot);camera.updateProjectionMatrix()
   scene.add(model.root);lamps.attach(model.root);shadows.attach(scene,size*2)
   model.update?.(0,camera);shadows.update()
   renderer.render(scene,camera)
   lamps.attach(null);shadows.attach(null)
   model.dispose();renderer.renderLists.dispose()
   if(i===ids.length-1)first={...renderer.info.memory}
   if(i>=ids.length){
    const m=renderer.info.memory
    if(m.geometries||m.textures!==first.textures||scene.children.length)throw Error('Resources after '+i+' cycles '+JSON.stringify(m))
   }
  }
  return first
 }`

const bank=await prepareImpostors()
const requested=process.argv.slice(2)
if(requested[0]==='--impostors'){
 requested.shift()
 if(!requested.length)requested.push(...bank.ids)
 assert(requested.every(id=>bank.ids.includes(id)),'Expected a tree or hedgerow')
}
const only=requested.length?requested:undefined
const bundle=await build({...options,plugins:[await levelPlugin({only}),await impostorPlugin({only})],stdin:{resolveDir:process.cwd(),contents:source}})
const executablePath=process.env.CHROME_BIN||['/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync)
const browser=await chromium.launch({executablePath,args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']})
try{
 const page=await browser.newPage({offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
 await page.setContent('<!doctype html>')
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const ids=await page.evaluate(()=>window.ids)
 const {file}=await prepareLevels()
 const reports={}
 for(const id of requested.length?requested:ids){
  assert.ok(ids.includes(id),id)
  const data=reports[id]=await page.evaluate(id=>window.check(id),id)
  for(const level of ['middle','far']){
   const packed=await page.evaluate(args=>window.record(args),[id,level])
   const source=JSON.parse(readFileSync(file(id,level),'utf8'))
   assert.ok(isDeepStrictEqual(source,JSON.parse(packed)),id+' / '+level+' changed in transit')
  }
  console.log(id,data.map(d=>d.triangles).join('/'),'mask',data.slice(1).map(d=>d.overlap.toFixed(2)).join('/'),
   'sun',data.map(d=>d.sun.toFixed(2)).join('/'),'night',data[2].night.toFixed(2),
   'occluded',data[2].blocked?.toFixed(2)??'-','shadow travel',data[3]?.shadowTravel?.toFixed(1)??'-')
  if(errors.length)throw Error(errors[0])
 }
 if(process.env.LEVEL_REPORT)writeFileSync(process.env.LEVEL_REPORT,JSON.stringify(reports,null,2))
 for(const [id,[near,middle,far,card]] of Object.entries(reports)){
  assert.ok(near.triangles>=middle.triangles&&middle.triangles>=far.triangles,id+' increased geometry')
  if(bank.metadata[id]){
   assert.equal(card.triangles,2*bank.metadata[id].variants)
   assert.equal(card.calls,1)
   assert.ok(card.shadowTravel>.5,id+' static shadow')
  }
  for(const result of [middle,far,card].filter(Boolean)){
   const label=id+' / '+result.level
   assert.ok(result.overlap>.74,label+' incomplete silhouette')
   assert.ok(result.high>.72,label+' incomplete overhead silhouette')
   assert.ok(result.brightness>.84&&result.brightness<1.16,label+' shifted pigment')
   // Emissive objects stay bright after sunset. Compare their response
   // with the original instead of forcing an arbitrary night exposure.
   assert.ok(result.sun>.05&&Math.abs(result.night-near.night)<.14,label+' inconsistent sun or night response')
   if(result.blocked!=null)assert.ok(result.blocked<.96&&result.sideBlocked<1&&result.unblocked<.1,label+' failed occlusion test')
   if(id==='animal.wolf')assert.ok(result.calls===1&&result.overlap>.93,label+' lost pose or batching')
  }
 }
 assert.deepEqual(await page.evaluate(()=>window.custom()),{independent:true,matching:true,shared:true,retained:true,released:1,rejected:true})
 if(!requested.length)console.log('After 20 level changes',await page.evaluate(()=>window.cycles()))
 assert.deepEqual(errors,[])
 console.log('Prepared and new assets passed')
}finally{await browser.close()}
