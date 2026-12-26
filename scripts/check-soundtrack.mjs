import {strict as assert} from 'node:assert'
import {createRequire} from 'node:module'
import {existsSync,readFileSync} from 'node:fs'
import {routeDist} from './serve-dist.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1120,height:788}})
 p.setDefaultTimeout(100000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message)})
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-450))})
 // Skip expensive WebGL draws inside the scene iframe while still running real loading and audio.
 await p.addInitScript(()=>{
  if(top!==self){
   for(const fn of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    WebGL2RenderingContext.prototype[fn]=()=>{}
   }
  }
 })
 const base='http://gallery.invalid/'
 await routeDist(p,base)
 await p.goto(base)
 await p.waitForSelector('#entries .landscape')
 const click=async s=>p.locator(s).first().click()
 assert.equal(await p.locator('h1').textContent(),'微缩场景集')
 await click('nav a[href="#assets/tree"]')
 await click('a[href="#assets/music"]')
 const tracks=JSON.parse(readFileSync('library/manifest.json','utf8')).assets.filter(a=>a.kind==='audio')
 assert.equal(await p.locator('#entries .hit').count(),tracks.length)
 for(const track of tracks){
  await click('#entries [href="#asset/'+track.id+'"]')
  const audio=p.locator('#inspect audio')
  await audio.evaluate(a=>a.play())
  await p.waitForFunction(()=>document.querySelector('#inspect audio').currentTime>.25)
  assert.equal(await audio.evaluate(a=>a.currentSrc),base+track.source)
  await click('#inspect .close')
  await p.locator('#inspect').waitFor({state:'hidden'})
 }
 console.log('preview passed')
 await click('a[href="#scenes"]')
 await click('a[href="#scene/shrine"]')
 await p.locator('#world .grove-loading').waitFor({state:'hidden'})
 const f=p.frameLocator('#world iframe')
 await f.locator('#music').waitFor({timeout:80000})
 const hit=async id=>f.locator(id).evaluate(b=>b.click())
 const score=p.locator('#world iframe')
 const waitForPlayback=()=>score.evaluate(frame=>{
  const a=frame.grovePlayer.audio
  if(!a.paused&&a.readyState>=3)return
  return new Promise((resolve,reject)=>{
   a.onplaying=()=>resolve()
   a.onerror=()=>reject(Error('Audio decode failed'))
   setTimeout(()=>reject(Error('Timed out starting playback')),10000)
  })
 })
 const playing=()=>score.evaluate(({grovePlayer:{audio:a}})=>[a.dataset.track,!a.paused,a.volume])
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.steps',true,.45])
 assert.equal(await f.locator('#player #hideUI').count(),0)
 assert(!await f.locator('#nextMusic').isVisible())
 await hit('#music')
 assert(await f.locator('#nextMusic').isVisible())
 await hit('#nextMusic')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.brook',true,.45])
 await hit('#prevMusic')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.steps',true,.45])
 await f.locator('#seekMusic').evaluate(e=>{e.value=50;e.dispatchEvent(new Event('input'))})
 assert(await score.evaluate(frame=>frame.grovePlayer.audio.currentTime>15))
 console.log('autoplay, next, previous, seek passed')
 await hit('[data-id="music.leaves"]')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.leaves',true,.45])
 await f.locator('#loudness').evaluate(e=>{e.value=23;e.dispatchEvent(new Event('input'))})
 await hit('#hideUI')
 assert(!await p.locator('.worldbar').isVisible())
 assert(!await f.locator('.interface').isVisible())
 assert.equal((await p.locator('iframe').boundingBox()).height,788)
 await p.keyboard.press('h')
 assert(await p.locator('.worldbar').isVisible())
 await hit('#hideUI')
 await p.mouse.click(150,181)
 assert(await p.locator('.worldbar').isVisible())
 await hit('#hideUI')
 await p.keyboard.press('Escape')
 assert(await p.locator('.worldbar').isVisible())
 console.log('photo passed')
 const mode=async id=>{
  await f.locator('#mode').selectOption(id,{timeout:100000})
  await p.locator('#world .grove-loading').waitFor({state:'hidden'})
 }
 await mode('trees')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.leaves',true,.45])
 await hit('#music');await hit('[data-id="music.brook"]')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.brook',true,.45])
 await mode('shrine')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.leaves',true,.23])
 console.log('per-scene passed')
 await p.setViewportSize({width:375,height:810})
 const box=async id=>f.locator('#'+id).boundingBox()
 const bar=await box('player'),seasons=await box('seasons')
 assert(bar.x+bar.width<seasons.x)
 await hit('#music');await hit('#playMusic')
 assert.equal((await playing())[1],false)
 await hit('#closeMusic')
 await click('.worldbar [data-cmd=close]')
 assert.equal(await p.locator('#world iframe').count(),0)
 assert.deepEqual(errors,[])
 console.log('photo and soundtrack passed')
}finally{await browser.close()}
