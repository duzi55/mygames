// Follow the gallery route through the real seasonal scene and its exported
// offline player. Small swatches in check-record-controls.mjs test encoding.
import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {routeDist} from './serve-dist.mjs'
const base='https://gallery.invalid/mygames/'
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
const errors=[]
const marker=/<script id="groveTake" type="application\/json">([^<]+)<\/script>/
async function seek(frame,p){
 await frame.locator('#seek').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input'))},p)
 await frame.locator('#seek').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())))
 return frame.locator('#size').textContent()
}
async function save(page,frame){
 const [download]=await Promise.all([page.waitForEvent('download'),frame.locator('#save').click()])
 return readFileSync(await download.path(),'utf8')
}
async function check(offline){
 const context=await browser.newContext({offline:true,viewport:{width:1360,height:880}})
 await context.addInitScript(()=>{
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])
   WebGL2RenderingContext.prototype[name]=()=>{}
 })
 const requests=[]
 const open=async()=>{
  const page=await context.newPage()
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
  return page
 }
 const page=await open()
 if(offline)await page.setContent(readFileSync('dist-offline/index.html','utf8'))
 else{await routeDist(page,base);await page.goto(base)}
 await page.click('nav a[href="#recorder"]')
 await page.click('[data-take="shrine"]')
 const editor=page.frameLocator('iframe[title="录制预览"]')
 await editor.locator('#rigToggle').waitFor()
 assert(await editor.locator('select[name=seasonMode]').isVisible())
 console.log(offline?'离线':'网页','季节选择器已出现')
 await editor.locator('select[name=seasonMode]').selectOption('year')
 await editor.locator('select[name=seasonFrom]').selectOption('spring')
 await editor.locator('select[name=sun]').selectOption('day')
 await editor.locator('select[name=size]').selectOption('540')
 for(const [t,name] of [[0,'春'],[.334,'夏'],[.667,'秋'],[1,'冬'],[0,'春']]){
  assert((await seek(editor,t)).endsWith(name))
 }
 console.log('四时拖动通过')
 await editor.locator('#rigToggle').click()
 await editor.locator('#markIn').click()
 const canvas=editor.locator('figure canvas')
 const b=await canvas.boundingBox()
 await page.mouse.move(b.x+b.width/2,b.y+b.height/2)
 await page.mouse.down()
 await page.mouse.move(b.x+b.width/2+48,b.y+b.height/2-26,{steps:2})
 await page.mouse.up()
 await page.keyboard.down('w')
 await canvas.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())))
 await page.keyboard.up('w')
 await editor.locator('#markOut').click()
 const html=await save(page,editor)
 console.log('已导出',html.length)
 const {settings}=JSON.parse(html.match(marker)[1])
 assert.equal(settings.motion,'path')
 assert.equal(settings.seasonMode,'year')
 const [first,last]=settings.track
 assert(first.free&&last.free&&first.yaw!==last.yaw&&first.z!==last.z)
 const mid=await seek(editor,.5)
 const replay=await open()
 await replay.setContent(html)
 assert.equal(await replay.inputValue('select[name=motion]'),'path')
 assert.equal(await replay.inputValue('select[name=seasonMode]'),'year')
 assert.equal(await seek(replay,.5),mid)
 const copy=JSON.parse((await save(replay,replay)).match(marker)[1])
 assert.deepEqual(copy.settings.track,settings.track)
 await replay.close()
 console.log(offline?'离线':'网页','通用录制器 → 四季山门 → 自由取景 → 导出再打开，机位和季节一致')
 await editor.locator('[name=song]').selectOption('music.leaves')
 await editor.locator('#live').click()
 const scene=page.frameLocator('iframe[title="四季山门"]')
 // Starting the second renderer can be slow on software-only CI workers.
 await scene.locator('#liveTake #start').waitFor({timeout:300000})
 console.log('已进入实录')
 assert(await page.locator('iframe[title="四季山门"]').evaluate(f=>f.grovePlayer.audio.muted))
 assert(await scene.locator('body.live-take').count())
 assert(!(await scene.locator('#captureScene').isVisible()))
 // The light and season controls must remain clickable next to the audio bar.
 for(const width of [390,880]){
  await page.setViewportSize({width,height:850})
  await scene.locator('#weatherToggle').click()
  const bounds=await scene.locator('#liveTake').evaluate(el=>{
   const toolbar=el.shadowRoot.querySelector('section').getBoundingClientRect()
   const panel=document.querySelector('#weatherPanel').getBoundingClientRect()
   return {right:toolbar.right,left:panel.left,slider:document.querySelector('#hour').clientWidth}
  })
  assert(bounds.right<=bounds.left&&bounds.slider>40,JSON.stringify({width,bounds}))
  await scene.locator('#weatherToggle').click()
  await scene.locator('#seasons [value=summer]').check()
 }
 await page.setViewportSize({width:1360,height:880})
 assert.equal(await scene.locator('#liveSong').inputValue(),'music.leaves')
 await scene.locator('#listen').click()
 await scene.locator('#listen[aria-pressed=true]').waitFor()
 await scene.locator('#liveVolume').evaluate(el=>{el.value=55;el.dispatchEvent(new Event('input'))})
 assert.equal(await scene.locator('#level').textContent(),'55%')
 await scene.locator('#listen').click()
 assert.equal(await scene.locator('#listen').getAttribute('aria-pressed'),'false')
 console.log('实录继承已选配乐，试听、音量、暂停与原声静音均通过')
 const [picker]=await Promise.all([page.waitForEvent('filechooser'),scene.locator('#liveSong').selectOption('choose')])
 await picker.setFiles('library/music/brook.mp3')
 await scene.locator('#listen[aria-pressed=true]').waitFor()
 assert.equal(await scene.locator('#liveSong option:checked').textContent(),'brook.mp3')
 await scene.locator('#listen').click()
 console.log('实录工具栏选择本机 MP3 通过')
 await scene.locator('#seasons [value=winter]').check()
 assert(await scene.locator('body.flying').count())
 await scene.locator('#view').focus()
 await page.keyboard.press('h')
 assert(await scene.locator('body.clean').count())
 const cursor=await scene.locator('#view').evaluate(el=>getComputedStyle(el).cursor)
 assert.match(cursor,/data:image\/svg\+xml/)
 assert.match(cursor,/%2315382f/)
 assert.match(cursor,/%23fffef7/)
 const resolved=await scene.locator('#view').evaluate(async el=>{
  const encoded=getComputedStyle(el).cursor.split('"')[1]
  const img=new Image()
  img.src=encoded
  await img.decode()
  const ctx=document.createElement('canvas').getContext('2d')
  ctx.drawImage(img,0,0)
  const data=ctx.getImageData(0,0,img.width,img.height).data
  let dark=0,light=0
  for(let i=0;i<data.length;i+=4){
   if(data[i+3]<245)continue
   if(data[i]<50)dark++
   if(data[i]>225)light++
  }
  return {dark,light}
 })
 assert(resolved.dark>10&&resolved.light>10)
 await page.keyboard.press('h')
 await scene.locator('#liveTake #cancel').click()
 assert(await page.locator('iframe[title="四季山门"]').evaluate(f=>!f.grovePlayer.audio.muted))
 await scene.locator('#captureScene').click()
 assert.equal(await scene.locator('#rigToggle').getAttribute('aria-pressed'),'true')
 assert.equal(await scene.locator('[name=motion]').inputValue(),'still')
 assert.match(await seek(scene,0),/冬/)
 const landed=JSON.parse((await save(page,scene)).match(marker)[1]).settings.shot
 for(const key of ['x','y','z','yaw','tilt','zoom']){
  assert(Math.abs(landed[key]-(first[key]+last[key])/2)<1e-5,'live camera '+key)
 }
 console.log('从取景器到实录，位置、朝向和倍率均未跳变')
 await scene.locator('[name=seasonMode]').selectOption('cycle')
 await scene.locator('[name=seasonFrom]').selectOption('spring')
 assert.match(await seek(scene,1),/春/)
 await scene.locator('#close').click()
 assert(await scene.locator('#seasons [value=winter]').isChecked())
 await scene.locator('#music').click()
 await scene.locator('#songChoices [data-id="music.brook"]').click()
 await scene.locator('#loudness').evaluate(el=>{el.value=37;el.dispatchEvent(new Event('input'))})
 await scene.locator('#closeMusic').click()
 await scene.locator('#captureScene').click()
 assert.equal(await scene.locator('[name=song]').inputValue(),'music.brook')
 await scene.locator('#live').click()
 assert.equal(await scene.locator('#liveSong').inputValue(),'music.brook')
 assert.equal(await scene.locator('#level').textContent(),'37%')
 await scene.locator('#liveTake #cancel').click()
 const original=await page.locator('iframe[title="四季山门"]').evaluate(f=>{
  const a=f.grovePlayer.audio
  return [a.dataset.track,a.muted,a.paused,a.volume]
 })
 assert.deepEqual(original,['music.brook',false,false,.37])
 console.log('从场景播放器带入曲目和音量，结束实录还原原播放器')
 assert(await scene.locator('body.flying').count())
 assert.deepEqual(errors,[])
 assert(requests.every(url=>!offline&&url.startsWith(base)),requests.slice(-3).join(' '))
 await context.close()
 console.log('通过实录入口、手动换季、白底指针、自由视角、恢复和退出')
}
try{await check(false);await check(true)}finally{await browser.close()}
