// Run after npm run build:offline -- camp. Exercise the actual single-file
// entry points and transfers with networking blocked and GPU draws suppressed.
// Encoding is tested separately in check-recorder-browser.mjs.
import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
const files=['dist-offline/scenes/camp.html','dist-offline/recorder.html']
const errors=[],requests=[]
try{
 const context=await browser.newContext({offline:true,viewport:{width:980,height:740}})
 await context.addInitScript(()=>{
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])
   WebGL2RenderingContext.prototype[name]=()=>{}
 })
 async function open(bytes){
  const page=await context.newPage()
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
  await page.setContent(bytes.toString())
  return page
 }
 async function save(page){
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
  assert(download.suggestedFilename().endsWith('.html'))
  return readFileSync(await download.path())
 }
 async function seek(page,value){
  await page.locator('#seek').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},value)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())))
  return page.locator('#size').textContent()
 }
 const original=readFileSync(files[0])
 const scene=await open(original)
 await scene.click('#captureScene')
 await scene.selectOption('select[name=motion]','back')
 await scene.fill('input[name=start]','30')
 await scene.fill('input[name=end]','60')
 await scene.selectOption('select[name=sun]','day')
 assert.match(await seek(scene,.5),/60.0° · 21:00/)
 const bytes=await save(scene)
 await scene.click('#close')
 await scene.click('#freeCamera')
 await scene.click('#captureScene')
 assert.equal(await scene.inputValue('select[name=motion]'),'still')
 const fixed=await seek(scene,0)
 assert.equal(await seek(scene,1),fixed)
 await scene.keyboard.press('Escape')
 await scene.waitForSelector('#preview',{state:'detached'})
 assert(await scene.locator('body.flying').count())
 await scene.close()
 assert(original.equals(readFileSync(files[0])))
 console.log('Scene button, orbit, free camera, cancellation and unchanged source passed')
 const preview=await open(bytes)
 assert.match(await seek(preview,.5),/60.0° · 21:00/)
 await preview.close()
 const player=await open(readFileSync(files[1]))
 assert.match(await seek(player,1),/30.0° · 09:00/)
 const again=await save(player)
 const upload=buffer=>player.locator('#file').setInputFiles({name:'take.html',mimeType:'text/html',buffer})
 await upload(Buffer.from('<script>window.unsafe=true</script>'))
 await player.locator('#status').filter({hasText:'未识别'}).waitFor()
 await upload(Buffer.concat([bytes,Buffer.from('<script>window.unsafe=true</script>')]))
 await player.waitForFunction(()=>Array.from(document.body.children).some(n=>n.shadowRoot?.querySelector('#title select')?.value==='camp'))
 assert.match(await seek(player,.5),/60.0° · 21:00/)
 assert(!await player.evaluate(()=>window.unsafe))
 await upload(again)
 await player.waitForFunction(()=>Array.from(document.body.children).some(n=>n.shadowRoot?.querySelector('#title select')?.value==='shrine.gate'))
 await player.selectOption('#title select','plant.aster')
 await player.locator('#title select').waitFor()
 assert.equal(await player.inputValue('#title select'),'plant.aster')
 // A single-file player has no web modules. It regenerates the selected
 // representation from the saved recipe and preserves it on re-export.
 const marker=/<script id="groveTake" type="application\/json">([^<]+)<\/script>/
 const take={id:'tree.pine',version:1,params:{seed:3490},view:{level:'far'}}
 await upload(Buffer.from(again.toString().replace(marker,'<script id="groveTake" type="application/json">'+JSON.stringify(take)+'</script>')))
 await player.waitForFunction(()=>Array.from(document.body.children).some(n=>n.shadowRoot?.querySelector('#title select')?.value==='tree.pine'))
 const replay=JSON.parse((await save(player)).toString().match(marker)[1])
 assert.equal(replay.view.level,'far')
 assert.equal(replay.params.seed,3490)
 await upload(original)
 await player.waitForFunction(()=>Array.from(document.body.children).some(n=>n.shadowRoot?.querySelector('#title select')?.value==='camp'))
 assert.equal(await player.inputValue('select[name=motion]'),'still')
 assert.deepEqual(errors,[])
 assert.deepEqual(requests,[])
 console.log('Offline scene replay, asset switch and data-only import passed with zero network requests')
}finally{await browser.close()}
