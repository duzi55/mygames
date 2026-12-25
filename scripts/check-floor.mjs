// Render from the same positions on either side of the path on a fixed clock.
// Only this test build exposes the free camera. No production hooks.
import {build} from 'esbuild'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const out=process.env.FLOOR_SHOTS
if(out)mkdirSync(out,{recursive:true})
const camp=!!process.env.CAMP
const bundle=await build({...options,stdin:{resolveDir:process.cwd()+'/src/core',contents:
 readFileSync('src/core/main.js','utf8')+`
 import {setSunDirection} from '../lighting/light.js'
 import {Vector3} from 'three'
 import {mid,span} from '../environment/land.js'
 import {giantPlan} from '../../library/scenes.js'
 import {trail} from '../scenes/giants/index.js'
 const redwoods=giantPlan().filter(t=>t.id==='tree.redwood')
 function checkRoots(g){
  const a=g.attributes.anchor
  for(let i=0;i<g.instanceCount;i++){
   const x=a.getX(i),z=a.getZ(i)
   if(mode==='camp'){
    const u=(x-2.55)*.78999+(z-.55)*.61312,v=(z-.55)*.78999-(x-2.55)*.61312
    if(Math.abs(x-mid(z))<span(z)+.4||Math.hypot(x-.81,z-2.11)<1.08||
       Math.abs(u)<1.4&&Math.abs(v)<1.32||Math.abs(u)<.86&&v>1&&v<1.94)
     throw Error('Grass in water, fire ring, tent or rug')
   }else if(Math.abs(x-trail(z))<.365||redwoods.some(t=>Math.hypot(x-t.x,z-t.z)<3*t.params.girth))
    throw Error('Grass in tread or root flare')
  }
 }
 window.floorLight=([direction,show,cast])=>{
  const proxy=scene.children.find(o=>o.name==='草丛投影')
  if(proxy.userData.solidOccluder!==cast){
   proxy.userData.solidOccluder=cast
   shadows.attach(scene,mode==='camp'?16:46)
  }
  for(const o of scene.children)if(o.userData.grass){
   if(show)o.layers.enableAll()
   else o.layers.disableAll()
  }
  setSunDirection(direction?new Vector3(...direction):null)
 }
 let windClock=0,measuring=false
 const readback=new Uint8Array(4)
 const draw=renderer.render.bind(renderer)
 renderer.render=(world,eye)=>{
  if(world===scene)clock.value=windClock
  draw(world,eye)
  if(world===scene){
   const {calls,triangles}=renderer.info.render
   let grass=0,batches=0
   for(const m of scene.children){
    if(!m.userData.grass||!m.visible)continue
    const g=m.geometry
    if(!measuring)checkRoots(g)
    grass+=g.instanceCount*g.index.count/3
    batches++
    if(g.instanceCount>g.attributes.anchor.count)throw Error('instance overflow')
   }
   window.counts={calls,triangles,grass,batches}
  }
 }
 window.inspectFloor=([x,z,h,yaw,pitch,time=0,power=0,bench=false,moving=false,lossless=false])=>{
  if(!flight.active){
   $('pause').click();wind.value=0;render(100)
   $('freeCamera').click()
  }
  const cam=flight.update(0).eye
  cam.position.set(x,(terrain?.(x,z)??0)+h,z)
  cam.rotation.set(pitch,yaw,0,'YXZ')
  // Isolate grass animation from the campfire, stream and fireflies.
  elapsed=0;windClock=time;measuring=bench
  $('wind').value=power;$('wind').oninput()
  if(moving)flight.wheel(0) // Flag actual camera input with zero displacement.
  const start=performance.now()
  render(last+20)
  if(bench){
   const submitted=performance.now(),gl=renderer.getContext()
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,readback)
   return {submit:submitted-start,frame:performance.now()-start,...window.counts}
  }
  if(lossless)return canvas.toDataURL()
  return {jpg:canvas.toDataURL('image/jpeg',.96),counts:window.counts}
 }
 window.checkCanopy=pose=>{
  const crowns=scene.children.filter(m=>m.userData.treePart==='crown')
  if(!crowns.length||crowns.some(m=>!m.material.defines.ROOTED_SPRAYS||m.userData.draft))
   throw Error('A crown can still turn with the camera or drop marks while moving')
  const capture=moving=>{
   return window.inspectFloor([...pose,0,0,false,moving,true])
  }
  slowFrames=4
  const before=capture(false),moving=capture(true),after=capture(false)
  return {identical:before===moving&&moving===after,instances:crowns.map(m=>m.geometry.instanceCount)}
 }
 `}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try{
 const viewport=process.env.WIDE?{width:1000,height:550}:{width:600,height:760}
 const page=await browser.newPage({viewport,offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-800))})
 const id=camp?'camp':'giants'
 await page.setContent(renderSceneHTML({preset:id}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const views=camp?{
  bank:[-3.4,3.62,.81,-.93,-.34],slope:[-3.75,3.4,1.68,-.48,-.69],
  ridge:[-4.25,2.12,.71,-1.46,-.16],tent:[-1.5,4.35,2.07,-.69,-.4]
 }:{
  bough:[0,3,.52,-.21,.25],east:[3.6,6,.48,-1.5,-.25],west:[-6.8,-7,.47,1.65,-.28],
  ridge:[9,1,.4,-1.4,-.22],low:[5.8,-11,.24,-2.1,-.34],
  reverse:[9,-1,.47,-2.94,-.39],slope:[8.7,1.8,.68,-1.38,-.38],
  opposite:[-10,-6.8,.57,-1.49,-.28],side:[-8.4,-5,.62,.0,-.33],
  above:[-8.4,-6.95,1.65,.38,-1.56],
  high:[-6.8,-7,2.6,1.65,-1.21],path:[0,8.87,.513,0,0]
 }
 const selected=process.argv.slice(2)
 for(const [name,pose] of Object.entries(views)){
  if(selected.length&&!selected.includes(name))continue
  const start=Date.now()
  const {jpg,counts}=await page.evaluate(p=>window.inspectFloor(p),pose)
  const data=Buffer.from(jpg.split(',')[1],'base64')
  assert.deepEqual(errors,[])
  assert(data.length>14000)
  assert(counts.batches<=5)
  if(camp||name==='ridge'||name==='path')assert(counts.grass>0)
  assert(counts.grass<(process.env.WIDE?250000:125000))
  if(out)writeFileSync(out+'/'+name+'.jpg',data)
  console.log(name,counts,Date.now()-start,'ms')
 }
 if(selected.includes('stable')){
  assert(!camp)
  for(const pose of [views.path,views.bough]){
   const result=await page.evaluate(p=>window.checkCanopy(p),pose)
   assert.deepEqual(errors,[])
   assert(result.identical,'canopy changed when movement stopped')
   console.log('match before, during and after movement',result.instances)
  }
 }
 if(selected.includes('light')){
  const directions={left:[-1,.48,0],right:[1,.48,0],front:[0,.48,1],back:[0,.48,-1],top:[0,1,0]}
  const results=new Set()
  for(const [name,dir] of Object.entries(directions)){
   await page.evaluate(d=>window.floorLight([d,true,true]),dir)
   const jpg=await page.evaluate(p=>window.inspectFloor(p).jpg,views.slope)
   if(out)writeFileSync(out+'/'+name+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
   results.add(jpg)
  }
  assert.equal(results.size,5)
  // Hide the receiving grass in the colour pass and isolate the difference
  // on the soil from the grass depth proxy alone, without moving the light.
  const soil=async cast=>{
   await page.evaluate(args=>window.floorLight(args),[directions.left,false,cast])
   return page.evaluate(p=>window.inspectFloor(p).jpg,views.slope)
  }
  const bare=await soil(false),projected=await soil(true)
  assert(projected!==bare,'missing cast shadows on ground')
  await page.evaluate(()=>window.floorLight([null,true,true]))
  assert.deepEqual(errors,[])
  console.log('five directions and grass shadow on soil OK')
 }
 if(selected.includes('bench')){
  assert(!camp,'Use the fixed forest route for this benchmark')
  const samples=await page.evaluate(()=>{
   const timings=[]
   for(let i=0;i<22;i++){
    const sample=window.inspectFloor([8.8,1-i*.036,.48,-1.3-.015*i,-.32,i*.04,40,true])
    if(i>1)timings.push(sample)
   }
   return timings
  })
  for(const k of ['submit','frame','calls','triangles','grass']){
   const values=samples.map(t=>t[k]).sort((a,b)=>a-b)
   console.log(k,'median',values[9],'p95',values[18])
  }
  assert.deepEqual(errors,[])
 }
 if(!selected.length||selected.includes('wind')){
  const capture=(t,w)=>page.evaluate(p=>window.inspectFloor(p).jpg,[...views.ridge,t,w])
  const still=await capture(0,0)
  assert(still===await capture(4,0),'windless ground changed')
  const first=await capture(0,80),next=await capture(4,80)
  assert(first!==next&&first!==still,'wind did not move the meadow')
  assert(still===await capture(4,0),'wind did not settle')
  if(out)writeFileSync(out+'/wind.jpg',Buffer.from(next.split(',')[1],'base64'))
  assert.deepEqual(errors,[])
  console.log('wind and return to stillness OK')
 }
}finally{await browser.close()}
