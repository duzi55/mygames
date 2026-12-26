// Exercise the comparison page through the actual gallery. With --offline,
// use the exported, network-free gallery and its embedded scene instead.
import {chromium} from 'playwright'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'

const offline=process.argv.includes('--offline')
const base='https://grove.invalid/mygames/'
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({offline,viewport:{width:1440,height:960}})
 const files=[],errors=[]
 page.setDefaultTimeout(120000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
 let release
 const hold=new Promise(resolve=>{release=resolve})
 const birch=/\/js\/levels\/tree\.silver-birch\.middle-/
 await page.route('**/*',async route=>{
  const url=route.request().url()
  const path=url.slice(base.length)||'index.html'
  if(offline||!url.startsWith(base)||path.includes('..')||!existsSync('dist/'+path)){
   errors.push('Unexpected request '+url)
   return route.abort()
  }
  files.push(path)
  if(birch.test(url))await hold
  return route.fulfill({path:'dist/'+path})
 })
 if(offline)await page.setContent(readFileSync('dist-offline/index.html','utf8'))
 else await page.goto(base)
 const card=page.locator('a.hit[href="#scene/grove"]')
 await card.waitFor()
 assert(!files.some(f=>/^js\/(comparisons|levels|assets|scenes)\//.test(f)))
 const arrival=offline?null:page.waitForRequest(r=>birch.test(r.url()))
 await card.click()
 const scene=page.frameLocator('#world iframe')
 const canvas=scene.locator('#frame')
 if(!offline){
  await arrival
  assert.equal(await canvas.getAttribute('data-mode'),null,'A pending model must not appear as the final still')
  assert(await scene.locator('#loading').isVisible())
  assert(await scene.locator('[data-level=far]').isDisabled())
 }
 release()
 const check=async (mode,levels,hour='9')=>{
  await scene.locator(`#frame[data-mode="${mode}"][data-light="${hour}"]`).waitFor()
  const data=await canvas.evaluate(c=>({...c.dataset}))
  assert.equal(data.levels,levels)
  console.log(mode,hour,data.levels,data.triangles)
  return Number(data.triangles)
 }
 const click=selector=>scene.locator(selector).click()
 const ridge=()=>canvas.evaluate(c=>{
  const a=document.createElement('canvas')
  a.width=240;a.height=135
  a.getContext('2d').drawImage(c,538,252,480,270,0,0,240,135)
  return a.toDataURL()
 })
 const auto=await check('auto','2,1,0')
 if(!offline){
  assert(files.includes('scenes/grove.html'))
  assert(files.some(f=>f.startsWith('js/assets/tree-')))
  assert(!files.some(f=>f.startsWith('js/levels/')&&!f.includes('.middle-')))
 }
 const original=await ridge()
 assert(!files.some(f=>f.startsWith('js/impostors/')))
 await click('[data-level=impostor]')
 const textured=await check('impostor','2,1,3')
 const painted=await ridge()
 assert(textured<auto&&painted!==original)
 const mix=await canvas.evaluate(c=>({...c.dataset}))
 assert(+mix.trees>0&&+mix.shrubs>0)
 assert(await scene.locator('#compare').isVisible())
 assert.equal(await scene.locator('#before').textContent(),'原远景模型')
 const reference=await scene.locator('#original').evaluate(c=>c.toDataURL())
 assert.notEqual(reference,await canvas.evaluate(c=>c.toDataURL()))
 if(!offline){
  const atlases=files.filter(f=>f.startsWith('js/impostors/'))
  assert(atlases.some(f=>f.includes('tree.silver-birch-')))
  assert(atlases.some(f=>f.includes('plant.hedgerow-')))
  assert(!atlases.some(f=>f.includes('tree.redwood-')))
 }
 await click('[data-level=auto]')
 assert.equal(reference,await canvas.evaluate(c=>c.toDataURL()))
 await click('[data-level=far]')
 const far=await check('far','0,0,0')
 const coarse=await ridge()
 assert(coarse!==original,'Forcing the distant tier should change the ridge')
 await click('[data-level=middle]')
 const mid=await check('middle','1,1,1')
 await click('[data-level=near]')
 const near=await check('near','2,2,2')
 assert(far<mid&&mid<near&&far<auto&&auto<near)
 assert(await scene.locator('#ab').isDisabled())
 await click('[data-level=auto]')
 await check('auto','2,1,0')
 assert(await ridge()===original,'Returning to automatic LOD must restore the previous pixels')
 await click('#zoom')
 await click('#ab')
 const slider=scene.locator('#compare')
 await slider.press('End')
 // Compare the visible center, excluding the handle, captions and edges.
 const {x,y,width,height}=await slider.boundingBox()
 const center=()=>page.screenshot({clip:{x:x+width*.25,y:y+height*.25,width:width*.5,height:height*.5}})
 const left=await center()
 await slider.press('Home')
 assert(!left.equals(await center()),'Moving the divider must reveal a different render')
 await click('#ab')
 await click('#zoom')
 await click('[data-level=far]')
 await scene.locator('#sun').selectOption('15')
 await check('far','0,0,0','15')
 assert(await ridge()!==coarse,'The distant view must respond to the sun')
 await click('[data-level=impostor]')
 assert.equal(await check('impostor','2,1,3','15'),textured)
 assert.notEqual(await ridge(),painted,'The impostor must respond to the sun')
 assert.notEqual(reference,await scene.locator('#original').evaluate(c=>c.toDataURL()))
 await scene.locator('#sun').press('Escape')
 await page.locator('#world').waitFor({state:'hidden'})
 assert.deepEqual(errors,[])
 console.log(offline?'Offline':'Web','grove comparison passed')
}finally{await browser.close()}
