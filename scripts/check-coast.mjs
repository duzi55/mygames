// Run after npm run build. Pass --offline after npm run build:offline -- coast.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'
import {routeDist} from './serve-dist.mjs'

const offline=process.argv.includes('--offline')
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const errors=[]
 const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:390,height:720}})
 page.setDefaultTimeout(120000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,620))})
 page.on('request',r=>{if(r.url().endsWith('.mp3'))errors.push('unexpected audio')})
 const base='http://gallery.invalid/'
 if(offline){
  const html=readFileSync(process.env.COAST_FILE||'dist-offline/scenes/coast.html','utf8')
  await page.setContent(html,{waitUntil:'domcontentloaded'})
 }else{
  await routeDist(page,base)
  await page.goto(base+'scenes/coast.html',{waitUntil:'domcontentloaded'})
 }
 await page.waitForFunction(()=>document.body.matches('.walking')&&document.title==='长风海岸')
 await page.locator('#pause').evaluate(b=>b.click())
 assert(!await page.locator('#player').isVisible())
 const progress=()=>page.locator('#distance').evaluate(bar=>Number(bar.value))
 const seek=t=>page.locator('#distance').evaluate((bar,t)=>{
  bar.value=t
  bar.dispatchEvent(new Event('input'))
 },t)
 const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
 const shot=async name=>{
  await frame()
  const dir=process.env.COAST_DIR
  const png=await page.screenshot({path:dir&&dir+'/'+name+'.png'})
  assert(png.length>14000,name+' failed to draw')
  return png
 }
 assert.equal(await progress(),0)
 const from=await shot('lookout')
 await page.keyboard.press('w')
 await frame()
 assert.equal(await progress(),25)
 await page.keyboard.press('s')
 await frame()
 assert.equal(await progress(),0)
 await seek(988)
 assert(!from.equals(await shot('shore')))
 await page.tap('#freeCamera')
 await page.locator('body.flying').waitFor({state:'attached'})
 const pad=await page.locator('#flightPad').boundingBox()
 assert(pad?.width>0)
 await page.keyboard.press('Escape')
 assert.equal(await progress(),988)
 await page.setViewportSize({width:720,height:448})
 await seek(1000)
 await page.keyboard.press('h')
 const shore=await shot('tide')
 await page.keyboard.press('ArrowRight')
 assert(!shore.equals(await shot('turn')))
 assert.deepEqual(errors,[])
 console.log('Walk, return, mobile and landscape UI passed',offline?'offline':'web')
 if(!offline)await componentTests(page)
 if(process.argv.includes('--bench'))await benchmark(page)
 assert.deepEqual(errors,[])
}finally{await browser.close()}

