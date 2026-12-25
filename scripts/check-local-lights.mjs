// Hold camera, fire animation and self-emission fixed. Only remove the
// lights, so a bright paper texture or additive sprite can't pass this test.
import {build} from 'esbuild'
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const folder=process.env.LAMP_SHOTS
if(folder)mkdirSync(folder,{recursive:true})
const bundle=await build({...options,stdin:{resolveDir:process.cwd()+'/src/core',contents:
 readFileSync('src/core/main.js','utf8')+`
 window.probe={
  loadScene,
  sample(hour,on){
   const slider=$('hour')
   slider.value=hour*60;slider.dispatchEvent(new Event('input'))
   scene.traverse(o=>{if(o.userData.groveLight)o.visible=on})
   render(performance.now())
   return light.lampCount.value
  }
 }`}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:680,height:490}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-650))})
 await page.setContent(renderSceneHTML({preset:'shrine'}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 assert.deepEqual(errors,[])
 await page.evaluate(()=>document.querySelector('#pause').click())
 for(const [scene,count] of [['shrine',5],['camp',4],['trees',0]]){
  if(scene!=='shrine')await page.evaluate(name=>probe.loadScene(name),scene)
  for(const hour of count?[21,9]:[9]){
   const {on,off,gain,affected,shots}=await page.evaluate(({hour,capture})=>{
    const canvas=document.querySelector('#view'),out=document.createElement('canvas')
    out.width=canvas.width;out.height=canvas.height
    const ctx=out.getContext('2d',{willReadFrequently:true})
    const shots=[]
    function pixels(){
     ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height)
     ctx.drawImage(canvas,0,0)
     if(capture)shots.push(out.toDataURL())
     return ctx.getImageData(0,0,out.width,out.height).data
    }
    const off=probe.sample(hour,false),a=pixels(),on=probe.sample(hour,true),b=pixels()
    let affected=0,gain=0
    for(let i=0;i<b.length;i+=4){
     const change=b[i]-a[i]
     if(change>8)affected++
     gain+=change
    }
    return {on,off,gain,affected,shots}
   },{hour,capture:!!folder})
   console.log(scene,hour,{on,off,gain,affected})
   shots.forEach((png,i)=>writeFileSync(folder+'/'+scene+hour+(i?'on':'off')+'.png',Buffer.from(png.split(',')[1],'base64')))
   assert.deepEqual(errors,[])
   assert.equal(off,0);assert.equal(on,count)
   if(count)assert(gain>0&&affected>300)
   else assert.equal(affected,0)
  }
 }
 console.log('Local lights passed')
}finally{await browser.close()}
