// Exercise the bundled HTML, including the delayed parameter rebuild and navigation.
import {strict as assert} from 'node:assert'
import {createRequire} from 'node:module'
import {readFileSync,existsSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
async function check(embedded){
 const p=await browser.newPage({offline:true,viewport:{width:998,height:700}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 const url='http://gallery.invalid/'
 const html=readFileSync('index.html','utf8')
 if(embedded){
  // Reproduce the conflicting base URL that makes pushState throw on about:blank.
  await p.setContent(html.replace('<head>','<head><base href="https://embed.invalid/app">'))
 }else{
  await p.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await p.goto(url)
 }
 await p.evaluate(()=>{
  window.uploads=0
  const proto=WebGL2RenderingContext.prototype,upload=proto.bufferData
  proto.bufferData=function(...args){window.uploads++;return upload.apply(this,args)}
 })
 const click=s=>p.locator(s).first().click()
 assert.equal(await p.locator('h1').textContent(),'微缩场景集')
 await click('nav a[href="#assets/tree"]')
 async function open(id){
  await click('#entries a[href="#asset/'+id+'"]')
  await p.waitForSelector('#inspect[open] .loading[hidden]',{state:'attached'})
  assert.equal(await p.locator('.ids code').textContent(),id)
  assert.equal(await p.locator('[data-cmd=turn].on').count(),0)
  assert.ok(await p.evaluate(()=>{
   const el=document.querySelector('.preview canvas')
   window.firstCanvas??=el
   return el===window.firstCanvas&&el.style.opacity==='1'&&!el.getContext('webgl2').isContextLost()
  }))
  console.log(id)
 }
 const closed=()=>p.waitForFunction(()=>!document.querySelector('dialog[open]')&&!location.hash.startsWith('#asset/'))
 await click('[data-cmd="filter:针叶树"]')
 await open('tree.pine')
 await click('[data-cmd=turn]')
 const [seed,uploads]=await p.evaluate(()=>[document.querySelector('#seed').value,window.uploads])
 await click('#random')
 await p.waitForFunction(n=>window.uploads>n,uploads)
 assert.notEqual(await p.inputValue('#seed'),seed)
 await click('#inspect .close')
 await closed()
 assert.equal(await p.locator('[href="#asset/tree.apple"]').count(),0,'lost subcategory')
 await open('tree.spruce')
 const {x,y}=await p.locator('.preview canvas').boundingBox()
 await p.mouse.move(x+120,y+90)
 await p.mouse.down()
 await p.mouse.move(x+195,y+140)
 await p.mouse.up()
 // Close before the debounce fires, even on slow machines.
 await p.evaluate(()=>{
  for(let i=0;i<5;i++)document.querySelector('#random').click()
  document.querySelector('#inspect .close').click()
 })
 await closed()
 await open('tree.fir')
 await p.keyboard.press('Escape')
 await closed()
 await click('.sources [value=cc0]')
 for(const id of ['camp.barrow','camp.logs','camp.pail','camp.barrel']){
  await open(id)
  await click('[data-cmd=turn]')
  if(embedded)await click('#inspect .close')
  else await p.goBack()
  await closed()
 }
 await click('.sources [value=cc0]')
 await open('tree.apple')
 assert.deepEqual(errors,[])
 if(embedded)assert.equal(p.url(),'about:blank')
 else assert.equal(p.url(),url+'#asset/tree.apple')
 await p.close()
 console.log('Preview navigation passed',embedded?'embedded':'standalone')
}
try{
 await check(true)
 await check(false)
}finally{await browser.close()}
