// Compare the same three specimens, including the shared solar depth pass.
// This measures browser scheduling in the current environment, not GPU time.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {options} from './options.mjs'
import {levelPlugin} from './prepare-levels.mjs'
import {impostorPlugin} from './prepare-impostors.mjs'

const grove=process.argv.includes('--grove')
const source=`
 import * as T from 'three'
 import {createThumbnail} from './library/create.js'
 import {light,setHour,setSunDirection} from './src/lighting/light.js'
 import {treeShadows} from './src/lighting/shadows.js'
 import {clearScene} from './src/core/resources.js'
 import {scene,resetSeed} from './src/materials/batches.js'
 import {clock,wind} from './src/environment/wind.js'
 const canvas=document.createElement('canvas')
 document.body.append(canvas)
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.setSize(960,570);renderer.setClearColor(0xf7f6f0)
 const camera=TEST_GROVE?new T.PerspectiveCamera(48.75,16/9,.08,345):new T.OrthographicCamera(-6.4,6.4,3.8,-3.8,.01,100)
 camera.position.set(.3,5.5,23);camera.lookAt(0,2.81,0)
 const shadow=treeShadows(renderer)
 light.enabledForest.value=1;light.canvasHeight.value=570
 setHour(9)
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 let passes={}
 const draw=renderer.render.bind(renderer)
 renderer.render=(world,eye)=>{
  draw(world,eye)
  const {calls,triangles}=renderer.info.render
  passes[world===scene?'main':'shadow']={calls,triangles}
 }
 function render(a){
  passes={}
  setSunDirection({x:Math.sin(a),y:.84,z:Math.cos(a)})
  shadow.update()
  renderer.render(scene,camera)
 }
 function sync(){
  const gl=renderer.getContext()
  gl.readPixels(480,285,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
 }
 async function specimens(level){
  const ids=['tree.pine','tree.silver-birch','plant.hedgerow']
  const rows=await Promise.all(ids.map(id=>createThumbnail(id,level,{wind:0})))
  rows[0].root.position.set(-2,0,0);rows[1].root.position.set(2,0,-.2)
  rows[2].root.position.set(.16,0,1.61)
  for(const model of rows)scene.add(model.root)
  shadow.attach(scene,16)
 }
 window.place=async level=>{
  const t=performance.now()
  if(TEST_GROVE){
   // Render at half resolution, retaining the 1080p comparison's LOD cutoffs.
   const grove=await import('./src/scenes/grove/index.js')
   renderer.setSize(960,540);renderer.setClearColor(0xffffff,1)
   light.canvasHeight.value=1080
   wind.value=clock.value=0
   setHour(9);resetSeed()
   const field=grove.build()
   grove.frame(camera)
   shadow.attach(scene,field.shadowSpan)
   await field.still(camera,level)
  }else await specimens(level)
  render(-1);sync()
  const cold=performance.now()-t
  const first=passes
  render(-1);sync()
  if(passes.shadow)throw Error('Static light redrew shadow')
  return {level,cold,first,memory:{...renderer.info.memory}}
 }
 window.sweep=async ms=>{
  const times=[]
  const start=await frame()
  let last=start
  do{
   render((last-start)*.002)
   const now=await frame()
   times.push(now-last)
   last=now
  }while(last-start<ms)
  sync()
  const first=times[0]
  times.sort((a,b)=>a-b)
  return {first,frames:times.length,fps:1000*times.length/(last-start),p95:times[Math.ceil(times.length*.95)-1],
   max:times.at(-1),memory:{...renderer.info.memory},passes}
 }
 // Measure a new light direction through completed pixel readback. The
 // first animation timestamp alone can precede actual GPU completion.
 window.response=()=>{
  const start=performance.now()
  render(.83);sync()
  return performance.now()-start
 }
 window.release=()=>{
  shadow.attach(null);clearScene(scene);renderer.renderLists.dispose()
  return {...renderer.info.memory}
 }`
const only=grove?JSON.parse(readFileSync('library/manifest.json','utf8')).scenes.find(s=>s.id==='grove').refs:undefined
const plugins=[await levelPlugin({only})]
if(grove)plugins.push(await impostorPlugin({only}))
const bundle=await build({...options,plugins,define:{TEST_GROVE:String(grove)},stdin:{resolveDir:process.cwd(),contents:source}})
const executablePath=process.env.CHROME_BIN||['/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync)
const browser=await chromium.launch({executablePath,args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:960,height:570}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
 await page.setContent('<!doctype html><body style="margin:0"></body>')
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const data={browser:browser.version(),levels:[]}
 for(const level of grove?['auto','impostor']:['near','middle','far']){
  const info=await page.evaluate(level=>window.place(level),level)
  data.levels.push(info)
  console.log(info)
  await page.evaluate(()=>window.sweep(5000))
  info.response=await page.evaluate(()=>window.response())
  info.rounds=[]
  for(let i=0;i<3;i++){
   const stats=await page.evaluate(()=>window.sweep(30000))
   assert.deepEqual(stats.passes,info.first)
   assert.deepEqual(stats.memory,info.memory)
   info.rounds.push(stats)
   console.log(level,i+1,stats)
  }
  info.released=await page.evaluate(()=>window.release())
  assert.equal(info.released.geometries,0)
  assert.deepEqual(info.released,data.levels[0].released)
  assert.deepEqual(errors,[])
  if(process.env.LEVEL_REPORT)writeFileSync(process.env.LEVEL_REPORT,JSON.stringify(data,null,2))
 }
}finally{await browser.close()}
