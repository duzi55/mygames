// Real WebGL and input tests. Serve the built catalogue from local files.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {routeDist} from './serve-dist.mjs'
import {options} from './options.mjs'

const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({offline:true,viewport:{width:816,height:696},hasTouch:true})
 page.setDefaultTimeout(90000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-700))})
 const base='https://preview.invalid/'
 await routeDist(page,base)
 const set=(key,value)=>page.locator('[data-key='+key+']').evaluate((el,v)=>{
  el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))
 },value)
 const canvas=page.locator('.preview canvas')
 const shot=()=>canvas.evaluate(c=>new Promise(resolve=>{
  requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(c.toDataURL())))
 }))
 const button=name=>page.getByRole('button',{name,exact:true})
 const getRecipe=async()=>{
  const download=page.waitForEvent('download')
  await page.locator('#download').click()
  return JSON.parse(readFileSync(await (await download).path(),'utf8'))
 }
 for(const id of ['nature.painted-ground','nature.painted-trail']){
  await page.goto(base+'#asset/'+id)
  await page.locator('#inspect[open] .loading[hidden]').waitFor({state:'attached'})
  assert.equal(await page.locator('.ids code').textContent(),id)
  const trail=id.endsWith('trail')
  if(trail)await set('wind',0)
  const still=await shot()
  assert(still===await shot(),'static specimen moved')
  await page.locator('.light-toggle').click()
  const field=await page.locator('.sun-field').boundingBox(),seen=new Set()
  for(const [x,y] of [[.08,.5],[.92,.5],[.5,.92],[.5,.08],[.5,.5]]){
   const orb=await page.locator('.orb').boundingBox()
   await page.mouse.move(orb.x+orb.width/2,orb.y+orb.height/2)
   await page.mouse.down()
   await page.mouse.move(field.x+field.width*x,field.y+field.height*y)
   await page.mouse.up()
   seen.add(await shot())
  }
  assert.equal(seen.size,5)
  await page.locator('.light-toggle').click()
  const changes=trail?{trailWidth:.75,leftGrass:0,rightGrass:100,seed:173}:
   {strokeScale:1.65,ochre:98,seed:73,shortGrass:0,groundStyle:0,plotSize:120}
  for(const [key,value] of Object.entries(changes)){
   const before=await shot()
   await set(key,value)
   await page.waitForTimeout(key==='seed'?390:160)
   assert(before!==await shot(),key+' had no effect')
  }
  if(!trail){
   await page.locator('#restore').click()
   await page.waitForTimeout(190)
   assert(still===await shot(),'restoring the hill changed the paint')
   await set('wind',1)
   assert(await shot()!==await shot(),'terrain wind had no effect')
   await set('wind',0)
   assert(still===await shot(),'short grass stayed bent with no wind')
   await page.locator('#inspect .close').click()
   continue
  }
  await set('wind',1)
  assert(await shot()!==await shot(),'wind did not move the verge')
  await set('wind',0)
  const before=await shot()
  const example=await getRecipe()
  assert(example.paths.length===1&&example.paths[0].length>2)
  await button('刷路').click()
  const rect=await canvas.boundingBox()
  const at=(x,y)=>[rect.x+rect.width*x,rect.y+rect.height*y]
  await page.mouse.move(...at(.25,.53));await page.mouse.down()
  await page.mouse.move(...at(.48,.41),{steps:4})
  await page.mouse.move(...at(.7,.58),{steps:4})
  await page.mouse.up()
  const after=await shot()
  assert(before!==after)
  const ref=await getRecipe()
  assert.equal(ref.id,id)
  assert.equal(ref.paths.length,1)
  assert(ref.paths[0].length>4)
  assert.deepEqual(ref.params,{pathStyle:0,...changes,wind:0})
  const style=page.locator('[data-key=pathStyle]')
  assert.deepEqual((await style.locator('option').allTextContents()).slice(0,3),['麦田土径','林下苔径','原野浅径'])
  await style.selectOption('1')
  await page.waitForTimeout(180)
  assert(after!==await shot(),'style did not change')
  const woodland=await getRecipe()
  assert.equal(woodland.params.pathStyle,1)
  assert.deepEqual(woodland.paths,ref.paths,'switching style changed the stroke')
  await style.selectOption('2')
  await page.waitForTimeout(180)
  const downland=await getRecipe()
  assert.equal(downland.params.pathStyle,2)
  assert.deepEqual(downland.paths,ref.paths)
  await style.selectOption('0')
  await page.waitForTimeout(180)
  assert(after===await shot(),'returning to the wheat style changed the stroke')
  const load=data=>page.locator('.trail-tools input[type=file]').setInputFiles({
   name:'trail.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
  })
  await load({...woodland,paths:[[[1,2],[null,3]]]})
  await page.getByText('请选择有效的手绘土径 JSON 配方').waitFor()
  assert.deepEqual(await getRecipe(),ref,'invalid file changed the route')
  await load({...woodland,paths:example.paths})
  await page.waitForFunction(()=>document.querySelector('[data-key=pathStyle]').value==='1')
  assert.deepEqual(await getRecipe(),{...woodland,paths:example.paths})
  await button('撤回').click()
  assert.deepEqual(await getRecipe(),ref)
  assert(after===await shot(),'undo import did not restore the stroke and style')
  await button('清空').click()
  assert(after!==await shot())
  await button('撤回').click()
  assert(after===await shot(),'undo shifted the verge')
  await button('完成').click()
  await page.mouse.move(...at(.35,.5));await page.mouse.down()
  await page.mouse.move(...at(.62,.59));await page.mouse.up()
  assert(after!==await shot(),'orbit did not resume')
  await page.locator('#restore').click()
  await set('wind',0)
  await page.waitForTimeout(170)
  assert(still===await shot(),'restore did not recover the initial sample')
  await page.setViewportSize({width:390,height:810})
  await button('刷路').tap()
  const area=await canvas.boundingBox(),cdp=await page.context().newCDPSession(page)
  for(let i=0;i<8;i++){
   const type=i===0?'touchStart':i===7?'touchEnd':'touchMove'
   const touchPoints=i===7?[]:[{x:area.x+area.width*(.38+.04*i),y:area.y+area.height*(.69-.06*i)}]
   await cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  }
  await button('完成').tap()
  assert((await getRecipe()).paths[0].length>=3)
  assert(await canvas.evaluate(c=>!c.getContext('webgl2').isContextLost()))
  await page.locator('#inspect .close').click()
  console.log('Ground and trail controls, five lights, orbit, pen, touch, wind, recipe and undo OK')
  // Replay the downloaded polyline on a different, intentionally coarse slope.
  const bundle=await build({...options,stdin:{resolveDir:process.cwd(),contents:`
   import * as T from 'three'
   import {paintedTerrain} from './src/environment/terrain.js'
   import {paintedTrail} from './src/environment/painted-trail.js'
   import {disposeObject} from './src/core/resources.js'
   import {resetSeed,r} from './src/materials/batches.js'
   window.check=ref=>{
    const ground=paintedTerrain({segments:[7,6],shortGrass:0,floorY:(x,z)=>Math.sin(x+z)*.73+x*.48})
    const mesh=ground.mesh
    resetSeed(67); const check=r(); resetSeed(67)
    const tool=paintedTrail(ground,ref.paths,ref.params)
    const replay=ref.paths.every(line=>line.every(([x,z])=>tool.clearance(x,z)<-.3))
    const isolated=r()===check
    const path=[[0,3],[0,3],[0,-3]]
    tool.setPaths([path])
    const anchors=()=>{
     const points=[]
     mesh.traverse(o=>{
      const a=o.geometry?.attributes.anchor
      if(a)for(let i=0;i<a.count;i++)points.push([a.getX(i),a.getY(i),a.getZ(i)])
     })
     return points
    }
    const right=anchors()
    const ray=new T.Raycaster()
    let error=0
    for(const [x,y,z] of right){
     ray.set(new T.Vector3(x,10,z),new T.Vector3(0,-1,0))
     const hit=ray.intersectObject(mesh,false)[0]
     error=Math.max(error,Math.abs(hit.point.y-y))
    }
    const original=mesh.material.uniforms.paintAtlas.value
    const center=tool.pointAt(.5),bank=tool.pointAt(.5,.65)
    const sample=center.x===0&&center.z===0&&bank.x===.65&&bank.y===ground.heightAt(.65,0)
    tool.setStyle('woodland')
    const kept=original===mesh.material.uniforms.paintAtlas.value&&mesh.userData.trail.params.pathStyle===1
    tool.setStyle('wheat')
    let released=0
    original.addEventListener('dispose',()=>released++)
    tool.setParams({leftGrass:100})
    const both=anchors(),independent=JSON.stringify(right)===JSON.stringify(both.filter(([x])=>x>0))
    tool.setParams({rightGrass:0})
    const left=anchors()
    tool.setParams({leftGrass:0,trailWidth:1.7})
    const clear=anchors().length===0
    const width=tool.clearance(.85,.1),sameMap=original===mesh.material.uniforms.paintAtlas.value
    tool.setPaths([path.slice(1)],true)
    const partial=mesh.material.uniforms.paintAtlas.value
    tool.setPaths([path.slice(1),[[-2,0],[1,0]]],true)
    tool.setPaths([path.slice(1),[[-2,0],[1,0],[2,0]]])
    const incremental=partial===mesh.material.uniforms.paintAtlas.value
    const copy=new Uint8Array(partial.image.data)
    tool.setPaths([path.slice(1),[[-2,0],[1,0],[2,0]]])
    const identical=copy.every((v,i)=>v===mesh.material.uniforms.paintAtlas.value.image.data[i])
    const fork=tool.clearance(-1.3,0)<-.8&&tool.clearance(0,.9)<-.8
    tool.setPaths([path.slice().reverse()])
    tool.setParams({rightGrass:100})
    const reversed=anchors().every(([x])=>x<0)
    tool.dispose()
    const detached=mesh.material.uniforms.paintAtlas.value===null&&mesh.material.uniforms.halfWidth.value===0&&!mesh.children.length
    disposeObject(mesh)
    // A full-size hillside retains its underpaint and returns exactly the
    // filtered grass indices when the path layer is removed.
    const slope=paintedTerrain({plotSize:72,shortGrass:76,segments:[20,24],floorY:(x,z)=>.09*x+.08*Math.cos(z)})
    const wash=slope.mesh.material.uniforms.slopeInk.value
    const tuft=slope.mesh.getObjectByName('坡地短草').geometry
    const originalTufts=tuft.index.array.slice()
    const walk=paintedTrail(slope,[[[0,4],[0,-4]]],{pathStyle:2,trailWidth:2.4,leftGrass:0,rightGrass:0})
    const scaled=Math.abs(walk.pointAt(.5,1.8).x-.2)<1.e-7&&Math.abs(walk.clearance(1.2/9,0))<1.e-6
    const filtered=tuft.drawRange.count<originalTufts.length&&tuft.drawRange.count>0
    walk.dispose()
    const restored=tuft.drawRange.count===originalTufts.length&&originalTufts.every((v,i)=>tuft.index.array[i]===v)
    let freed=0
    wash.addEventListener('dispose',()=>freed++)
    disposeObject(slope.mesh)
    return {replay,sample,kept,isolated,n:right.length,proper:right.every(([x])=>x>0)&&left.length>0&&left.every(([x])=>x<0),
     independent,error,clear,width,sameMap,incremental,identical,fork,reversed,released,detached,scaled,filtered,restored,cleanup:freed===1}
   }
  `}})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const result=await page.evaluate(r=>window.check(r),ref)
  assert(result.n>80&&result.error<.000002&&Math.abs(result.width)<.04)
  assert.equal(result.released,1)
  for(const [key,v] of Object.entries(result))if(typeof v==='boolean')assert(v,key)
  console.log('Replayed on steep slope',result)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
