// Exercise the modular catalogue and its categorized plant builder preview.
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {routeDist} from './serve-dist.mjs'
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({viewport:{width:800,height:700}})
 page.setDefaultTimeout(90000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-520))})
 const base='https://preview.invalid/'
 await routeDist(page,base)
 const set=(key,value)=>page.locator('[data-key='+key+']').evaluate((s,v)=>{
  s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}))
 },value)
 const canvas=page.locator('.preview canvas')
 const shot=()=>canvas.evaluate(c=>new Promise(resolve=>{
  requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(c.toDataURL())))
 }))
 const models=new Set()
 for(const id of ['plant.wind-grass','plant.meadow-wash','plant.golden-awns','plant.golden-ears']){
  await page.goto(base+'#asset/'+id)
  await page.locator('#inspect[open] .loading[hidden]').waitFor({state:'attached'})
  assert.equal(await page.locator('.ids code').textContent(),id)
  const scene={'plant.meadow-wash':'camp','plant.wind-grass':'giants'}[id]
  if(scene)assert(await page.locator('.usage [href="#scene/'+scene+'"]').count())
  assert(await canvas.evaluate(c=>!c.getContext('webgl2').isContextLost()))
  await set('wind',0)
  const before=await shot()
  models.add(before)
  assert(before===await shot(),'windless specimen changed')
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
  const box=await canvas.boundingBox()
  const original=await shot()
  await page.mouse.move(box.x+box.width*.4,box.y+box.height*.45)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width*.67,box.y+box.height*.64)
  await page.mouse.up()
  assert(original!==await shot(),'orbit did not move')
  const heightKey={'plant.golden-awns':'grassHeight','plant.golden-ears':'earHeight'}[id]
  const changes=heightKey?{[heightKey]:.18,sowing:.65,seed:671}:{bladeHeight:.18,density:1.45,tone:.66,seed:671}
  if(id==='plant.meadow-wash')changes.fusion=.35
  for(const [key,value] of Object.entries(changes)){
   const v=await shot()
   await set(key,value)
   await page.waitForTimeout(key==='seed'?380:180)
   assert(v!==await shot(),key)
  }
  await set('wind',.85)
  assert(await shot()!==await shot(),'wind did not animate the model')
  await page.locator('#inspect .close').click()
  console.log(id,'five lights, orbit, parameters and wind OK')
 }
 assert.equal(models.size,4)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
