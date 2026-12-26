// Exercise the real scene state machines on a controlled clock. Inspect
// camera transforms here, leaving GPU readback to check-giants.mjs.
import {build} from 'esbuild'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'
import {readFileSync,existsSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const bundle=await build({...options,stdin:{resolveDir:process.cwd()+'/src/core',contents:
 readFileSync('src/core/main.js','utf8')+`
  renderer.render=(world,eye)=>{
   if(world===scene)window.pose=[...eye.position,...eye.quaternion]
  }
  window.nextFrame=()=>{render(last+60);return window.pose}
 `}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:900,height:540},hasTouch:true,offline:true})
 page.setDefaultTimeout(120000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent(renderSceneHTML({preset:'giants'}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const tick=()=>page.evaluate(()=>window.nextFrame())
 const check=async id=>{
  const pose=await tick()
  assert(pose.every(Number.isFinite))
  await page.locator('#freeCamera').click()
  const first=await tick()
  assert(await page.locator('body.flying').count(),id)
  for(const key of ['w','s','a','d','e','q']){
   await page.keyboard.down(key)
   const a=await tick()
   await page.keyboard.up(key)
   assert.notDeepEqual(a.slice(0,3),first.slice(0,3),id+' '+key)
   await page.keyboard.press('Home')
   await tick()
  }
  await page.mouse.move(450,240)
  await page.mouse.down()
  await page.mouse.move(492,225)
  await page.mouse.up()
  const last=await tick()
  assert.notDeepEqual(first.slice(3),last.slice(3))
  assert.deepEqual(last.slice(0,3),first.slice(0,3))
  await page.keyboard.press('Escape')
  assert.deepEqual(await tick(),pose)
  assert(!await page.locator('body.flying').count())
  console.log(id,'WASD, height, drag and return passed')
 }
 for(const id of ['giants','coast','meadow','trees','camp','shrine','hedgerow','forest']){
  if(id!=='giants')await page.selectOption('#mode',id)
  await check(id)
 }
 await page.click('#walk')
 for(let i=0;i<45;i++)await tick()
 const bar=page.locator('#distance'),at=await bar.inputValue()
 await page.keyboard.press('f')
 await tick();await tick()
 assert.equal(await bar.inputValue(),at)
 await page.keyboard.press('f');await tick()
 assert.notEqual(await bar.inputValue(),at)
 // Seek and leave the rail in the same input task, before any draw.
 // The free camera should inherit the requested point, not the last frame.
 const prior=await tick()
 await bar.evaluate(el=>{
  el.value='870'
  el.dispatchEvent(new Event('input'))
  document.getElementById('freeCamera').click()
 })
 assert.equal(await page.locator('body.flying').count(),1)
 const landing=await tick()
 assert.notDeepEqual(landing.slice(0,3),prior.slice(0,3))
 await page.keyboard.press('f')
 assert.deepEqual((await tick()).slice(0,3),landing.slice(0,3))
 assert.equal(await bar.inputValue(),'870')
 console.log('Seek and free camera in one input task passed')
 await page.click('#leaveWalk')
 await page.click('#spin')
 const rotated=await tick()
 await page.click('#freeCamera')
 const still=await tick()
 assert.deepEqual(still,await tick())
 await page.click('#freeCamera')
 assert.notDeepEqual(rotated,await tick())
 await page.setViewportSize({width:390,height:780})
 await page.selectOption('#mode','giants')
 await tick()
 await page.tap('#freeCamera')
 const initial=await tick(),pad=await page.locator('#flightPad').boundingBox()
 const session=await page.context().newCDPSession(page)
 const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 const x=pad.x+pad.width/2,y=pad.y+pad.height/2
 await send('touchStart',[{id:1,x,y},{id:2,x:220,y:360}])
 await send('touchMove',[{id:1,x:x+26,y:y-18},{id:2,x:270,y:338}])
 const moved=await tick()
 await send('touchEnd',[])
 assert.notDeepEqual(moved.slice(0,3),initial.slice(0,3))
 assert.notDeepEqual(moved.slice(3),initial.slice(3))
 assert.deepEqual(moved,await tick())
 await page.tap('#hideUI')
 assert(!await page.locator('#flightPad').isVisible())
 await page.touchscreen.tap(204,406)
 assert(await page.locator('#flightPad').isVisible())
 await page.tap('#freeCamera')
 assert.deepEqual(initial.slice(0,3),(await tick()).slice(0,3))
 assert.deepEqual(errors,[])
 console.log('Automatic cameras, simultaneous touch, photo mode and release passed')
}finally{await browser.close()}