async function componentTests(page){
 await page.goto('about:blank')
 const bundle=await build({...options,stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {createAsset} from './library/create.js'
  import {light,setHour,setSunDirection} from './src/lighting/light.js'
  import {treeShadows} from './src/lighting/shadows.js'
  import {shoreZ} from './src/environment/coast.js'
  import {height,trail,floorY,metresPerUnit} from './src/scenes/coast/index.js'
  const scene=new T.Scene()
  const renderer=new T.WebGLRenderer({antialias:true})
  const look=new T.PerspectiveCamera(42,1.6,.045,1520)
  const sample=new T.OrthographicCamera(-4,4,2.5,-2.5,.01,100)
  sample.position.set(-2.9,4,5.8)
  sample.lookAt(0,0,0)
  setHour(9)
  light.enabledForest.value=1
  const gl=renderer.getContext()
  const draw=(cam=look)=>{
   renderer.render(scene,cam)
   const p=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
   gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,p)
   return p
  }
  const diff=(a,b)=>{
   let value=0
   for(let i=0;i<a.length;i++)value+=Math.abs(a[i]-b[i])
   return value/a.length
  }
  function stats(){
   const {calls,triangles}=renderer.info.render
   return {calls,triangles,...renderer.info.memory}
  }
  function at(z){
   look.position.set(0,.43,z)
   look.lookAt(0,.025,z-2)
  }
  const require=(ok,msg)=>{if(!ok)throw Error(msg)}
  window.verify=async()=>{
   const sea=await createAsset('nature.coast',{speed:1.25},{shore:()=>0,height:(x,z)=>z*.07})
   renderer.setSize(320,200)
   scene.add(sea.root)
   const tiles=sea.root.children.filter(m=>m.name!=='beach')
   const land=sea.root.getObjectByName('beach')
   require(land.geometry.attributes.inland.array.at(-1)===1.25,'unexpected inland geometry')
   require(tiles.every(m=>m.name==='offshore'),'detail loaded before approach')
   require(sea.root.position.length()===0&&sea.content.position.length()===0,'waterline moved')
   const mark=z=>{at(z);sea.update(2,look)}
   const costs=[],disposed=new Set()
   for(let i=0;i<=200;i++){
    const z=32-31.8*i/200
    at(z)
    const start=performance.now()
    sea.update(2,look)
    costs.push(performance.now()-start)
    for(const m of tiles)if(!disposed.has(m.geometry)){
     const g=m.geometry
     disposed.add(g)
     g.addEventListener('dispose',()=>disposed.delete(g))
    }
    require(disposed.size===tiles.length,'stale geometry after a change of detail')
    require(Number.isFinite(floorY(trail(z),z)),'route out of bounds')
   }
   require(tiles.some(m=>m.name==='surf'),'no fine surf')
   require(tiles[0].material.uniforms.tideTime.value===2.5,'incorrect speed')
   const seam=[]
   // At one eye position in each hysteresis interval both geometries are
   // possible. Compare the two actual frames, with time and light frozen.
   for(const z of [19.62,10.24]){
    mark(32);mark(z)
    const coarse=draw()
    const before=tiles.map(m=>m.name).join()
    mark(.25);mark(z)
    require(tiles.map(m=>m.name).join()!==before,'did not exercise a transition')
    seam.push(diff(coarse,draw()))
   }
   mark(32);draw()
   const far=stats()
   require(tiles.every(m=>m.name==='offshore'),'detail not released')
   mark(.68);draw()
   const close=stats()
   require(close.triangles>far.triangles,'no change in detail')
   const coast=draw()
   sea.update(3,look)
   const motion=diff(coast,draw())
   require(motion>1,'motion is missing')
   sea.update(2,look)
   require(diff(coast,draw())<.1,'time is not repeatable')
   // Translate, rotate and scale the host. The same local camera must
   // bring in the same sectors, even under a camera rig.
   const near=tiles.map(m=>m.name)
   const rig=new T.Group()
   rig.position.set(30,3,-60)
   rig.rotation.y=1.13
   rig.scale.setScalar(4)
   scene.add(rig)
   rig.add(look,sea.root)
   sea.update(2,look)
   require(tiles.every((m,i)=>m.name===near[i]),'incorrect local LOD')
   rig.remove(look,sea.root)
   scene.remove(rig)
   scene.add(sea.root)
   look.updateMatrixWorld()
   require(Math.abs(height(0,shoreZ(0)))<.0001&&metresPerUnit===4,'height datum')
   const aim=cam=>{
    const first=new Map()
    scene.traverse(m=>{if(m.geometry)first.set(m,m.geometry)})
    const frames=[[1,.72,.09],[-1,.72,.09],[.09,.72,1],[.09,.72,-1],[0,1,0]].map(dir=>{
     setSunDirection(new T.Vector3(...dir))
     return draw(cam)
    })
    setSunDirection()
    require(first.size>0&&[...first].every(([m,g])=>m.geometry===g&&m.parent),'sun rebuilt geometry')
    let min=Infinity
    for(let i=1;i<frames.length;i++)for(let j=0;j<i;j++)min=Math.min(min,diff(frames[i],frames[j]))
    return min
   }
   const sun=aim(look)
   // Supply a shadow caster to the depth pass only. It must darken the
   // receiver, then leave it unchanged when it moves out of the bay.
   const shadows=treeShadows(renderer)
   const caster=new T.Mesh(new T.BoxGeometry(2,.1,2),new T.MeshBasicMaterial())
   caster.userData.solidOccluder=true
   caster.position.set(0,1.3,-1.6)
   setSunDirection(new T.Vector3(0,1,0))
   const open=draw()
   shadows.attach(caster,12)
   shadows.update()
   const shade=diff(open,draw())
   require(shade>1,'missing cast shadow')
   caster.position.x=18
   shadows.update()
   require(diff(open,draw())<.1,'stale shadow')
   shadows.dispose()
   caster.geometry.dispose()
   caster.material.dispose()
   setSunDirection()
   setHour(21)
   require(diff(coast,draw())>9,'night did not change')
   setHour(9)
   sea.dispose()
   require(disposed.size===0,'sector not disposed')
   const bare=await createAsset('nature.coast',{speed:0,swell:.25},{sand:false,shore:x=>.24*Math.sin(x*.7)})
   require(!bare.root.getObjectByName('beach'),'host beach was overwritten')
   bare.update(7,look)
   require(bare.root.children[0].material.uniforms.tideTime.value===0,'paused tide')
   bare.dispose()
   const tiny=await createAsset('nature.coast',{swell:1.5},{preview:true})
   scene.add(tiny.root)
   tiny.update(.6,sample)
   const preview=aim(sample)
   const still=draw(sample)
   tiny.recipe.params.speed=0
   tiny.update(3,sample)
   require(diff(still,draw(sample))<.1,'paused preview jumped')
   tiny.recipe.params.swell=.25
   tiny.update(3,sample)
   require(diff(still,draw(sample))>.5,'preview ignored swell')
   tiny.dispose()
   renderer.setSize(80,50)
   const mem=[]
   for(let i=0;i<20;i++){
    const model=await createAsset('nature.coast',{seed:11+i})
    scene.add(model.root)
    for(const z of [32,12,.68,32]){
     at(z);model.update(2,look);renderer.render(scene,look)
    }
    model.dispose()
    mem.push([renderer.info.memory.geometries,renderer.info.memory.textures])
   }
   costs.sort((a,b)=>a-b)
   renderer.dispose()
   return {far,close,seam,motion,sun,preview,shade,mem,p95:costs[Math.floor(costs.length*.95)],peak:costs.at(-1)}
  }
 `}})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const {mem,...result}=await page.evaluate(()=>window.verify())
 console.log('Water',result,'released',mem.at(-1))
 assert(result.seam.every(change=>change<1),'LOD seam visible')
 assert(result.sun>.02&&result.preview>.02,'sunlight did not move')
 assert(mem.every(([g,t])=>g===0&&t===0),'GPU resource leak')
}

// Optional full-frame measurement. Measure the normal game render path,
// including camera, waves, sand and sky, with no hooks in production.
async function benchmark(page){
 const bundle=await build({...options,stdin:{resolveDir:process.cwd()+'/src/core',
  contents:readFileSync('src/core/main.js','utf8')+`
   const pixel=new Uint8Array(4)
   window.measure=value=>{
    const start=performance.now()
    $('distance').value=value
    $('distance').oninput()
    render(last+1000/30)
    const submitted=performance.now()
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    const {calls,triangles}=renderer.info.render
    return {value,submit:submitted-start,frame:performance.now()-start,calls,triangles}
   }
  `}})
 await page.goto('about:blank')
 await page.setViewportSize({width:800,height:500})
 await page.setContent(renderSceneHTML({preset:'coast'}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const sample=value=>page.evaluate(x=>window.measure(x),value)
 for(const value of [0,1000,0])await sample(value)
 const data=[]
 for(const value of [0,100,200,300,400,460,490,530,590,640,690,740,790,830,870,910,945,970,990,1000]){
  data.push(await sample(value))
 }
 const times=k=>{
  const a=data.map(row=>row[k]).sort((x,y)=>x-y)
  return {median:(a[9]+a[10])/2,p95:a[18],peak:a[19]}
 }
 console.log('Coast 800x500',data.filter(r=>[0,640,945,1000].includes(r.value)))
 console.log('Submit (ms)',times('submit'),'Including readback (ms)',times('frame'))
}
