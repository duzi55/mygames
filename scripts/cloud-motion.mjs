// Bundled into the browser by check-clouds.mjs, using the same WebGL context.
import * as T from 'three'
import {createAsset} from '../library/create.js'
import {createCloudSky,skyCamera} from '../library/cloud-sky.js'
import {cloudProfiles} from '../src/environment/cloud-layers.js'
import {setHour,setSunDirection} from '../src/lighting/light.js'

const w=512,h=320
const luma=(a,i)=>(a[i]+a[i+1]+a[i+2])/3
function core(a,i){
 return a[i+3]===255&&a[i+7]===255&&a[i-1]===255&&a[i+w*4+3]===255&&a[i-w*4+3]===255
}
// Ignore moving silhouettes. Count large steps and sharp reversals per 10k
// adjacent pixel pairs that stayed inside opaque paint for the whole trace.
function jumps(frames){
 let count=0,total=0,peak=0,abrupt=0,reversals=0,pulses=0
 for(let i=4*(w+1);i<frames[0].length-4*(w+1);i+=4){
  // Separately catch marks vanishing for a single frame along the edge,
  // including gaps where drying has exposed a new internal silhouette.
  for(let j=2;j<frames.length;j++){
   const a=frames[j-2][i+3],b=frames[j-1][i+3],c=frames[j][i+3]
   if(Math.min(a,c)-b>160||b-Math.max(a,c)>160)pulses++
  }
  if(!frames.every(a=>core(a,i)))continue
  let previous=0
  for(let j=1;j<frames.length;j++){
   const delta=luma(frames[j],i)-luma(frames[j-1],i)
   total+=Math.abs(delta)
   peak=Math.max(peak,Math.abs(delta))
   if(Math.abs(delta)>24)abrupt++
   if(j>=2&&Math.abs(delta-previous)>24)reversals++
   previous=delta
   count++
  }
 }
 const fmt=x=>Number(x.toFixed(4))
 return {count,mean:fmt(total/count),peak:fmt(peak),jumps:fmt(abrupt*1e4/count),pulses,
  changes:frames.length>2?fmt(reversals*1e4*(frames.length-1)/(count*(frames.length-2))):0}
}

async function measure(renderer,id){
 const gl=renderer.getContext(),scene=new T.Scene()
 renderer.setSize(w,h)
 renderer.setClearColor(0x265f87,0)
 const asset=await createAsset(id,{cloudShade:.82})
 scene.add(asset.root)
 const distance=asset.recipe.params.cloudSpan*2350,target=asset.bounds.getCenter(new T.Vector3())
 const camera=new T.PerspectiveCamera(18,w/h,.45,41000),far=new T.PerspectiveCamera()
 const pixel=2*distance*Math.tan(9*Math.PI/180)/h
 const timings=[]
 setHour(9)
 function render(i,mode){
  const bytes=new Uint8Array(w*h*4),start=performance.now()
  const angle=mode==='sun'?.74+i*.0025:.74
  const orbit=mode==='orbit'?i*.002:0
  setSunDirection({x:Math.sin(angle),y:Math.cos(angle),z:-.09})
  asset.root.position.x=mode==='drift'?pixel*i*.125:0
  if(mode==='drying')asset.update(9,camera,{coverage:.44-.002*i})
  else asset.update(mode==='wind'?16+i/30:16,camera)
  camera.position.set(distance*Math.sin(orbit),-distance*.055,distance*Math.cos(orbit)).add(target)
  camera.lookAt(target)
  renderer.render(scene,skyCamera(camera,far))
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  if(mode!=='still')timings.push(performance.now()-start)
  return bytes
 }
 const results={}
 for(const mode of ['still','sun','drift','orbit','wind','drying']){
  results[mode]=jumps(Array.from({length:mode==='still'?2:10},(_,i)=>render(i,mode)))
 }
 // The two static frames include program compilation. Timings for the
 // moving frames include blocking readback and are diagnostic only.
 timings.sort((a,b)=>a-b)
 const quantile=p=>Math.round(timings[Math.ceil(p*timings.length)-1])
 results.ms={n:timings.length,p50:quantile(.5),p95:quantile(.95)}
 asset.dispose()
 return results
}

export async function checkMotion(renderer){
 const traces={}
 for(const id of ['sky.cumulus','sky.swept'])traces[id]=await measure(renderer,id)
 const camera=new T.PerspectiveCamera(46,1,.45,41000)
 const parent=new T.Group()
 parent.position.set(10,-3,6)
 parent.rotation.y=.52
 parent.add(camera)
 camera.setViewOffset(960,500,35,21,512,320)
 const example=await createCloudSky({air:{...cloudProfiles.sun,amount:.06},style:'swept',seed:1307})
 const broad=example.banks.length>0&&example.banks.every(b=>b.model.recipe.id==='sky.swept')
 example.dispose()
 const sky=await createCloudSky({air:cloudProfiles.layers})
 sky.update(0,camera,{cycle:false})
 const point=new T.Vector3(531,662,-3500)
 const xy=cam=>point.clone().project(cam).setZ(0)
 const framing=xy(camera).distanceTo(xy(sky.camera))
 const before=sky.banks.map(b=>b.model.root.position.clone())
 sky.update(8,camera,{cycle:false})
 const motion=sky.banks.map(({model,layer},i)=>{
  const v=layer.wind
  return model.root.position.clone().sub(before[i]).distanceTo(new T.Vector3(8*v.x,0,8*v.z))
 })
 const bases=sky.banks.map(b=>b.model.root.position.y)
 sky.update(11,camera,{coverage:0})
 const clear=sky.banks.every(b=>!b.model.content.children[0].visible)
 sky.dispose()
 return {traces,broad,motion,bases,clear,framing,remaining:sky.scene.children.length,
  near:camera.near,far:camera.far,skyNear:sky.camera.near,skyFar:sky.camera.far}
}
