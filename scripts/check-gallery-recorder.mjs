// Run after the web and single-file builds. Check real navigation and document
// transfers without network or GPU draw costs. Encoder tests use test swatches.
import {chromium} from 'playwright'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {routeDist} from './serve-dist.mjs'

const base='https://gallery.invalid/mygames/'
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
const {assets,scenes}=JSON.parse(readFileSync('library/manifest.json','utf8'))
const models=assets.filter(a=>a.kind!=='audio')
const entry='nav a[href="#recorder"]'
const frame='iframe[title="录制预览"]'
const sample=readFileSync('dist-offline/scenes/camp.html')
async function check(offline){
 const ctx=await browser.newContext({offline:true,viewport:{width:1280,height:870}})
 await ctx.addInitScript(()=>{
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])
   WebGL2RenderingContext.prototype[name]=()=>{}
 })
 const page=await ctx.newPage()
 page.setDefaultTimeout(120000)
 const errors=[],requests=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
 if(offline)await page.setContent(readFileSync('dist-offline/index.html','utf8'))
 else{await routeDist(page,base);await page.goto(base)}
 const open=async()=>{
  await page.click(entry)
  await page.locator('.record-grid').waitFor()
 }
 const close=async()=>{
  await page.getByRole('button',{name:'关闭通用录制器'}).click()
  await page.locator('.record-grid').waitFor({state:'detached'})
 }
 const editor=page.frameLocator(frame)
 async function verify(id){
  await editor.locator('#title select').waitFor()
  assert.equal(await editor.locator('#title select').inputValue(),id)
 }
 async function leave(){
  await editor.locator('#close').click()
  await page.locator(frame).waitFor({state:'detached'})
  assert(await page.locator('.record-grid').isVisible())
 }
 for(const width of [320,390,701,960,1280]){
  await page.setViewportSize({width,height:850})
  const pos=await page.locator(entry).boundingBox()
  assert(pos&&pos.x>=0&&pos.x+pos.width<=width&&pos.y<120)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 await open()
 const cards=page.locator('[data-take]')
 assert.equal(await cards.count(),scenes.length+models.length)
 assert(!requests.some(url=>url.endsWith('/recorder.html')))
 await page.selectOption('.record-tools select','scenes')
 assert.equal(await cards.count(),scenes.length)
 await page.selectOption('.record-tools select','assets')
 assert.equal(await cards.count(),models.length)
 assert(!await page.locator('[data-take^="music."]').count())
 await close()
 await page.locator('nav [href="#assets/tree"]').click()
 await open()
 assert.equal(await page.inputValue('.record-tools select'),'tree')
 await page.fill('.record-tools input','红瓦石屋')
 assert.equal(await cards.count(),1)
 await page.click('[data-take="house.farm"]')
 await verify('house.farm')
 await editor.locator('select[name=sun]').selectOption('day')
 await editor.locator('#seek').evaluate(el=>{el.value=.5;el.dispatchEvent(new Event('input'))})
 await editor.locator('#size').filter({hasText:'60.0° · 21:00'}).waitFor()
 const [download]=await Promise.all([page.waitForEvent('download'),editor.locator('#save').click()])
 const html=readFileSync(await download.path())
 assert(download.suggestedFilename().endsWith('.html'))
 await leave()
 const upload=buffer=>page.locator('.record-library input[type=file]').setInputFiles({name:'test.html',mimeType:'text/html',buffer})
 await upload(Buffer.from('<script>parent.unsafe=true</script>'))
 await page.locator('.record-status').filter({hasText:'未识别'}).waitFor()
 await upload(Buffer.from('<title>房 · 红瓦石屋</title><canvas></canvas><script>parent.unsafe=true</script>'))
 const choice=page.locator('.record-status button')
 await choice.waitFor()
 assert(!await page.locator(frame).count())
 assert.match(await choice.textContent(),/红瓦石屋/)
 await choice.click()
 await verify('house.farm')
 assert(!await page.evaluate(()=>window.unsafe))
 await leave()
 await upload(Buffer.concat([html,Buffer.from('<script>parent.unsafe=true</script>')]))
 await verify('house.farm')
 assert.equal(await editor.locator('select[name=sun]').inputValue(),'day')
 assert(!await page.evaluate(()=>window.unsafe))
 await leave()
 console.log(offline?'Offline':'Web','gallery → search → house → export and safe re-import passed')
 const dropSample=await page.evaluateHandle(async base64=>{
  const dt=new DataTransfer()
  const file=new File([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],'camp.html',{type:'text/html'})
  dt.items.add(file)
  return dt
 },sample.toString('base64'))
 await page.dispatchEvent('.record-import','drop',{dataTransfer:dropSample})
 await dropSample.dispose()
 await verify('camp')
 await leave()
 await page.fill('.record-tools input','溪畔营地')
 await page.click('[data-take="camp"]')
 await verify('camp')
 await leave()
 await close()
 assert(await page.locator('aside [href="#assets/tree"].sel').isVisible())
 await page.click('aside [href="#assets/house"]')
 await page.click('#entries [href="#asset/house.farm"]')
 await page.locator('#capture:enabled').waitFor()
 await page.fill('#seed','827')
 await page.locator('#capture:enabled').waitFor()
 await page.click('#capture')
 await page.locator('#title').filter({hasText:'红瓦石屋'}).waitFor()
 await page.click('#close')
 await page.locator('#inspect .close').click()
 await page.locator('#inspect').waitFor({state:'hidden'})
 await open()
 assert.equal(await page.inputValue('.record-tools select'),'house')
 assert.equal(await cards.first().getAttribute('data-take'),'house.farm')
 await cards.first().click()
 await verify('house.farm')
 const [recent]=await Promise.all([page.waitForEvent('download'),editor.locator('#save').click()])
 const saved=readFileSync(await recent.path(),'utf8')
 const data=JSON.parse(saved.match(/<script id="groveTake" type="application\/json">([^<]+)<\/script>/)[1])
 assert.equal(data.params.seed,827)
 await leave()
 await close()
 console.log('Drop, scene, close, original asset entry and edited recipe passed')
 if(!offline){
  // A hash change within the gallery should return to the original shelf.
  await page.goto(base+'#recorder')
  await page.locator('.record-grid').waitFor()
  await close()
  assert.equal(page.url(),base+'#assets/house')
  // Direct links have no shelf history. Closing returns to the home page.
  await page.goto('about:blank')
  await page.goto(base+'#recorder')
  await page.locator('.record-grid').waitFor()
  await close()
  await page.locator('nav [href="#scenes"][aria-current]').waitFor()
  console.log('Direct and in-app recorder links return to the right gallery page')
 }
 // Comparison pages retain their fixed canvas. Their recorder button should
 // forward to the registered interactive player, including in the offline file.
 for(const scene of scenes.filter(s=>s.comparison)){
  await page.click('nav a[href="#scenes"]')
  await page.click('#entries a.hit[href="#scene/'+scene.id+'"]')
  const world=page.frameLocator('#world iframe')
  await world.locator('#frame[data-mode=auto]').waitFor()
  await page.click('#recordScene')
  await verify(scene.id)
  await editor.locator('#rigToggle').waitFor()
  assert.equal(await editor.locator('#rigToggle').getAttribute('aria-pressed'),'true')
  await editor.locator('#live').click()
  await world.locator('#liveTake #start').waitFor({timeout:300000})
  assert(await world.locator('body.flying.live-take #view').isVisible())
  assert.equal(await world.locator('#mode').inputValue(),scene.id)
  assert.equal(await world.locator('#frame').count(),0)
  await world.locator('#liveTake #cancel').click()
  await world.locator('#captureScene').waitFor()
  console.log(offline?'Offline':'Web',scene.name,'comparison → recorder → free live scene passed')
 }
 assert.deepEqual(errors,[])
 assert(requests.every(url=>!offline&&url.startsWith(base)),requests.slice(-4).join(' '))
 await ctx.close()
}
try{await check(false);await check(true)}finally{await browser.close()}
