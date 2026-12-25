// Run from the project root. Instrument the source only in this test bundle.
// Pass --bench for three 30-second lighting sweeps or --foliage for temporal stability.
import {build} from 'esbuild'
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const bench=process.argv.includes('--bench'),foliage=process.argv.includes('--foliage')
const folder=process.env.SHRINE_SHOTS
if(folder)mkdirSync(folder,{recursive:true})
const bundle=await build({...options,stdin:{resolveDir:process.cwd()+'/src/core',contents:
 readFileSync('src/core/main.js','utf8')+`
 import {setSunDirection} from '../lighting/light.js'
 const draw=renderer.render.bind(renderer),passes=[]
 renderer.render=(world,eye)=>{
  const target=renderer.getRenderTarget()
  draw(world,eye)
  const {calls,triangles}=renderer.info.render
  passes.push([world===scene?'main':target?'shadow':'post',calls,triangles])
 }
 window.probe={
  sample(t,strength,shadows){
   elapsed=t;wind.value=strength;light.shadowScale.value=shadows
  },
  local(on){scene.traverse(o=>{if(o.userData.groveLight)o.visible=on})},
  scale:()=>light.shadowScale.value,
  setSunDirection,beam:()=>light.beam.value.toArray(),memory:()=>({...renderer.info.memory}),
  frame(now){
   passes.length=0
   render(now)
   return passes.slice()
  }
 }`}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:bench?{width:1280,height:720}:{width:560,height:420}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-650))})
 const start=Date.now()
 await page.setContent(renderSceneHTML({preset:'shrine'}))
 await page.evaluate(()=>{window.raf=requestAnimationFrame;window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 assert.deepEqual(errors,[])
 await page.evaluate(()=>{
  document.querySelector('#pause').click()
  const wind=document.querySelector('#wind')
  wind.value=0;wind.dispatchEvent(new Event('input'))
  window.snap=()=>{
   const canvas=document.querySelector('#view')
   const passes=probe.frame(performance.now()+1500)
   const pixels=document.createElement('canvas')
   pixels.width=canvas.width;pixels.height=canvas.height
   const ctx=pixels.getContext('2d')
   ctx.drawImage(canvas,0,0)
   const a=ctx.getImageData(0,0,canvas.width,canvas.height).data
   function mean(x,y,w,h){
    let sum=0
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
     const k=4*(j*canvas.width+i)
     sum+=.3*a[k]+.6*a[k+1]+.1*a[k+2]
    }
    return Math.round(100*sum/(w*h))/100
   }
   return {passes,beam:probe.beam(),memory:probe.memory(),clock:document.querySelector('#time').textContent,
    roof:mean(230,154,90,14),posts:mean(228,216,9,48),fox:mean(265,259,11,21),
    crown:mean(190,98,166,47),steps:mean(244,290,57,34),
    stairContrast:mean(292,290,18,21)-mean(238,290,18,21)}
  }
 })
 const initial=await page.evaluate(()=>snap())
 console.log('Cold to readback (ms)',Date.now()-start,initial.passes,initial.memory)
 if(bench){
  await page.evaluate(()=>snap())
  await page.waitForTimeout(5000)
  // Hold the real handle to exercise interactive LOD. Drive its light
  // direction deterministically with the same coordinates for each run.
  await page.evaluate(()=>{document.querySelector('#weatherToggle').click();document.querySelector('#editLight').click()})
  const orb=await page.locator('.sun-field .orb').boundingBox()
  await page.mouse.move(orb.x+orb.width/2,orb.y+orb.height/2)
  await page.mouse.down()
  for(let i=0;i<3;i++)console.log('Sweep',i+1,await page.evaluate(async()=>{
   const spans=[]
   const frame=()=>new Promise(resolve=>raf(resolve))
   const start=await frame()
   let before=start,passes
   do{
    const a=(before-start)*.002
    probe.setSunDirection({x:Math.sin(a),y:.8,z:Math.cos(a)})
    passes=probe.frame(before)
    const now=await frame()
    spans.push(now-before);before=now
   }while(before-start<30000)
   const first=spans[0];spans.sort((a,b)=>a-b)
   return {passes,frames:spans.length,fps:1000*spans.length/(before-start),firstFrameInterval:first,
    p95:spans[Math.ceil(.95*spans.length)-1],max:spans.at(-1),memory:probe.memory()}
  }))
  await page.mouse.up()
  const settled=await page.evaluate(()=>snap())
  assert.deepEqual(settled.passes,initial.passes.filter(p=>p[0]!=='shadow'))
 }else if(foliage){
  // 5 frames at a deterministic 30 Hz. Count high-contrast jumps in
  // the canopy above the entrance. A moving leaf is not itself a failure.
  const scale=await page.evaluate(()=>probe.scale())
  assert(scale>0)
  for(const [strength,shadow,move] of [[0,true,false],[.30,true,false],[.30,false,false],[0,true,true]]){
   const stats=await page.evaluate(({strength,shadow,move,scale})=>{
    const canvas=document.querySelector('#view'),out=document.createElement('canvas')
    out.width=canvas.width;out.height=canvas.height
    const ctx=out.getContext('2d',{willReadFrequently:true}),sun=probe.beam()
    let prior,peak=0,total=0,count=0,area=0
    for(let i=0;i<5;i++){
     probe.sample(1+i/30,strength,shadow?scale:0)
     if(move)probe.setSunDirection({x:sun[0]+.001*i,y:sun[1],z:sun[2]})
     probe.frame(performance.now())
     ctx.drawImage(canvas,0,0)
     const pixels=ctx.getImageData(183,28,186,112).data
     if(prior)for(let j=0;j<pixels.length;j+=4){
      const jump=Math.abs(.299*(prior[j]-pixels[j])+.587*(prior[j+1]-pixels[j+1])+.114*(prior[j+2]-pixels[j+2]))
      total+=jump;peak=Math.max(peak,jump);if(jump>24)count++
      area++
     }
     prior=pixels
    }
    return {strength,shadow,move,area,mean:total/area,peak,count}
   },{strength,shadow,move,scale})
   console.log(JSON.stringify(stats))
   if(!strength&&!move)assert.equal(stats.peak,0)
   else assert(stats.mean>0)
   // The former hard-edged, independently fluttering cards exceeded 0.4%.
   if(strength)assert(stats.count/stats.area<.0025,'Canopy luma spikes')
  }
 }else{
  for(const season of ['autumn','winter','spring','summer']){
   const stable=await page.evaluate(season=>{
    const before=probe.beam()
    document.querySelector('#seasons input[value='+season+']').click()
    return {before,...snap()}
   },season)
   assert.deepEqual(stable.before,stable.beam)
   assert(!stable.passes.some(p=>p[0]==='shadow'),'Season invalidated the shadow map')
   assert.deepEqual(stable.memory,initial.memory)
   const samples={}
   for(const [key,x,z] of [['left',-1,0],['right',1,0],['front',0,1],['back',0,-1],['top',0,0]]){
    const {passes,clock,memory,beam,png,...values}=await page.evaluate(({x,z,capture})=>{
     probe.setSunDirection({x,y:.67,z})
     const sample=snap()
     if(capture)sample.png=document.querySelector('#view').toDataURL()
     // The path lamps cast a constant warm wash over the two strips.
     // Isolate the solar contribution for the direction reversal check.
     if(x){
      probe.local(false)
      sample.solarContrast=snap().stairContrast
      probe.local(true)
     }
     return sample
    },{x,z,capture:!!folder})
    assert.equal(clock,'09:00')
    assert.equal(passes.filter(p=>p[0]==='shadow').length,1)
    assert.deepEqual(memory,initial.memory)
    if(png)writeFileSync(folder+'/'+season+'-'+key+'.png',Buffer.from(png.split(',')[1],'base64'))
    samples[key]=values
    console.log(season,key,values)
   }
   // These two strips sample opposite ends of the same treads.
   // Moving the light changes which strip is shaded by the nearby trees.
   assert(samples.left.solarContrast>5&&samples.right.solarContrast<0,season+' solar stair shadow')
   assert(samples.left.stairContrast-samples.right.stairContrast>15,season+' combined stair shadow')
   for(const part of Object.keys(samples.left)){
    if(part==='solarContrast')continue
    const means=Object.values(samples).map(row=>row[part])
    assert(Math.max(...means)-Math.min(...means)>2,season+' '+part+' did not respond to the sun')
   }
  }
  // Interrupt transitions repeatedly, then check the settled render for
  // resource churn, stray shadow passes and loss of the manual light.
  const cycle=await page.evaluate(()=>{
   const before=probe.beam()
   for(let i=0;i<20;i++){
    const name=['winter','spring','summer','autumn'][i%4]
    document.querySelector('#seasons input[value='+name+']').click()
   }
   return {before,...snap()}
  })
  assert.deepEqual(cycle.before,cycle.beam)
  assert.deepEqual(cycle.memory,initial.memory)
  assert(!cycle.passes.some(p=>p[0]==='shadow'))
  const check=await page.evaluate(()=>{
   const before=probe.beam()
   document.querySelector('#approach').click()
   probe.frame(performance.now())
   const after=probe.beam()
   document.querySelector('.orb').dispatchEvent(new MouseEvent('dblclick'))
   return {before,after,reset:probe.beam()}
  })
  assert.deepEqual(check.before,check.after)
  assert.notDeepEqual(check.before,check.reset)
 }
 assert.deepEqual(errors,[])
 console.log('Shrine checks passed')
}finally{await browser.close()}
