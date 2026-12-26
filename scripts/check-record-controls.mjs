// Verify camera inputs and actual decoded pixels independently of a GPU.
// This page uses two changing colour channels instead of recording artwork.
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Input,BlobSource,MP4,WEBM} from 'mediabunny'
import {options} from './options.mjs'
const compiled=await build({...options,stdin:{resolveDir:process.cwd(),contents:`
 import {bindRecorder} from './src/ui/record-button.js'
 const canvas=document.createElement('canvas'),context=canvas.getContext('2d')
 const source=document.querySelector('#view'),ctx=source.getContext('2d')
 window.log=[]
 bindRecorder(document.querySelector('#open'),()=>({
  title:'Orbit',settings:{motion:'still',size:540,duration:2,fps:24},
  adapter:{canvas,angle:24,season:'autumn',
   rig:{home:{x:0,y:0,z:0,free:false,yaw:24,tilt:16,zoom:1},flyDistance:5,span:8,canFly:true},
   render(pose,w,h){
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const red=Math.max(10,Math.min(235,120+pose.angle*2))
    const green=pose.season?20+pose.season.mix*200:20
    context.fillStyle='rgb('+red+' '+green+' 80)';context.fillRect(0,0,w,h)
    window.pose=pose
   },
   restore(){window.log.push('restored')}
  },
  live:{source,listen(fn){
    let id
    const tick=()=>{
     ctx.fillStyle=window.winter?'#acdfff':'#1c3114'
     ctx.fillRect(0,0,source.width,source.height)
     fn()
     id=requestAnimationFrame(tick)
    }
    tick()
    return ()=>{window.log.push('finished');cancelAnimationFrame(id)}
   },setActive(value){window.log.push(value)}
  }
 }))
`}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
try{
 const page=await browser.newPage({viewport:{width:1320,height:860}})
 page.setDefaultTimeout(20000)
 const errors=[],requests=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await page.route('**/*',route=>{
  const url=route.request().url()
  requests.push(url)
  if(url==='https://grove.invalid/')return route.fulfill({contentType:'text/html',body:'<button id="open">录制</button><canvas id="view" width="480" height="300" tabindex="0"></canvas>'})
  if(['leaves','brook'].some(id=>url==='https://grove.invalid/library/music/'+id+'.mp3'))return route.fulfill({path:new URL(url).pathname.slice(1)})
  return route.abort()
 })
 await page.goto('https://grove.invalid/')
 await page.addScriptTag({content:compiled.outputFiles[0].text})
 const click=id=>page.locator('#'+id).click()
 const change=(k,v)=>page.selectOption('[name='+k+']',v)
 const seek=async value=>{
  await page.locator('#seek').evaluate((el,p)=>{el.value=p;el.dispatchEvent(new Event('input'))},value)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())))
  return page.evaluate(()=>window.pose)
 }
 const drag=async(dx,dy,button='left')=>{
  const {x,y,width,height}=await page.locator('figure canvas').boundingBox()
  await page.mouse.move(x+width/2,y+height/2)
  await page.mouse.down({button})
  await page.mouse.move(x+width/2+dx,y+height/2+dy,{steps:4})
  await page.mouse.up({button})
 }
 const delayFrames=count=>page.evaluate(count=>new Promise(resolve=>{
  const tick=()=>count--?requestAnimationFrame(tick):resolve()
  tick()
 }),count)
 async function inspect(selector,sound,live,withBreaks=false){
  const anchor=page.locator(selector)
  await anchor.waitFor()
  const [download]=await Promise.all([page.waitForEvent('download'),anchor.click()])
  const input=new Input({source:new BlobSource(new Blob([readFileSync(await download.path())])),formats:[MP4,WEBM]})
  const video=await input.getPrimaryVideoTrack(),music=await input.getPrimaryAudioTrack()
  const format=await input.getFormat(),name=download.suggestedFilename()
  assert(name.endsWith(format===MP4?'.mp4':'.webm'))
  assert.equal(!!music,sound)
  if(music)assert((await music.computePacketStats()).packetCount>0)
  assert.equal(await video.getDisplayWidth(),live?480:540)
  assert.equal(await video.getDisplayHeight(),live?300:720)
  const stats=await video.computePacketStats()
  assert(stats.packetCount>=3)
  if(sound&&live&&existsSync('/usr/bin/ffmpeg')){
   // Decode the real audio stream. Two separate silent gaps are created by
   // pausing and then by turning the volume down to zero while filming.
   const raw=execFileSync('/usr/bin/ffmpeg',['-v','error','-i',await download.path(),'-vn','-ac','1','-ar','8000','-f','f32le','pipe:1'])
   let pattern=''
   for(let i=0;i+3200<raw.length;i+=3200){
    let square=0
    for(let j=i;j<i+3200;j+=4)square+=raw.readFloatLE(j)**2
    pattern+=Math.sqrt(square/800)>.0007?'1':'0'
   }
   console.log('解码音轨，每格 100 ms',pattern)
   assert.match(pattern,withBreaks?/1{2,}0{3,}1{2,}0{3,}1{2,}/:/1{2,}/)
  }
  const duration=await video.computeDuration()
  input.dispose()
  const pixels=await anchor.evaluate(async(a,duration)=>{
   const video=document.createElement('video')
   video.src=a.href;video.muted=true
   const wait=event=>new Promise((resolve,reject)=>{
    video.addEventListener(event,resolve,{once:true})
    video.onerror=()=>reject(Error('Unable to decode '+video.error.message))
   })
   await wait('loadeddata')
   const c=document.createElement('canvas').getContext('2d')
   const read=async time=>{
    const ready=wait('seeked')
    video.currentTime=time
    await ready
    c.drawImage(video,0,0)
    return Array.from(c.getImageData(10,10,1,1).data)
   }
   return [await read(duration*.08),await read(duration*.88)]
  },duration)
  console.log(name,sound?'配乐':'静音',stats.packetCount,'frames',stats.averagePacketRate.toFixed(2),'fps',pixels)
  assert(pixels[1][1]-pixels[0][1]>100)
  assert(Math.abs(pixels[1][0]-pixels[0][0])>40)
 }
 await click('open')
 assert.equal((await seek(0)).angle,24)
 await drag(86,35)
 await drag(30,26,'right')
 await page.mouse.wheel(0,-120)
 await delayFrames(4)
 const custom=(await seek(0)).shot
 assert(custom.yaw<15&&custom.tilt>16&&custom.zoom>1&&custom.x!==0)
 await change('motion','loop')
 const last=(await seek(1)).shot
 assert(Math.abs(last.yaw-custom.yaw-360)<1e-5)
 assert.equal(last.tilt,custom.tilt)
 assert.equal(last.x,custom.x)
 const here=await seek(.25)
 await change('motion','still')
 assert.equal((await seek(0)).angle,here.angle)
 await change('motion','loop')
 assert(Math.abs((await seek(0)).angle-here.angle)<1e-5)
 await change('motion','still')
 await click('resetView')
 await click('rigToggle')
 const start=(await seek(0)).shot
 assert(start.free)
 await click('markIn')
 await drag(148,15)
 await page.keyboard.down('w');await page.keyboard.down('e')
 await delayFrames(6)
 await page.keyboard.up('w');await page.keyboard.up('e')
 await click('markOut')
 assert.equal(await page.inputValue('[name=motion]'),'path')
 assert.deepEqual((await seek(0)).shot,start)
 const end=(await seek(1)).shot
 assert(start.y!==end.y&&start.z!==end.z&&start.yaw!==end.yaw)
 const mid=(await seek(.5)).shot
 assert(Math.abs(mid.x-(start.x+end.x)/2)<1e-6)
 await change('seasonMode','range')
 await change('seasonFrom','spring')
 await change('seasonTo','winter')
 await change('sun','day')
 assert.equal((await seek(.5)).season.mix,.5)
 await click('record')
 await page.locator('#stop').waitFor({state:'hidden'})
 assert.match(await page.locator('#status').textContent(),/成片/)
 await inspect('#takeDownload',false,false)
 await seek(0)
 await page.fill('[name=duration]','30')
 await click('trace')
 await page.locator('#status').filter({hasText:'记下运镜'}).waitFor()
 await drag(64,9)
 await page.keyboard.down('w');await delayFrames(15);await page.keyboard.up('w')
 await click('stop')
 await page.locator('#status').filter({hasText:'运镜已记下'}).waitFor()
 const first=(await seek(0)).shot,final=(await seek(1)).shot
 assert(first.free&&first.z!==final.z&&first.yaw!==final.yaw)
 console.log('拖动、平移、滚轮、持续环绕、自由机位、W/E、设起终点和记下运镜通过')
 await change('song','music.leaves')
 await click('live')
 const liveSong=page.locator('#liveSong')
 const setVolume=async n=>{
  await page.locator('#liveVolume').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},n)
  assert.equal(await page.locator('#level').textContent(),n+'%')
 }
 const playing=()=>page.locator('#listen[aria-pressed=true]').waitFor()
 assert.equal(await liveSong.inputValue(),'music.leaves')
 await click('listen')
 await playing()
 await click('listen')
 assert.equal(await page.locator('#listen').getAttribute('aria-pressed'),'false')
 await liveSong.selectOption('music.brook')
 await playing()
 await liveSong.selectOption('music.leaves')
 await playing()
 await setVolume(85)
 await page.check('#liveTake #manual')
 await click('start')
 const running=()=>page.locator('#liveTake #info').filter({hasText:/● 实录/}).waitFor()
 const finish=async()=>{
  await page.click('#liveTake #stop')
  await page.locator('#liveTake #info').filter({hasText:'成片'}).waitFor()
 }
 await running()
 await playing()
 assert(await liveSong.isDisabled())
 await page.waitForTimeout(750)
 await click('listen')
 await page.waitForTimeout(780)
 await page.evaluate(()=>window.winter=true)
 await click('listen')
 await page.waitForTimeout(800)
 await setVolume(0)
 await page.waitForTimeout(850)
 await setVolume(55)
 await page.waitForTimeout(760)
 await finish()
 await inspect('#liveTake #download',true,true,true)
 await liveSong.selectOption('')
 assert(await page.locator('#listen').isDisabled())
 await page.evaluate(()=>window.winter=false)
 await click('start')
 await running()
 await page.waitForTimeout(420)
 await page.evaluate(()=>window.winter=true)
 await page.waitForTimeout(540)
 await finish()
 await inspect('#liveTake #download',false,true)
 // Open a user-selected track, replace it and verify the recorded file.
 // Reuse project music as local files. No track bytes leave the browser.
 await page.evaluate(()=>{
  const create=URL.createObjectURL,revoke=URL.revokeObjectURL
  window.audioFiles=new Set()
  URL.createObjectURL=file=>{
   const url=create(file)
   if(file instanceof File)audioFiles.add(url)
   return url
  }
  URL.revokeObjectURL=url=>{audioFiles.delete(url);revoke(url)}
 })
 const choose=async files=>{
  const [dialog]=await Promise.all([page.waitForEvent('filechooser'),liveSong.selectOption('choose')])
  await dialog.setFiles(files)
 }
 await choose([])
 assert.equal(await liveSong.inputValue(),'')
 await choose('library/music/brook.mp3')
 await playing()
 await choose('library/music/leaves.mp3')
 await playing()
 assert.equal(await liveSong.locator('option:checked').textContent(),'leaves.mp3')
 assert.equal(await page.evaluate(()=>audioFiles.size),1)
 await page.evaluate(()=>window.winter=false)
 await click('start')
 await running()
 await page.waitForTimeout(520)
 await page.evaluate(()=>window.winter=true)
 await page.waitForTimeout(610)
 await finish()
 await inspect('#liveTake #download',true,true)
 await click('cancel')
 assert.equal(await page.evaluate(()=>audioFiles.size),0)
 assert.deepEqual(await page.evaluate(()=>window.log),['restored',true,'finished','finished','finished',false])
 console.log('本机音乐选择、取消、替换、录制、下载和释放通过')
 await click('open')
 await click('live')
 await click('start')
 await page.locator('#liveTake #info').filter({hasText:/● 实录/}).waitFor()
 await click('cancel')
 await delayFrames(4)
 assert.equal(await page.locator('#liveTake').count(),0)
 assert.equal(await page.evaluate(()=>window.log.filter(x=>x==='finished').length),4)
 assert.deepEqual(errors,[])
 assert.deepEqual(requests,['https://grove.invalid/',...['leaves','brook','leaves'].map(id=>'https://grove.invalid/library/music/'+id+'.mp3')])
 console.log('场景实录跟随真实画布，手动停止、配乐、取消和事件清理通过')
}finally{await browser.close()}
