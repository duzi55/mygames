// Exercise the real gallery and iframe, with no production view counts.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {options} from './options.mjs'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {renderSceneHTML} from './scene-template.mjs'

const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({viewport:{width:360,height:640}})
 page.setDefaultTimeout(120000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
 page.on('request',r=>{if(r.url().endsWith('.mp3'))errors.push('unexpected soundtrack')})
 // Project a ruler at the reference hiker's station, without adding a mesh.
 const ruler=await build({...options,stdin:{resolveDir:process.cwd(),contents:`
  import {pathCamera,trail,floorY,metresPerUnit} from './src/scenes/giants/index.js'
  import {giantPlan} from './library/scenes.js'
  import {OrthographicCamera,Vector3} from 'three'
  const walk=pathCamera(()=>{},new OrthographicCamera())
  walk.open(true)
  const eye=walk.update(.016)
  const z=eye.position.z-9.3,x=trail(z),y=floorY(x,z)
  const base=new Vector3(x,y,z).project(eye)
  const top=new Vector3(x,y+1.7/metresPerUnit,z).project(eye)
  const trunks=giantPlan().slice(0,4).map(({x,z,params})=>{
   const p=new Vector3(x,floorY(x,z)+1.7/metresPerUnit,z)
   const center=p.clone().project(eye)
   p.x+=params.girth
   return {centerX:(center.x+1)/2,width:p.project(eye).x-center.x}
  })
  window.scaleCheck={trunks,height:(top.y-base.y)/2,left:.5+.5*base.x,foot:.5-.5*base.y}
 `}})
 await page.setContent(renderSceneHTML())
 await page.addScriptTag({content:ruler.outputFiles[0].text})
 const scale=await page.evaluate(()=>window.scaleCheck)
 console.log('Reference scale',scale)
 assert(Math.abs(scale.height-.073)<.002&&Math.abs(scale.left-.36)<.02&&Math.abs(scale.foot-.90)<.025)
 const [left,inner,right,rear]=scale.trunks
 assert(Math.abs(left.centerX-.18)<.025&&Math.abs(right.centerX-.70)<.025)
 assert(left.width>.16&&right.width>.10&&left.width>inner.width*3&&right.width>rear.width*2)
 const offline=process.argv.includes('--offline')
 const base='https://gallery.invalid/mygames/'
 if(offline)await page.route(base,route=>route.fulfill({path:'dist-offline/index.html'}))
 else await page.route('**/*',route=>{
  const url=route.request().url()
  assert(url.startsWith(base))
  const file=url.slice(base.length).split('?')[0]||'index.html'
  assert(!file.includes('..'))
  return route.fulfill({path:'dist/'+file})
 })
 await page.goto(base)
 await page.locator('a[href="#scene/giants"]').first().click()
 const frame=page.frameLocator('#world iframe')
 await frame.locator('body.giants.walking').waitFor({state:'attached'})
 await frame.locator('#pause').evaluate(b=>b.onclick())
 console.log('Ready')
 await page.locator('#world .grove-loading').waitFor({state:'hidden'})
 assert(!await frame.locator('#player').isVisible())
 await frame.locator('#wind').evaluate(s=>{s.value=0;s.dispatchEvent(new Event('input'))})
 await frame.locator('#hideUI').click()
 await page.locator('#world.photo').waitFor()
 const shot=async name=>{
  const png=await page.screenshot({path:process.env.GIANT_DIR&&resolve(process.env.GIANT_DIR,name+'.png')})
  assert(png.length>14000)
  return png
 }
 const first=await shot('portrait')
 await page.keyboard.press('w')
 await frame.locator('#distance').evaluate(s=>new Promise(done=>{
  function check(){if(+s.value>0)done();else requestAnimationFrame(check)}
  check()
 }))
 assert(!first.equals(await shot('step')))
 await page.keyboard.press('h')
 await frame.locator('#distance').evaluate(s=>{s.value=0;s.dispatchEvent(new Event('input'))})
 await frame.locator('#freeCamera').click()
 await frame.locator('body.flying').waitFor({state:'attached'})
 const free=await shot('free')
 await page.keyboard.down('d')
 await frame.locator('#view').evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
 await page.keyboard.up('d')
 await page.mouse.move(148,279)
 await page.mouse.down()
 await page.mouse.move(184,315)
 await page.mouse.up()
 assert(!free.equals(await shot('strafe')))
 await page.keyboard.press('Escape')
 await frame.locator('body:not(.flying).walking').waitFor({state:'attached'})
 assert.equal(await frame.locator('#distance').inputValue(),'0')
 await frame.locator('#weatherToggle').click()
 await frame.locator('#editLight').click()
 const field=await frame.locator('.sun-field').boundingBox()
 const samples=new Set()
 for(const [name,x,y] of [['left',.07,.5],['right',.93,.5],['front',.5,.93],['back',.5,.07],['top',.5,.5]]){
  const orb=await frame.locator('.orb').boundingBox()
  await page.mouse.move(orb.x+orb.width/2,orb.y+orb.height/2)
  await page.mouse.down()
  await page.mouse.move(field.x+field.width*x,field.y+field.height*y)
  await page.mouse.up()
  assert.equal(await frame.locator('#time').textContent(),'09:00')
  const png=await page.screenshot({style:'.interface{visibility:hidden}',path:process.env.GIANT_DIR&&resolve(process.env.GIANT_DIR,name+'.png')})
  samples.add(png.toString('base64'))
  console.log(name,png.length)
 }
 assert.equal(samples.size,5)
 assert.deepEqual(errors,[])
 console.log('Giant pines gallery passed',offline?'offline':'Pages')
}finally{await browser.close()}
