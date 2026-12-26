// Run from the repo root. Check the actual 3D factory and rendered pixels,
// including the depth of light passing through neighbouring cloud lobes.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {options} from './options.mjs'

const bundle=await build({...options,stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {createAsset} from './library/create.js'
 import {checkMotion} from './scripts/cloud-motion.mjs'
 import {cloudEvent} from './src/environment/cloud-weather.js'
 import {light,setHour,setSunDirection} from './src/lighting/light.js'
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 const w=376,h=256,pixels=new Uint8Array(w*h*4)
 renderer.setSize(w,h)
 const scene=new T.Scene(),gl=renderer.getContext()
 const debug=gl.getExtension('WEBGL_debug_renderer_info')
 window.hardware=[debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),gl.getParameter(gl.SAMPLES)]
 light.enabledForest.value=1
 window.motion=()=>checkMotion(renderer)
 window.check=async id=>{
  const bank=await createAsset(id,{wind:0})
  scene.add(bank.root)
  const mesh=bank.content.children[0],u=mesh.material.uniforms
  function strokeData(model){
   const data=model.content.children[0].material.uniforms.marks.value.image.data
   if(!data.every(Number.isFinite))throw Error(id+' invalid brush data')
   return data
  }
  const strokes=strokeData(bank)
  const size=bank.bounds.getSize(new T.Vector3())
  const width=size.x*1.19
  const focus=bank.bounds.getCenter(new T.Vector3())
  const camera=new T.OrthographicCamera(-width/2,width/2,width*h/w/2,-width*h/w/2,.5,width*5)
  camera.position.set(0,-.06,1).multiplyScalar(width*2).add(focus)
  camera.lookAt(focus)
  let uploads=0
  const spec=bank.recipe.params,seed=spec.seed
  const frames=[]
  const operations=['bufferData','bufferSubData','texImage2D','texSubImage2D','texImage3D','texSubImage3D']
  const originalOps=operations.map(name=>[name,gl[name]])
  for(const [name,fn] of originalOps){
   gl[name]=function(...args){uploads++;return fn.apply(this,args)}
  }
  const draw=(x,y,z)=>{
   if(x!==undefined)setSunDirection({x,y,z})
   const start=performance.now()
   renderer.render(scene,camera)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   frames.push(performance.now()-start)
   let n=0,lum=0,moment=0,sig=0,alpha=0,lo=255,hi=0
   for(let i=0;i<pixels.length;i+=4){
    alpha+=(i+1)*pixels[i+3]
    if(pixels[i+3]<240)continue
    const v=(pixels[i]+pixels[i+1]+pixels[i+2])/3
    if(pixels[i+3]===255){lo=Math.min(lo,v);hi=Math.max(hi,v)}
    n++;lum+=v;moment+=(((i/4)%w)/w-.5)*v
    sig+=pixels[i]*(i+1)+pixels[i+1]*(i+2)+pixels[i+2]*(i+3)
   }
   return {n,mean:lum/n,centroid:moment/lum,sig,alpha,range:hi-lo}
  }
  setHour(9)
  const original=u.shadeStrength.value
  bank.update(0,camera,{shade:1})
  const left=draw(-1,.5,0)
  uploads=0
  const right=draw(1,.5,0),front=draw(0,.5,1),back=draw(0,.5,-1),top=draw(0,1,0)
  const {calls,triangles}=renderer.info.render
  bank.update(0,camera,{shade:1,opticalDepth:0})
  const through=draw()
  bank.update(0,camera,{shade:.35})
  const soft=draw()
  bank.update(0,camera,{shade:0})
  const white=draw(-1,.5,0),reverse=draw(1,.5,0)
  bank.update(12,camera,{shade:1})
  setSunDirection({x:0,y:1,z:0})
  const frozen=draw()
  bank.update(27,camera,{wind:.3,shade:1})
  const evolved=draw()
  bank.update(27,camera,{shade:0})
  const drift=draw()
  bank.update(27,camera,{shade:1})
  const beam=light.beam.value.clone()
  setHour(21)
  const night=draw()
  const stable=beam.equals(light.beam.value)
  setHour(9)
  bank.update(27,camera,{coverage:.32})
  const thin=draw()
  bank.update(27,camera,{coverage:0})
  const clear=draw()
  const parent=new T.Group()
  parent.rotation.y=.42;parent.scale.set(2,.7,1.4)
  scene.add(parent);parent.add(bank.root)
  bank.update(29,camera,{velocity:{x:7,z:-2}})
  const delta=bank.root.getWorldPosition(new T.Vector3()).toArray()
  for(const [name,fn] of originalOps)gl[name]=fn
  // Randomised lifetimes must join in clear air, with an exact replay.
  const events=[]
  for(let t=0;t<=200;t+=.25){
   const e=cloudEvent(seed,t)
   if(!events.length||events.at(-1).index!==e.index)events.push(e)
   bank.update(29+t,camera,{wind:.3,cycle:true})
   if(Math.abs(u.cover.value-cloudEvent(seed,15+t).coverage)>1e-6)throw Error('clock drift')
  }
  const geometry=renderer.info.memory.geometries
  const textures=renderer.info.memory.textures
  bank.dispose()
  const freed=[geometry-renderer.info.memory.geometries,textures-renderer.info.memory.textures]
  const again=await createAsset(id,spec)
  const same=strokeData(again)
  const repeat=strokes.length===same.length&&strokes.every((v,i)=>v===same[i])
  again.dispose()
  const next=await createAsset(id,{seed:spec.seed+1})
  const fresh=strokeData(next)
  const different=strokes.length!==fresh.length||!strokes.every((v,i)=>v===fresh[i])
  next.dispose()
  scene.remove(parent)
  return {span:size.x/km(spec.cloudSpan),left,right,front,back,top,through,frozen,evolved,thin,clear,night,
   stable,repeat,different,uploads,delta,freed,white,reverse,soft,drift,original,events,calls,triangles,frames}
 }
 function km(value){return value*1000}
`}})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-660))})
 await page.setContent('<!doctype html><body></body>')
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 console.log('Cloud renderer and MSAA samples',await page.evaluate(()=>hardware))
 for(const id of ['sky.cumulus','sky.swept','sky.stratus','sky.fair','sky.fractus','sky.cirrus']){
  const r=await page.evaluate(id=>check(id),id)
  const fmt=s=>Number(s.toFixed(2))
  console.log(id,{calls:r.calls,triangles:r.triangles,ms:r.frames.map(Math.round),
   pixels:[r.top.n,r.evolved.n,r.thin.n],value:[r.top.mean,r.soft.mean,r.white.mean].map(fmt),
   whiteRange:fmt(r.white.range),contrast:fmt(r.front.mean-r.back.mean),transmission:fmt(r.through.mean-r.top.mean),
   eventLength:r.events.map(e=>fmt(e.duration)),freed:r.freed})
  assert.deepEqual(errors,[])
  const five=[r.left,r.right,r.front,r.back,r.top]
  assert.equal(new Set(five.map(s=>s.sig)).size,5)
  assert.equal(new Set(five.map(s=>s.alpha)).size,1,'lighting changed silhouette')
  assert(r.top.n>1500)
  assert.equal(r.calls,1)
  assert.equal(r.original===0,id==='sky.fair')
  assert.equal(r.white.sig,r.reverse.sig,'pure colour changed with sun direction')
  assert.equal(r.white.n,r.top.n)
  assert(r.white.range<=2,'pure colour should have uniform fill')
  assert(r.white.mean>r.soft.mean&&r.soft.mean>r.top.mean)
  assert.notEqual(r.white.sig,r.drift.sig,'pure cloud stopped moving')
  assert(r.events.length>=3&&r.events[0].coverage>.99)
  assert(r.events.slice(1).every(e=>e.coverage===0))
  assert.notEqual(r.events[0].duration,r.events[1].duration)
  assert(r.left.centroid<r.right.centroid,'bright side did not move')
  assert(r.front.mean>r.back.mean+15)
  assert(r.through.mean>r.top.mean+1,'no inter-layer shadow')
  assert(r.night.mean<r.evolved.mean*.65&&r.stable)
  assert.equal(r.top.sig,r.frozen.sig)
  assert.notEqual(r.frozen.sig,r.evolved.sig)
  assert(r.thin.n<r.evolved.n*.92&&r.thin.n>0&&r.clear.n===0)
  assert(r.repeat&&r.different)
  assert.equal(r.uploads,0,'changing sun or weather re-uploaded geometry or textures')
  assert(Math.abs(r.span-1)<1e-6)
  assert(r.delta.every((v,i)=>Math.abs(v-[14,0,-4][i])<1e-6))
  assert.deepEqual(r.freed,[1,3],'expected the mesh, stroke data, brush atlas and density volume to be released')
 }
 const m=await page.evaluate(()=>motion())
 assert(m.broad)
 assert.deepEqual(errors,[])
 assert(m.motion.every(v=>v<1e-6)&&m.framing<1e-6)
 assert.deepEqual([...new Set(m.bases)],[1524,7925])
 assert(m.clear&&m.remaining===0)
 assert(m.near===.45&&m.far===41000&&m.skyNear>=1000&&m.skyFar>=60000)
 for(const [id,r] of Object.entries(m.traces)){
  console.log(id,'jumps and changes per 10k interior pixels, pulse count, frame times',r)
  assert.equal(r.still.peak,0)
  assert(r.sun.peak<14&&r.sun.mean>0)
  assert.equal(r.sun.pulses,0)
  // Drying exposes new edges within the cloud. Apply the same motion
  // limits as on the fully developed silhouette.
  for(const mode of ['wind','orbit','drift','drying']){
   const trace=r[mode]
   assert(trace.count>100000&&trace.mean>0&&trace.jumps<6&&trace.changes<12,id+' '+mode+' unstable')
  }
 }
}finally{await browser.close()}
