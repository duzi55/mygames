// Drop only the first category request. A second specimen and a manual retry
// must work without leaving the page or rebuilding the preview stage.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {routeDist} from './serve-dist.mjs'

const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const base='http://gallery.invalid/'
 const page=await browser.newPage({offline:true,viewport:{width:660,height:490}})
 page.setDefaultTimeout(90000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await routeDist(page,base)
 for(const [category,first,next] of [['tree','pine','spruce'],['nature','boulder']]){
  let requests=0
  await page.route('**/js/assets/'+category+'-*.js',r=>++requests===1?r.abort():r.fallback())
  await page.goto(base+'#assets/'+category)
  const show=id=>page.locator('#entries a[href="#asset/'+category+'.'+id+'"]').first().click()
  const close=async()=>{
   await page.locator('#inspect .close').click()
   await page.waitForFunction(()=>!location.hash.startsWith('#asset/'))
  }
  await show(first)
  const retry=page.getByRole('button',{name:'重试',exact:true})
  await retry.waitFor()
  assert.equal(requests,1)
  if(next){await close();await show(next)}
  else await retry.click()
  await page.waitForSelector('#inspect[open] .loading[hidden]',{state:'attached'})
  assert.equal(requests,2)
  assert.equal(await page.locator('.ids code').textContent(),category+'.'+(next||first))
  await close()
  console.log(category,'recovered after first failed module request')
 }
 // The matching static poster must remain available if a level module
 // fails. A held middle request must never overwrite a newer selection.
 let tries=0
 await page.route('**/js/levels/tree.pine.far-*.js',r=>++tries===1?r.abort():r.fallback())
 await page.goto(base+'#asset/tree.pine')
 const ready=()=>page.waitForSelector('#inspect[open] .loading[hidden]',{state:'attached'})
 await ready()
 await page.locator('[data-level=far]').click()
 const retry=page.getByRole('button',{name:'重试',exact:true})
 await retry.waitFor()
 await page.waitForFunction(()=>{
  const img=document.querySelector('.preview img')
  return !img.hidden&&img.src.includes('/thumbs/far/tree.pine.webp')&&img.naturalWidth===141
 })
 await retry.click()
 await ready()
 assert.equal(tries,2)
 let release
 const delay=new Promise(resolve=>{release=resolve})
 await page.route('**/js/levels/tree.pine.middle-*.js',async r=>{await delay;await r.fallback()})
 const waiting=page.waitForRequest('**/js/levels/tree.pine.middle-*.js')
 await page.locator('[data-level=middle]').click()
 await waiting
 await page.locator('[data-level=near]').click()
 await ready()
 release()
 await page.waitForLoadState('networkidle')
 assert.equal(await page.locator('[data-level=near]').getAttribute('aria-pressed'),'true')
 assert.equal(await page.locator('.preview canvas').evaluate(el=>el.style.opacity),'1')
 console.log('Thumbnail retry and late response passed')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
