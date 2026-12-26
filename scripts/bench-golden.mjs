// Optional WebGL budget check. Sample the real route, plant streaming,
// cached solar pass and two camera depths. Never ship the probe in the app.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {levelPlugin} from './prepare-levels.mjs'
import {impostorPlugin} from './prepare-impostors.mjs'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'

const source=readFileSync('src/core/main.js','utf8')
const only=['tree.oak','tree.apple','tree.juniper']
const plugins=[await levelPlugin({only}),await impostorPlugin({only:[...only,'plant.hedgerow']})]
const bundle=await build({...options,plugins,stdin:{resolveDir:process.cwd()+'/src/core',contents:source+`
 paused=true
 renderer.info.autoReset=false
 const pixel=new Uint8Array(4)
 function measurePass(draw){
  renderer.info.reset()
  const begin=performance.now()
  draw()
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  const {calls,triangles}=renderer.info.render
  return {calls,triangles,ms:performance.now()-begin}
 }
 window.sampleField=async (t,draw)=>{
  if(flight.active)setFlight(false)
  $('distance').value=t*1000
  $('distance').dispatchEvent(new Event('input'))
  const eye=walk.update(0)
  // Finish loading nearby trees and the brief overlap between tiers.
  for(let i=0;i<68;i++){
   animateScene(0,eye)
   if(i%6===0)await new Promise(r=>setTimeout(r,12))
  }
  function advance(i,d){
   eye.position.z-=d
   eye.updateMatrixWorld()
   clock.value=i/60
   animateScene(clock.value,eye)
  }
  const start=performance.now()
  for(let i=0;i<54;i++)advance(i,.02)
  const update=(performance.now()-start)/54
  const frames=[]
  if(draw)for(let i=0;i<3;i++){
   advance(54+i,.05)
   lamps.update()
   const shadow=measurePass(()=>shadows.update())
   const sky=measurePass(()=>renderer.render(farSky.scene,farSky.camera))
   const ground=measurePass(()=>{
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(scene,eye)
    renderer.autoClear=true
   })
   frames.push({shadow,sky,ground,error:gl.getError()})
  }
  return {t,update,frames}
 }
`}})
const software=!process.argv.includes('--hardware')
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:software?['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']:[]
})
try{
 const page=await browser.newPage({viewport:{width:720,height:405},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-384))})
 await page.setContent(renderSceneHTML({preset:'golden-field'}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 await page.locator('#view[aria-busy=true]').waitFor({state:'detached'})
 assert.deepEqual(errors,[])
 console.log('Chromium',browser.version(),await page.locator('#view').evaluate(c=>{
  const ctx=c.getContext('webgl2')
  const ext=ctx.getExtension('WEBGL_debug_renderer_info')
  return ctx.getParameter(ext?.UNMASKED_RENDERER_WEBGL??ctx.RENDERER)
 }))
 for(const t of [0,.33,.59,.86]){
  const result=await page.evaluate(t=>window.sampleField(t,t===0||t===.59),t)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(result))
  for(const frame of result.frames){
   assert.equal(frame.error,0)
   assert(frame.ground.calls>0&&frame.sky.calls>0)
  }
  if(result.frames.length)assert.equal(result.frames.at(-1).shadow.calls,0,'the solar pass should be cached after warmup')
 }
}finally{await browser.close()}
