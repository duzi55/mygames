import {freeCamera} from './free-camera.js'
import {plans} from './plans.js'
import {localLights} from '../library/local-lights.js'
import {soundtrack} from './soundtrack.js'
import {sceneById} from '../library/scenes.js'
import {disposeObject} from '../library/assemble.js'
import {light} from '../presets/风格化的树/light.js'
import {treeShadows,paperShadow} from '../presets/风格化的树/shadows.js'
import {sundial} from './day.js'
import * as T from 'three'
import {scene,sin,cos,min,max,resetSeed,TAU} from '../presets/风格化的树/common.js'

import {miniature} from './lens.js'
import {cloudControl} from './cloud.js'
import {clock,wind} from '../presets/风格化的树/wind.js'

const $=id=>document.getElementById(id)
const canvas=$('view')
document.body.classList.toggle('standalone',window.top===window)
const paper=!document.body.hasAttribute('data-transparent')
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
if(!gl){$('message').hidden=false;throw Error('WebGL 2 unavailable')}
const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
const optics=miniature(renderer)
const lamps=localLights(),shadows=treeShadows(renderer)
let macro=false,originalTilt=0,originalZoom=1
const camera=new T.OrthographicCamera(-5,5,4,-4,.1,80)
const surfaces=[],bounds=new Map()
const cloud=cloudControl(canvas,camera,bounds,request)
let walk={active:false},animal={active:false},identify
const day=sundial(request)
const flight=freeCamera(request)
let shown=null,terrain
function setFlight(on){
 if(on&&(!shown||cloud.held))return
 day.close();panel(false)
 tap=null;pointers.clear()
 $('species').hidden=true
 if(on){
  animal.stop?.()
  flight.enter(shown,mode,terrain)
 }else flight.exit()
 document.body.classList.toggle('flying',on)
 $('freeCamera').setAttribute('aria-pressed',String(on))
 $('freeCamera').querySelector('span').textContent=on?'返回原视角':'自由视角'
 canvas.focus({preventScroll:true})
 request()
}
$('freeCamera').onclick=()=>setFlight(!flight.active)
const seasons=$('seasons')
const selectMusic=soundtrack()
function photo(on){
 flight.stop()
 day.close()
 document.body.classList.toggle('clean',on)
 window.dispatchEvent(new Event('grove-ui'))
 if(on)canvas.focus()
 request()
}
$('hideUI').onclick=()=>photo(true)
let seasonPaint
if(document.body.dataset.season==='summer')seasons.querySelector('[value=summer]').checked=true
seasons.onchange=e=>{
 seasonPaint?.apply(e.target.value,!matchMedia('(prefers-reduced-motion: reduce)').matches)
 request()
}
let lightCamp,flow,mode='camp',atGate=false,portrait=false
const closeCamera=new T.PerspectiveCamera(42,1,.1,80)
const heading=()=>atGate?-.295:0
const gateYaw=.259,gateTilt=-.18
const hint=()=>atGate?'双击复位':mode==='forest'?'轻点识树':'拖云送风 · 松手停驻'
function frameGate(on){
 portrait=on
 $('approach').textContent=on?'回到全景':'阶前仰望'
 $('approach').setAttribute('aria-pressed',String(on))
}
export function loadScene(value,plan=plans[value]){
 if(flight.active)setFlight(false)
 shown=null;terrain=plan.floorY
 if(animal.active)follow(false)
 animal.attach?.(false)
 if(walk.active)tour(false)
 if(macro)setMacro(false)
 mode=value
 selectMusic(mode,sceneById[mode].silent)
 document.body.classList.toggle('giants',mode==='giants')
 atGate=mode==='shrine'
 frameGate(atGate)
 document.body.classList.toggle('atGate',atGate)
 document.body.classList.toggle('woodland',mode==='forest')
 for(const obj of scene.children.slice()){
  obj.traverse(m=>{if(m.userData.full)m.geometry=m.userData.full})
  disposeObject(obj)
 }
 lightCamp=flow=seasonPaint=null
 resetSeed()
 const pair=mode==='trees',meadow=mode==='meadow'
 if(mode==='forest'&&!identify){
  animal=plan.roam(canvas,request)
  identify=plan.identify
 }
 if(plan.pathCamera)walk=plan.pathCamera(request,camera)
 const built=plan.build(seasons.querySelector(':checked').value)
 const {brush}=built
 lightCamp=built.animate
 seasonPaint=built.seasonPaint
 flow=built.flow
 surfaces.length=0
 scene.updateMatrixWorld(true)
 scene.traverse(obj=>{if(obj.userData.fixed)surfaces.push(obj)})
 const point=new T.Vector3()
 bounds.clear()
 // The dry brush fringe and grass are outside the solid ground. Include
 // their anchors for the gate camera without putting them in draft mode.
 const framing=surfaces.slice()
 if(atGate)scene.traverse(obj=>{
  if(!obj.userData.fixed&&obj.geometry?.attributes.anchor)framing.push(obj)
 })
 for(const mesh of framing){
  if(mesh.userData.fixed)mesh.userData.full=mesh.geometry
  if(mode==='giants')continue
  const points=mesh.geometry.attributes.anchor||mesh.geometry.attributes.position
  const stride=atGate?1:3
  for(let i=0;i<points.count;i+=stride){
   const {x,y,z}=point.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld)
   const bin=Math.round(x*5)*128+Math.round(z*5)
   const box=bounds.get(bin)
   if(!box)bounds.set(bin,{x,z,lo:y,hi:y})
   else {box.lo=min(y,box.lo);box.hi=max(y,box.hi)}
  }
 }
 cloud.attach(atGate||mode==='giants'?null:value,brush)
 if(pair)scene.add(paperShadow(8))
 lamps.attach(scene)
 shadows.attach(scene,built.shadowSpan??(mode==='forest'?32:atGate?26:16))
 day.attach(mode,plan.floorY)
 animal.attach?.(mode==='forest')
 const {name:title,en}=sceneById[mode],sub=en.toUpperCase()
 $('species').hidden=true
 $('focusHint').textContent=hint()
 $('name').textContent=document.title=title
 $('sub').textContent=sub
 canvas.setAttribute('aria-label',title+(atGate?'。':'。拖云送风，松手停驻，按 C 召回云。')+'拖动画面旋转，滚轮缩放，按 Home 键复位。')
 $('mode').value=value
 tilt=targetTilt=home=atGate?.47:pair?.105:meadow?.73:mode==='forest'?.541:.475
 if(atGate)tilt=targetTilt=gateTilt
 yaw=targetYaw=atGate?gateYaw:heading();zoom=targetZoom=1;slowFrames=0
 offset.set(0,0);goalOffset.set(0,0)
 if(mode==='giants'){
  canvas.setAttribute('aria-label',title+'。拖动环顾，滚轮或 W / S 沿径移动。')
  walk.open(true)
 }
 setSpin(false);resize()
}
const offset=new T.Vector2(),goalOffset=new T.Vector2()
let slowFrames=0,paused=false,elapsed=0
const hints=document.querySelector('footer')
const touch=matchMedia('(pointer:coarse)').matches
if(touch)$('zoomHint').textContent='双指缩放'
let home=.475,clamp=T.MathUtils.clamp
let yaw=0,tilt=home,zoom=1,spin=false
let targetYaw=0,targetTilt=home,targetZoom=1,frame=0,last=0
function resize(){
 const a=innerWidth/innerHeight
 const h=atGate?max(18.1,16.45/a):mode==='forest'?max(21.8,28.7/a):mode==='trees'?max(8.48,10.25/a):max(12.35,15.65/a,innerHeight<530?13:0)
 camera.left=-a*h/2;camera.right=a*h/2
 camera.top=h/2;camera.bottom=-h/2
 renderer.setPixelRatio(min(devicePixelRatio,2,Math.sqrt(3700000/(innerHeight*innerWidth))))
 renderer.setSize(innerWidth,innerHeight,false)
 light.canvasHeight.value=canvas.height
 request()
}
// Preserve the eye point and perspective. Fit the painted silhouette into
// the entire canvas, with space for brush tips, wind and the broken path.
const gatePoint=new T.Vector3()
function fitGate(eye){
 eye.updateMatrixWorld()
 let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
 for(const cell of bounds.values()){
  for(let i=0;i<2;i++){
   const height=i?cell.hi:cell.lo
   const p=gatePoint.set(cell.x,height,cell.z).applyMatrix4(eye.matrixWorldInverse)
   const x=-p.x/p.z,y=-p.y/p.z
   left=min(left,x);right=max(right,x);bottom=min(bottom,y);top=max(top,y)
  }
 }
 eye.aspect=innerWidth/innerHeight
 const halfHeight=.56*max(top-bottom,(right-left)/eye.aspect)
 eye.fov=2*Math.atan(halfHeight)*180/Math.PI
 eye.zoom=zoom
 // Lens shift centres the silhouette without changing the angle of the roof.
 const unit=innerHeight/(2*halfHeight)
 eye.setViewOffset(innerWidth,innerHeight,unit*(left+right)/2,-unit*(top+bottom)/2,innerWidth,innerHeight)
}
function request(){if(!frame)frame=requestAnimationFrame(render)}
function render(now){
 frame=0
 const delta=max(0,(now-last)/1000),dt=min(.15,delta);last=now
 if(!paused)elapsed+=min(.22,delta)
 clock.value=elapsed
 const changingSeason=seasonPaint?.tick(now)
 day.tick(paused?0:dt)
 shadows.update()
 cloud.update(elapsed,dt,paused)
 // Suspend rail progress, spin and follow input while the separate
 // perspective camera is in use. Keep the world and seasons alive.
 if(flight.active){
  const {eye,moving}=flight.update(dt)
  if(mode==='forest'&&!animal.active)animal.update(paused?0:dt,elapsed,eye)
  day.sync(eye.rotation.y)
  const night=(walk.active||animal.active)?light.sky.value.z:0
  if(paper&&!portrait&&!night)renderer.setClearColor(0xffffff,1)
  else renderer.setClearColor(0x14233c,night)
  flow?.(elapsed);lightCamp?.(elapsed,eye);lamps.update()
  const interacting=moving||day.dragging
  if(interacting&&delta>.067)slowFrames++
  for(const m of surfaces)m.geometry=(interacting&&slowFrames>=3&&m.userData.draft)||m.userData.full
  optics.render(scene,eye,0)
  if(!paused||changingSeason)request()
  return
 }
 const walker=walk.active&&walk.update(dt)
 const followCamera=mode==='forest'&&animal.update(paused?0:dt,elapsed,walker)
 const night=(walk.active||animal.active)?light.sky.value.z:0
 if(paper&&!portrait&&!macro&&!night)renderer.setClearColor(0xffffff,1)
 else renderer.setClearColor(0x14233c,night)
 if(walk.active||animal.active){
  const eye=animal.active?followCamera:walker
  shown=eye
  if(mode==='giants'){
   day.sync(eye.rotation.y)
   const interacting=walk.moving||day.dragging
   if(interacting&&delta>.067)slowFrames++
   for(const m of surfaces)m.geometry=(interacting&&slowFrames>=3&&m.userData.draft)||m.userData.full
  }
  lightCamp?.(elapsed,eye)
  optics.render(scene,eye,0)
  if(!paused)request()
  return
 }
 const ease=1-Math.exp(-max(.008,dt)*19)
 if(spin)targetYaw+=dt*.24
 yaw+=(targetYaw-yaw)*ease
 tilt+=(targetTilt-tilt)*ease
 zoom+=(targetZoom-zoom)*ease
 offset.lerp(goalOffset,ease)
 const pending=offset.distanceTo(goalOffset)+Math.abs(targetYaw-yaw)+Math.abs(targetTilt-tilt)+Math.abs(targetZoom-zoom)>.00015
 if(!pending){offset.copy(goalOffset);yaw=targetYaw;tilt=targetTilt;zoom=targetZoom}
 day.sync(yaw)
 const pitch=tilt+(mode==='trees'?0:.195)*max(0,-cos(yaw))**2*(1.34-tilt)
 const h=cos(pitch),d=sin(pitch),dx=sin(yaw)*d,dz=cos(yaw)*d
 let base=20,crown=-20
 for(const cell of bounds.values()){
  const z=cell.x*dx+cell.z*dz
  base=min(base,h*cell.lo-z)
  crown=max(crown,h*cell.hi-z)
 }
 const y=((base+crown)*.5+(mode==='forest'?-.33:mode==='trees'?.055:-.21))/h
 const fit=atGate?min(1.05,15.25/(crown-base)):mode==='trees'?1:min(1.027,(mode==='forest'?15.93:9.26)/(crown-base))
 camera.position.set(22*cos(pitch)*sin(yaw),y+22*sin(pitch),22*cos(pitch)*cos(yaw))
 camera.lookAt(0,y,0)
 camera.translateX(offset.x);camera.translateY(offset.y)
 camera.zoom=zoom*fit;camera.updateProjectionMatrix()
 flow?.(elapsed);lightCamp?.(elapsed,camera)
 lamps.update()
 const moving=pending||spin
 // Keep the same shadow casters while the main pass uses fewer dabs.
 // Releasing the sun requests one full-quality frame even when paused.
 const interacting=moving||atGate&&day.dragging
 if(interacting&&delta>.067)slowFrames++
 const draft=interacting&&slowFrames>=3
 for(const m of surfaces)m.geometry=(draft&&m.userData.draft)||m.userData.full
 hints.style.opacity=zoom>1.06?'0':'1'
 document.body.classList.toggle('closeup',zoom>1.15)
 shown=portrait?closeCamera:camera
 if(portrait){
  closeCamera.position.set(-.52+13.35*h*sin(yaw),3.65+13.35*d,13.35*h*cos(yaw))
  closeCamera.lookAt(-.52,3.65,0)
  fitGate(closeCamera)
  optics.portrait(scene,closeCamera)
 }else optics.render(scene,camera,macro?Number($('depth').value)/100:0)

 if(!paused||moving||changingSeason)request()
}
const rangeFill=e=>e.style.setProperty('--fill',((e.value-e.min)/(e.max-e.min)*100)+'%')
for(const e of document.querySelectorAll('input[type=range]')){
 rangeFill(e);e.addEventListener('input',()=>rangeFill(e))
}
function panel(show){
 $('panel').hidden=!show
 $('settings').setAttribute('aria-expanded',String(show))
}
function setMacro(value){
 if(value===macro)return
 macro=value
 setSpin(false)
 if(value){
  if(portrait)overview()
  originalTilt=targetTilt;originalZoom=targetZoom
  targetTilt=+$('angle').value*Math.PI/180
  targetZoom=Math.max(1.035,zoom)
  optics.focus.set(.5,mode==='trees'?.55:.39)
 }else{
  targetTilt=originalTilt;targetZoom=originalZoom
 }
 $('lens').setAttribute('aria-pressed',String(value))
 document.body.classList.toggle('macro',value)
 $('focusHint').textContent=value?'轻点对焦':hint()
 panel(value);request()
}
$('lens').onclick=()=>setMacro(!macro)
$('settings').onclick=()=>{
 if(!macro)setMacro(true)
 else panel($('panel').hidden)
}
$('depth').oninput=()=>{$('blurValue').textContent=$('depth').value+'%';request()}
$('angle').oninput=()=>{
 targetTilt=+$('angle').value*Math.PI/180
 $('angleValue').textContent=$('angle').value+'°'
 request()
}
function syncTilt(){
 if(!macro)return
 $('angle').value=Math.round(targetTilt*180/Math.PI)
 $('angleValue').textContent=$('angle').value+'°';rangeFill($('angle'))
}
function refocus(x,y){
 optics.focus.set(x/innerWidth,1-y/innerHeight)
 const mark=$('focusMark')
 mark.style.left=x+'px';mark.style.top=y+'px'
 mark.animate([{opacity:1,scale:1.3},{opacity:1,scale:1,offset:.32},{opacity:0,scale:1}],{duration:820})
 request()
}
$('wind').oninput=()=>{
 const v=Number($('wind').value)
 wind.value=v/100
 $('strength').textContent=v+'%'
 $('wind').setAttribute('aria-valuetext',v?v+'%':'无风')
 request()
}
$('pause').onclick=()=>{
 paused=!paused
 const title=paused?'播放动效':'暂停动效'
 $('pause').title=title
 $('pause').setAttribute('aria-label',title)
 $('pause').querySelector('path').setAttribute('d',paused?'M7 4l12 8-12 8z':'M8 5v14M16 5v14')
 last=performance.now();request()
}
function setSpin(value){
 spin=value
 $('spin').setAttribute('aria-pressed',String(value))
 $('spin').setAttribute('aria-label',value?'停止旋转':'自动旋转')
 $('spin').querySelector('span').textContent=value?'停止旋转':'自动旋转'
 request()
}
$('approach').onclick=()=>{
 if(macro)setMacro(false)
 if(portrait)overview()
 else reset()
}
function reset(){
 if(!atGate){overview();return}
 if(macro)setMacro(false)
 frameGate(true)
 setSpin(false);targetYaw=yaw=gateYaw;targetTilt=tilt=gateTilt;targetZoom=zoom=1
 goalOffset.set(0,0);offset.copy(goalOffset)
 request()
}
function overview(){
 const fromGate=portrait
 frameGate(false)
 goalOffset.set(0,0)
 setSpin(false);targetYaw=Math.round((yaw-heading())/TAU)*TAU+heading();targetTilt=macro?+$('angle').value*Math.PI/180:home;targetZoom=macro?1.035:1
 if(fromGate){
  // Switch projections at the overview pose, above the ground plane.
  yaw=targetYaw;tilt=targetTilt;zoom=targetZoom;offset.copy(goalOffset)
 }
 optics.focus.set(.5,mode==='trees'?.55:.39)
}
$('reset').onclick=reset
$('spin').onclick=()=>setSpin(!spin)
const descriptions={
 '红枫':'横展的朱红枝冠','白桦':'白色树皮与橙叶','银杏':'金黄的扇形树冠','冷杉':'尖梢直立，枝层平展','落叶松':'金色稀疏针叶',
 '圆柏':'紧密的柱形树冠','栎树':'宽阔浑圆的树冠','山樱':'浅粉花簇','蓝杉':'蓝绿色针叶','云杉':'层叠的尖塔形树冠','黑松':'曲干与平展松枝'
}
let labelTimer
function inspectTree(e){
 const label=$('species')
 const tree=identify({x:e.clientX*2/innerWidth-1,y:1-e.clientY*2/innerHeight},camera)
 if(!tree)return
 label.firstElementChild.textContent=tree
 label.lastElementChild.textContent=descriptions[tree]
 label.hidden=false
 label.style.left=clamp(e.clientX,94,innerWidth-94)+'px'
 label.style.top=clamp(e.clientY-25,86,innerHeight-45)+'px'
 clearTimeout(labelTimer)
 labelTimer=setTimeout(()=>{label.hidden=true},2900)
}
const pointers=new Map()
let tap
function distance(){
 const [a,b]=pointers.values()
 return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1
}
function follow(on){
 if(on)day.close()
 if(mode!=='forest'||cloud.held)return
 if(macro)setMacro(false)
 if(walk.active)tour(false)
 tap=null;pointers.clear()
 for(const m of surfaces)m.geometry=m.userData.full
 if(on&&paused)$('pause').click()
 $('species').hidden=true
 setSpin(false)
 animal.open(on)
}
$('wolf').onclick=()=>follow(true)
$('return').onclick=()=>follow(false)
$('den').onclick=()=>animal.home()
function tour(on){
 if(on)day.close()
 if(on&&mode!=='forest'||cloud.held)return
 if(macro)setMacro(false)
 setSpin(false)
 tap=null;pointers.clear()
 for(const m of surfaces)m.geometry=m.userData.full
 canvas.style.cursor=''
 canvas.focus({preventScroll:true})
 walk.open(on)
}
$('walk').onclick=()=>tour(true)
$('leaveWalk').onclick=()=>tour(false)
canvas.onpointerdown=e=>{
 panel(false)
 $('species').hidden=true
 if(cloud.held)return
 canvas.setPointerCapture(e.pointerId)
 if(flight.active){tap=e;flight.start(e);return}
 if(!document.body.classList.contains('clean')&&!animal.active&&!walk.active&&!pointers.size&&cloud.down(e)){
  tap=null;setSpin(false)
  if(paused)$('pause').click()
  return
 }
 tap=pointers.size?null:e
 pointers.set(e.pointerId,e)
 setSpin(false)
}
canvas.onpointermove=e=>{
 if(flight.active){
  if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>5)tap=null
  flight.drag(e);return
 }
 if(!animal.active&&!walk.active&&cloud.move(e))return
 const p=pointers.get(e.pointerId)
 if(!p)return
 if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>5)tap=null
 const d=pointers.size>=2?distance():0
 pointers.set(e.pointerId,e)
 if(animal.active){
  const scale=3.2/Math.min(innerWidth,innerHeight)
  if(d)animal.zoom(d/distance())
  else animal.look((e.clientX-p.clientX)*scale,(e.clientY-p.clientY)*scale*.55)
  return
 }
 if(walk.active){
  const scale=2.2/Math.min(innerWidth,innerHeight)
  if(!d)walk.look((e.clientX-p.clientX)*scale,(e.clientY-p.clientY)*scale)
  return
 }
 if(d)targetZoom=clamp(targetZoom*distance()/d,.62,mode==='forest'?3.2:2.5)
 else if((e.shiftKey||e.buttons===2)&&(mode==='forest'||atGate&&!portrait)){
  const unit=(camera.top-camera.bottom)/camera.zoom/innerHeight
  goalOffset.x=clamp(goalOffset.x-(e.clientX-p.clientX)*unit,-7,7)
  goalOffset.y=clamp(goalOffset.y+(e.clientY-p.clientY)*unit,-5,5)
 }
 else{
  targetYaw-=(e.clientX-p.clientX)*5/min(innerWidth,innerHeight)
  targetTilt=clamp(targetTilt+(e.clientY-p.clientY)*.004,macro?.419:(portrait?-.24:atGate?.045:mode==='trees'?0:.408),macro?1.222:1.25)
  syncTilt()
 }
 request()
}
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
 if(flight.active){
  if(tap&&e.type==='pointerup'&&document.body.classList.contains('clean'))photo(false)
  flight.end(e);tap=null;return
 }
 if(cloud.up(e))return
 if(tap&&document.body.classList.contains('clean')&&e.type==='pointerup'){
  photo(false)
 }else if(!animal.active&&tap&&e.type==='pointerup'&&e.pointerId===tap.pointerId){
  if(walk.active)walk.toggle()
  else if(macro)refocus(e.clientX,e.clientY)
  else if(mode==='forest'){if(animal.hit(e,camera))follow(true);else inspectTree(e)}
 }
 tap=null;pointers.delete(e.pointerId)
}
canvas.ondblclick=()=>flight.active?flight.reset():animal.active?null:walk.active?walk.reset():reset
canvas.oncontextmenu=e=>{if(flight.active||mode==='forest'||atGate)e.preventDefault()}
canvas.addEventListener('wheel',e=>{
 e.preventDefault()
 if(cloud.held)return
 if(flight.active){flight.wheel(e.deltaY*(e.deltaMode?18:1));return}
 if(animal.active){animal.zoom(Math.exp(clamp(e.deltaY,-160,160)*.00165));return}
 if(walk.active){walk.step(-clamp(e.deltaY*(e.deltaMode?18:1),-180,180)*.00027);return}
 const next=clamp(targetZoom*Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-180,180)*.00145),.62,mode==='forest'?3.2:2.5)
 if(mode==='forest'||atGate&&!portrait){
  if(next>targetZoom&&next>1){
   const units=(camera.top-camera.bottom)*zoom/camera.zoom/innerHeight*(1/max(1,targetZoom)-1/next)
   goalOffset.x=clamp(goalOffset.x+(e.clientX-innerWidth*.5)*units,-7,7)
   goalOffset.y=clamp(goalOffset.y+(innerHeight*.5-e.clientY)*units,-5,5)
  }else if(next<targetZoom)goalOffset.multiplyScalar(clamp((next-1)/max(.001,targetZoom-1),0,1))
 }
 targetZoom=next
 request()
},{passive:false})
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.body.classList.contains('clean')){e.preventDefault();photo(false);return}
 if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){setFlight(!flight.active);return}
 if(e.key==='Escape'&&flight.active){setFlight(false);return}
 if(e.key==='Escape'){panel(false);if(animal.active)follow(false);if(walk.active&&mode!=='giants')tour(false);return}
 if(e.key.toLowerCase()==='h'&&!e.repeat&&!e.ctrlKey&&!e.metaKey)photo(!document.body.classList.contains('clean'))
 if(flight.active){flight.key(e);return}
 if(animal.active){animal.key(e);if(e.key==='Home')animal.home();return}
 if(walk.active){
  if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)walk.toggle()}
  if(e.target===$('distance')&&!(mode==='giants'&&['KeyW','KeyS'].includes(e.code)))return
  if(e.key==='Home')walk.reset()
  if(e.key==='ArrowLeft')walk.look(.12,0)
  if(e.key==='ArrowRight')walk.look(-.12,0)
  if(e.key==='ArrowUp'||e.key.toLowerCase()==='w')walk.step(.025)
  if(e.key==='ArrowDown'||e.key.toLowerCase()==='s')walk.step(-.025)
  return
 }
 if(e.target.tagName==='INPUT'&&!(seasons.contains(e.target)&&e.key==='Home')&&!['KeyW','KeyA','KeyS','KeyD'].includes(e.code))return
 if(cloud.held)return
 if(e.key.toLowerCase()==='c'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)cloud.reset()
 if(e.key==='Home')reset()
 if(mode==='forest'&&['KeyW','KeyA','KeyS','KeyD'].includes(e.code)&&!e.ctrlKey&&!e.metaKey&&!e.repeat){
  follow(true);animal.key(e);return
 }
 if(e.target===$('mode'))return
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault()
 setSpin(false)
 if(e.key==='ArrowLeft')targetYaw+=.15
 if(e.key==='ArrowRight')targetYaw-=.15
 if(e.key==='ArrowUp')targetTilt=min(1.25,targetTilt+.09)
 if(e.key==='ArrowDown')targetTilt=max(portrait?-.24:atGate?.045:mode==='trees'?0:.408,targetTilt-.09)
 if(macro){targetTilt=clamp(targetTilt,.419,1.222);syncTilt()}
})
window.addEventListener('resize',resize)
if(plans){
 const screen=window.frameElement?.groveLoading
 function open(id){
  screen?.start(sceneById[id])
  screen?.update(45,'铺设地形与植被')
  loadScene(id)
  if(screen){
   screen.update(92,'绘制光影')
   window.parent.requestAnimationFrame(()=>screen.finish())
  }
 }
 $('mode').onchange=e=>{open(e.target.value);canvas.focus()}
 open(document.body.dataset.preset||'forest')
}
