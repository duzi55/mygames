// Test the public button contract without depending on a scene, network or
// real-time GPU throughput. All frames here are plain canvas test swatches.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {BlobSource,Input,MP4,WEBM} from 'mediabunny'
import {options} from './options.mjs'

const app=await build({...options,stdin:{resolveDir:process.cwd(),contents:`
 import {bindRecorder} from './src/ui/record-button.js'
 const canvas=document.createElement('canvas'),context=canvas.getContext('2d')
 window.restored=0
 bindRecorder(document.querySelector('button'),()=>({
  title:'Test',settings:{size:540,duration:1,fps:24},
  adapter:{
   canvas,angle:15,
   render(pose,w,h){
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    context.fillStyle='rgb('+Math.round(pose.angle*3)+' 50 90)';context.fillRect(0,0,w,h)
    window.pose=pose
   },
   restore(){window.restored++}
  }
 }))
`}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
try{
 const page=await browser.newPage()
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const url=route.request().url()
  requests.push(url)
  if(url==='https://grove.invalid/')return route.fulfill({contentType:'text/html',body:'<button id="open">录制</button>'})
  if(url==='https://grove.invalid/library/music/leaves.mp3')return route.fulfill({path:'library/music/leaves.mp3'})
  return route.abort()
 })
 await page.goto('https://grove.invalid/')
 await page.addScriptTag({content:app.outputFiles[0].text})
 const click=id=>page.locator('#'+id).click()
 const set=(key,value)=>page.selectOption('[name='+key+']',value)
 const seek=async value=>{
  await page.locator('#seek').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},value)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())))
  return page.evaluate(()=>window.pose)
 }
 await click('open')
 assert.equal((await seek(.5)).angle,60)
 await set('motion','still')
 await set('sun','day')
 assert.deepEqual(await seek(.5),{angle:null,hour:21,seconds:.5})
 await set('motion','loop')
 await page.fill('[name=turns]','2')
 await page.locator('[name=turns]').blur()
 assert.equal((await seek(1)).angle,750)
 const change=async (name,value)=>{
  await page.fill('[name='+name+']',String(value))
  await page.locator('[name='+name+']').blur()
 }
 await change('period',3)
 assert.equal(await page.inputValue('[name=duration]'),'6')
 assert.equal(await page.inputValue('[name=speed]'),'120')
 await change('speed',60)
 assert.equal(await page.inputValue('[name=turns]'),'1')
 await set('motion','back')
 await change('speed',5)
 assert.equal(await page.inputValue('[name=duration]'),'12')
 for(const [ratio,width,height] of [['9:16',540,960],['16:9',960,540]]){
  await set('ratio',ratio)
  await seek(.5)
  assert.deepEqual(await page.locator('figure canvas').evaluate(el=>[el.width,el.height]),[width,height])
 }
 await click('preview')
 await click('stop')
 await click('close')
 assert.equal(await page.evaluate(()=>window.restored),1)
 await click('open')
 async function test(sound,exact){
  await set('song',sound?'music.leaves':'')
  await click('record')
  await page.locator('#stop').waitFor({state:'hidden'})
  const info=await page.locator('#status').textContent()
  assert.match(info,/成片/)
  const [download]=await Promise.all([page.waitForEvent('download'),click('takeDownload')])
  const input=new Input({source:new BlobSource(new Blob([readFileSync(await download.path())])),formats:[MP4,WEBM]})
  const format=await input.getFormat()
  assert(download.suggestedFilename().endsWith(format===MP4?'.mp4':'.webm'))
  const video=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack()
  assert.equal(!!audio,sound)
  assert.equal(await video.getDisplayWidth(),540)
  assert.equal(await video.getDisplayHeight(),720)
  if(exact)assert.equal((await video.computePacketStats()).packetCount,24)
  if(audio)assert((await audio.computePacketStats()).packetCount>0)
  input.dispose()
  console.log(download.suggestedFilename(),sound?'music':'silent',exact?'WebCodecs':'MediaRecorder',info)
 }
 if(await page.evaluate(()=>!!window.VideoEncoder)){
  await change('duration',14)
  await click('record')
  await page.locator('#status').filter({hasText:/逐帧录制 · [1-9]\d+ \/ /}).waitFor()
  await click('stop')
  await page.locator('#takeDownload').waitFor()
  const partial=await page.locator('#status').textContent()
  assert.match(partial,/成片/)
  assert(Number(partial.match(/(\d+) 帧/)[1])<336)
  await change('duration',1)
 }
 await test(false,await page.evaluate(()=>!!window.VideoEncoder))
 await test(true,await page.evaluate(()=>!!window.VideoEncoder&&!!window.AudioEncoder))
 await page.evaluate(()=>{window.VideoEncoder=undefined})
 await test(false,false)
 await click('record')
 await click('close')
 await page.locator('#record').waitFor({state:'detached'})
 assert.equal(await page.evaluate(()=>window.restored),2)
 assert.deepEqual(errors,[])
 assert.deepEqual(requests,['https://grove.invalid/','https://grove.invalid/library/music/leaves.mp3'])
}finally{await browser.close()}
