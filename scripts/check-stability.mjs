// Deterministic wind and daylight samples without changing production timing.
import {build} from 'esbuild'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const shots=process.env.SHOTS
const noAA=process.env.NO_MSAA==='1'
if(shots)mkdirSync(shots,{recursive:true})
const bundle=await build({...options,stdin:{resolveDir:process.cwd()+'/src/core',contents:
 readFileSync('src/core/main.js','utf8').replaceAll('antialias:true','antialias:'+!noAA)+`
 import {setSunDirection} from '../lighting/light.js'
 paused=true
 const direction=light.beam.value.clone()
 const out=document.createElement('canvas'),ctx=out.getContext('2d',{willReadFrequently:true})
 out.width=canvas.width;out.height=canvas.height
 window.measure=(sceneId,test,length,save)=>{
  if(sceneId!==mode)loadScene(sceneId)
  const glSamples=gl.getParameter(gl.SAMPLES)
  let prior,total=0,count=0,peak=0,area=0,upper=0,ink=0
  const start=performance.now()
  for(let i=0;i<length;i++){
   const offset=test==='sun'?.001*i:0
   setSunDirection({x:direction.x+offset,y:direction.y,z:direction.z})
   wind.value=test==='wind'?.3:0
   // Freeze other animation for the controls.
   elapsed=1+(['wind','flow'].includes(test)?i/30:0)
   render(performance.now())
   ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height)
   ctx.drawImage(canvas,0,0)
   const pixels=ctx.getImageData(0,0,out.width,out.height).data
   for(let j=0;j<pixels.length;j+=4){
    const y=.299*pixels[j]+.587*pixels[j+1]+.114*pixels[j+2]
    if(!prior){ink+=255-y;continue}
    const jump=Math.abs(y-(.299*prior[j]+.587*prior[j+1]+.114*prior[j+2]))
    peak=Math.max(peak,jump);total+=jump;area++
    if(jump>24){count++;if(j<pixels.length/2)upper++}
   }
   prior=pixels
  }
  const ms=Math.round((performance.now()-start)/length)
  return {sceneId,test,glSamples,ms,area,count,upper,peak:Math.round(peak),mean:+(total/area).toFixed(4),
   ink:Math.round(ink),calls:renderer.info.render.calls,png:save?out.toDataURL():undefined}
 }`}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:448,height:336}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-1000))})
 const ids=process.argv.length>2?process.argv.slice(2):['trees','camp','forest','shrine','meadow']
 await page.setContent(renderSceneHTML({preset:ids[0]}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 assert.deepEqual(errors,[])
 for(const id of ids)for(const [test,n] of [['fixed',2],['wind',5],['sun',3],['flow',5]]){
  if(test==='sun'&&id==='meadow')continue
  if(test==='flow'&&id!=='meadow')continue
  const {png,...stats}=await page.evaluate(args=>measure(...args),[id,test,n,!!shots&&test==='wind'])
  if(png)writeFileSync(shots+'/'+id+'.png',Buffer.from(png.split(',')[1],'base64'))
  console.log(JSON.stringify(stats))
  assert.deepEqual(errors,[])
  assert(stats.ink>100000)
  if(noAA)assert.equal(stats.glSamples,0)
  if(test==='fixed')assert.equal(stats.peak,0)
  else assert(stats.mean>0)
  // Keep headroom for SwiftShader version differences. These two scenes
  // isolate crowns from the moving stream and the portrait post-process.
  if(stats.glSamples===4&&['trees','forest'].includes(id)){
   if(test==='wind'){
    assert(stats.peak<160,'single-pixel pop in '+id)
    assert(stats.count<(id==='trees'?850:1750),'wind instability in '+id)
   }
   if(test==='sun')assert(stats.count<25,'sun instability in '+id)
  }
 }
}finally{await browser.close()}
