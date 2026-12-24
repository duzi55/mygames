// Simulate the Pages subpath without a running server or network access.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const base='https://gallery.invalid/mygames/'
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.setDefaultTimeout(90000)
 const errors=[],files=new Map()
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 await page.route('**/*',route=>{
  const url=route.request().url()
  const path=url.slice(base.length).split('?')[0]||'index.html'
  if(!url.startsWith(base)||path.includes('..')||!existsSync('dist/'+path)){
   errors.push('Unexpected request '+url);return route.abort()
  }
  files.set(path,readFileSync('dist/'+path))
  return route.fulfill({path:'dist/'+path})
 })
 await page.goto(base)
 await page.waitForSelector('#entries .landscape')
 await page.waitForLoadState('networkidle')
 assert.equal(await page.locator('h1').textContent(),'微缩场景集')
 assert.equal(await page.locator('nav [aria-current]').getAttribute('href'),'#scenes')
 const cards=await page.locator('#entries .hit').evaluateAll(links=>links.map(a=>a.hash.split('/')[1]))
 assert(cards.includes('shrine')&&cards.includes('camp')&&cards.includes('forest'))
 let raw=0,gzip=0,code=0
 for(const [path,body] of files){
  assert(!path.endsWith('.mp3')&&!path.startsWith('scene.html'))
  if(path.startsWith('library/thumbs/'))assert(cards.includes(path.split('/').pop().slice(0,-5)))
  const script=/\.(js|html)$/.test(path)
  if(script)code+=body.length
  raw+=body.length
  gzip+=script?gzipSync(body).length:body.length
 }
 console.log('Home',{requests:files.size,raw,gzip,code,cards})
 assert(code<150000,'Initial HTML and JavaScript should not include 3D or inline media')
 assert.deepEqual(errors,[])
 if(process.env.HOME_SHOT)await page.screenshot({path:process.env.HOME_SHOT})
 await page.setViewportSize({width:680,height:480})
 // Withhold just the shrine module. The progress UI must stay usable until
 // the chosen module arrives, even if the common renderer is already cached.
 let release
 const hold=new Promise(resolve=>{release=resolve})
 await page.route('**/js/shrine-*.js',async route=>{await hold;await route.fallback()})
 await page.locator('[href="#scene/shrine"]').first().click()
 const progress=page.locator('#world [role=progressbar]')
 await progress.waitFor()
 await page.waitForFunction(()=>Number(document.querySelector('[role=progressbar]').getAttribute('aria-valuenow'))>5)
 assert.equal(await page.locator('.gl-label').textContent(),'四季山门')
 assert(Number(await progress.getAttribute('aria-valuenow'))<100)
 if(process.env.LOADING_SHOT)await page.screenshot({path:process.env.LOADING_SHOT})
 release()
 await progress.waitFor({state:'hidden'})
 assert.equal(await progress.getAttribute('aria-valuenow'),'100')
 const requested=()=>[...files.keys()].filter(f=>cards.some(id=>f.startsWith('js/'+id+'-')))
 assert.equal(requested().length,1)
 assert(requested()[0].startsWith('js/shrine-'))
 assert(![...files.keys()].some(path=>path.endsWith('.mp3')&&!path.endsWith('/steps.mp3')))
 const frame=page.frameLocator('#world iframe')
 await frame.locator('#music').waitFor()
 await frame.locator('#mode option[value="shrine"]:checked').waitFor({state:'attached'})
 assert.equal(await frame.locator('#mode').inputValue(),'shrine')
 console.log('Scene ready')
 assert(files.has('scene.html'))
 await page.locator('.worldbar [data-cmd=close]').click()
 await page.waitForSelector('#world iframe',{state:'detached'})
 await page.locator('nav [href="#assets/tree"]').click()
 await page.locator('#entries [href="#asset/tree.pine"]').click()
 await page.waitForSelector('#inspect[open] .loading[hidden]',{state:'attached'})
 await page.locator('#inspect .close').click()
 await page.locator('aside [href="#assets/music"]').click()
 await page.locator('#entries .hit').first().click()
 await page.waitForFunction(()=>document.querySelector('#inspect audio')?.readyState>0)
 assert([...files.keys()].some(file=>file.endsWith('.mp3')))
 await page.locator('#inspect .close').click()
 await page.locator('.brand').click()
 await page.locator('nav [href="#scenes"][aria-current]').waitFor()
 assert.deepEqual(errors,[])
 console.log('Web scene, preview, music and home navigation passed')
}finally{await browser.close()}
