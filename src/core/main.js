import {viewCursor} from '../ui/view-cursor.js'
import {sceneOptions} from '../ui/scene-options.js'
import {measureScene,frameOverview} from '../camera/framing.js'
import {panel,rangeFill,describeScene,inspectTree} from '../ui/controls.js'
import {bindInput} from '../ui/input.js'
import {freeCamera} from '../camera/free-camera.js'
import {plans} from '../scenes/registry.js'
import {localLights} from '../lighting/local-lights.js'
import {soundtrack} from '../ui/soundtrack.js'
import {sceneById} from '../../library/scenes.js'
import {clearScene} from './resources.js'
import {bindRecorder} from '../ui/record-button.js'
import {groveSceneCapture,takeCamera} from './scene-recording.js'
import {light} from '../lighting/light.js'
import {treeShadows,paperShadow} from '../lighting/shadows.js'
import {sundial} from '../lighting/day.js'
import * as T from 'three'
import {scene,min,max,resetSeed,TAU} from '../materials/batches.js'

import {miniature} from './lens.js'
import {cloudControl} from '../environment/cloud.js'
import {clock,wind} from '../environment/wind.js'

const $=id=>document.getElementById(id)
const canvas=$('view')
viewCursor(canvas)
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
let shown=null,terrain,preparing
function setFlight(on,from=shown){
 if(on&&(!from||cloud.held))return
 day.close();panel(false)
 cancelGesture()
 $('species').hidden=true
 if(on){
  // A slider seek can precede this click in the same animation frame.
  // Resolve the requested rail pose without advancing time or replacing
  // an explicit recording camera.
  if(from===shown&&walk.active&&!animal.active)from=walk.update(0)
  animal.stop?.()
  flight.enter(from,view,terrain)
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
let startTake=window.frameElement?.groveStart
const startSeason=startTake?.season||document.body.dataset.season
for(const choice of seasons.querySelectorAll('input'))if(choice.value===startSeason)choice.checked=true
seasons.onchange=e=>{
 seasonPaint?.apply(e.target.value,!matchMedia('(prefers-reduced-motion: reduce)').matches)
 request()
}
let animateScene,farSky,flow,mode='camp',atGate=false,portrait=false
const closeCamera=new T.PerspectiveCamera(42,1,.1,80)
let view={}
const heading=()=>atGate?-.295:0
const gateYaw=.259,gateTilt=-.18
const hint=()=>atGate?'双击复位':view.woodland?'轻点识树':'拖云送风 · 松手停驻'
function frameGate(on){
 portrait=on
 $('approach').textContent=on?'回到全景':'阶前仰望'
 $('approach').setAttribute('aria-pressed',String(on))
}
export function loadScene(value,plan=plans[value]){
 preparing=null
 canvas.removeAttribute('aria-busy')
 if(flight.active)setFlight(false)
 shown=null;terrain=plan.floorY
 if(animal.active)follow(false)
 animal.attach?.(false)
 if(walk.active)tour(false)
 if(macro)setMacro(false)
 mode=value
 selectMusic(mode,sceneById[mode].silent)
 view=plan.view??{}
 atGate=!!view.gate
 frameGate(atGate)
 describeScene(canvas,view,sceneById[mode],hint())
 clearScene(scene)
 if(farSky)clearScene(farSky.scene)
 animateScene=flow=seasonPaint=null
 resetSeed()
 if(view.woodland&&!identify){
  animal=plan.roam(canvas,request)
  identify=plan.identify
 }
 if(plan.pathCamera)walk=plan.pathCamera(request,camera)
 const built=plan.build(seasons.querySelector(':checked').value,request)
 const {brush}=built
 farSky=built.sky
 animateScene=built.animate
 seasonPaint=built.seasonPaint
 document.body.classList.toggle('has-seasons',!!seasonPaint)
 flow=built.flow
 measureScene(scene,surfaces,bounds,view)
 cloud.attach(atGate||view.immersive?null:value,brush)
 if(view.pair)scene.add(paperShadow(8))
 lamps.attach(scene)
 shadows.attach(scene,built.shadowSpan??view.shadowSpan??16,view.shadowFrame)
 day.attach(view,plan.floorY)
 animal.attach?.(!!view.woodland)
 orbit.tilt=orbit.targetTilt=home=view.homeTilt??.475
 if(atGate)orbit.tilt=orbit.targetTilt=gateTilt
 orbit.yaw=orbit.targetYaw=atGate?gateYaw:heading();orbit.zoom=orbit.targetZoom=1;slowFrames=0
 orbit.offset.set(0,0);orbit.goalOffset.set(0,0)
 if(view.immersive){
  walk.open(true)
 }
 setSpin(false);resize()
 if(view.startFree){
  shown=walk.update(0)
  setFlight(true)
 }
 // A scene may resolve only the detail visible in its first camera.
 // A newer selection cancels installation into the retired scene.
 if(built.prepare&&shown){
  const current=()=>preparing===built
  preparing=built
  canvas.setAttribute('aria-busy','true')
  return built.prepare(shown,current).finally(()=>{
   if(!current())return
   preparing=null
   canvas.removeAttribute('aria-busy')
   request()
  })
 }
}
const orbit={offset:new T.Vector2(),goalOffset:new T.Vector2(),
 yaw:0,tilt:.475,zoom:1,targetYaw:0,targetTilt:.475,targetZoom:1}
let slowFrames=0,paused=false,elapsed=0
const hints=document.querySelector('footer')
const touch=matchMedia('(pointer:coarse)').matches
if(touch)$('zoomHint').textContent='双指缩放'
let home=.475
const clamp=T.MathUtils.clamp
let capturing=false,spin=false,frame=0,last=0,liveFrame,liveActive=false
function resize(){
 if(capturing)return
 const a=innerWidth/innerHeight
 const h=atGate?max(18.1,16.45/a):view.woodland?max(21.8,28.7/a):view.pair?max(8.48,10.25/a):max(12.35,15.65/a,innerHeight<530?13:0)
 camera.left=-a*h/2;camera.right=a*h/2
 camera.top=h/2;camera.bottom=-h/2
 const dpr=touch?(view.touchDpr??2):2
 renderer.setPixelRatio(min(devicePixelRatio,dpr,Math.sqrt(3700000/(innerHeight*innerWidth))))
 renderer.setSize(innerWidth,innerHeight,false)
 light.canvasHeight.value=canvas.height
 request()
}
function request(){if(!frame)frame=requestAnimationFrame(render)}
function render(now){
 frame=0
 if(capturing||preparing)return
 drawScene(now)
 if(startTake&&shown){
  // The web loader imports the runtime before the requested scene is ready.
  // Transfer a free shot only after that scene has its own primary camera.
  const take=startTake
  startTake=null
  beginLive(take)
 }
 if(liveFrame){liveFrame();request()}
}
function drawScene(now){
 const delta=max(0,(now-last)/1000),dt=min(.15,delta);last=now
 if(!paused)elapsed+=min(.22,delta)
 clock.value=elapsed
 const changingSeason=seasonPaint?.tick(now)
 day.tick(paused?0:dt)
 cloud.update(elapsed,dt,paused)
 // Suspend rail progress, spin and follow input while the separate
 // perspective camera is in use. Keep the world and seasons alive.
 if(flight.active){
  const {eye,moving}=flight.update(dt)
  if(view.woodland&&!animal.active)animal.update(paused?0:dt,elapsed,eye)
  day.sync(eye.rotation.y)
  const night=(walk.active||animal.active)?light.sky.value.z:0
  if(paper&&!portrait&&!night)renderer.setClearColor(0xffffff,1)
  else renderer.setClearColor(0x14233c,night)
  flow?.(elapsed);animateScene?.(elapsed,eye);lamps.update();shadows.update()
  const interacting=!view.immersive&&(moving||day.dragging)
  if(interacting&&delta>.067)slowFrames++
  for(const m of surfaces)m.geometry=(interacting&&slowFrames>=3&&m.userData.draft)||m.userData.full
  optics.render(scene,eye,0,farSky)
  if(!paused||changingSeason)request()
  return
 }
 const walker=walk.active&&walk.update(dt)
 const followCamera=view.woodland&&animal.update(paused?0:dt,elapsed,walker)
 const night=(walk.active||animal.active)?light.sky.value.z:0
 if(paper&&!portrait&&!macro&&!night)renderer.setClearColor(0xffffff,1)
 else renderer.setClearColor(0x14233c,night)
 if(walk.active||animal.active){
  const eye=animal.active?followCamera:walker
  shown=eye
  if(view.immersive)day.sync(eye.rotation.y)
  animateScene?.(elapsed,eye)
  if(view.localLights)lamps.update()
  shadows.update()
  optics.render(scene,eye,0,farSky)
  if(!paused)request()
  return
 }
 const ease=1-Math.exp(-max(.008,dt)*19)
 if(spin)orbit.targetYaw+=dt*.24
 orbit.yaw+=(orbit.targetYaw-orbit.yaw)*ease
 orbit.tilt+=(orbit.targetTilt-orbit.tilt)*ease
 orbit.zoom+=(orbit.targetZoom-orbit.zoom)*ease
 orbit.offset.lerp(orbit.goalOffset,ease)
 const pending=orbit.offset.distanceTo(orbit.goalOffset)+Math.abs(orbit.targetYaw-orbit.yaw)+Math.abs(orbit.targetTilt-orbit.tilt)+Math.abs(orbit.targetZoom-orbit.zoom)>.00015
 if(!pending){orbit.offset.copy(orbit.goalOffset);orbit.yaw=orbit.targetYaw;orbit.tilt=orbit.targetTilt;orbit.zoom=orbit.targetZoom}
 day.sync(orbit.yaw)
 frameOverview(camera,bounds,view,orbit.yaw,orbit.tilt,orbit.zoom,orbit.offset,portrait?closeCamera:null)
 flow?.(elapsed);animateScene?.(elapsed,camera)
 lamps.update()
 shadows.update()
 const moving=pending||spin
 // Keep the same shadow casters while the main pass uses fewer dabs.
 // Releasing the sun requests one full-quality frame even when paused.
 const interacting=moving||atGate&&day.dragging
 if(interacting&&delta>.067)slowFrames++
 const draft=interacting&&slowFrames>=3
 for(const m of surfaces)m.geometry=(draft&&m.userData.draft)||m.userData.full
 hints.style.opacity=orbit.zoom>1.06?'0':'1'
 document.body.classList.toggle('closeup',orbit.zoom>1.15)
 shown=portrait?closeCamera:camera
 if(portrait){
  optics.portrait(scene,closeCamera)
 }else optics.render(scene,camera,macro?Number($('depth').value)/100:0)

 if(!paused||moving||changingSeason)request()
}
function setMacro(value){
 if(value===macro)return
 macro=value
 setSpin(false)
 if(value){
  if(portrait)overview()
  originalTilt=orbit.targetTilt;originalZoom=orbit.targetZoom
  orbit.targetTilt=+$('angle').value*Math.PI/180
  orbit.targetZoom=Math.max(1.035,orbit.zoom)
  optics.focus.set(.5,view.pair?.55:.39)
 }else{
  orbit.targetTilt=originalTilt;orbit.targetZoom=originalZoom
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
 orbit.targetTilt=+$('angle').value*Math.PI/180
 $('angleValue').textContent=$('angle').value+'°'
 request()
}
function syncTilt(){
 if(!macro)return
 $('angle').value=Math.round(orbit.targetTilt*180/Math.PI)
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
 setSpin(false);orbit.targetYaw=orbit.yaw=gateYaw;orbit.targetTilt=orbit.tilt=gateTilt;orbit.targetZoom=orbit.zoom=1
 orbit.goalOffset.set(0,0);orbit.offset.copy(orbit.goalOffset)
 request()
}
function overview(){
 const fromGate=portrait
 frameGate(false)
 orbit.goalOffset.set(0,0)
 setSpin(false);orbit.targetYaw=Math.round((orbit.yaw-heading())/TAU)*TAU+heading();orbit.targetTilt=macro?+$('angle').value*Math.PI/180:home;orbit.targetZoom=macro?1.035:1
 if(fromGate){
  // Switch projections at the overview pose, above the ground plane.
  orbit.yaw=orbit.targetYaw;orbit.tilt=orbit.targetTilt;orbit.zoom=orbit.targetZoom;orbit.offset.copy(orbit.goalOffset)
 }
 optics.focus.set(.5,view.pair?.55:.39)
}
$('reset').onclick=reset
$('spin').onclick=()=>setSpin(!spin)
function follow(on){
 if(on)day.close()
 if(!view.woodland||cloud.held)return
 if(macro)setMacro(false)
 if(walk.active)tour(false)
 cancelGesture()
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
 if(on&&!view.woodland||cloud.held)return
 if(macro)setMacro(false)
 setSpin(false)
 cancelGesture()
 for(const m of surfaces)m.geometry=m.userData.full
 canvas.style.cursor=''
 canvas.focus({preventScroll:true})
 walk.open(on)
}
$('walk').onclick=()=>tour(true)
$('leaveWalk').onclick=()=>tour(false)
const cancelGesture=bindInput({canvas,flight,cloud,camera,seasons,orbit,
 panel,setSpin,syncTilt,photo,refocus,follow,inspectTree,reset,setFlight,tour,request,
 state:{
  get animal(){return animal},get walk(){return walk},get view(){return view},
  get macro(){return macro},get portrait(){return portrait},get atGate(){return atGate},
  get paused(){return paused},get identify(){return identify}
 }
})
window.addEventListener('resize',resize)
if(plans){
 sceneOptions($('mode'),sceneById)
 const screen=window.frameElement?.groveLoading
 async function open(id){
  screen?.start(sceneById[id])
  screen?.update(45,'铺设地形与植被')
  await loadScene(id)
  if(screen&&id===mode&&!preparing){
   screen.update(92,'绘制光影')
   window.parent.requestAnimationFrame(()=>screen.finish())
  }
 }
 $('mode').onchange=e=>{open(e.target.value);canvas.focus()}
 open(document.body.dataset.preset||'forest')
}

function liveScene(audio,muted){
 const wasDisabled=$('mode').disabled
 return {
  source:canvas,
  listen(fn){liveFrame=fn;request();return ()=>{if(liveFrame===fn)liveFrame=null}},
  setActive(active,snapshot,season){
   liveActive=active;audio.muted=active||muted
   document.body.classList.toggle('live-take',active)
   $('mode').disabled=active||wasDisabled
   if(active&&snapshot)setFlight(true,takeCamera(snapshot))
   if(active&&season&&seasonPaint){
    for(const choice of seasons.querySelectorAll('input'))if(choice.value===season)choice.checked=true
    seasonPaint.apply(season)
   }
   canvas.focus({preventScroll:true});request()
  }
 }
}
async function beginLive(take){
 const audio=window.frameElement?.grovePlayer?.audio||$('score')
 try{
  const {liveToolbar}=await import('../ui/scene-live.js')
  liveToolbar({live:liveScene(audio,take.muted),config:take.config,title:sceneById[mode].name,view:take.view})
 }catch(error){
  audio.muted=take.muted
  console.error(error)
  alert('实录工具加载失败，请从场景的「录制」按钮重试')
 }
}
bindRecorder($('captureScene'),()=>{
 if(!shown||capturing||liveActive)return
 flight.stop()
 const eye=flight.active?flight.update(0).eye:shown
 const pivot=eye===camera||eye===closeCamera?
  eye.getWorldDirection(new T.Vector3()).multiplyScalar(eye.userData.focusDistance).add(eye.position).toArray():null
 const depth=eye===camera&&macro?Number($('depth').value)/100:0
 const close=eye===closeCamera
 const audio=window.frameElement?.grovePlayer?.audio||$('score')
 const playing=!audio.paused,muted=audio.muted
 const adapter=groveSceneCapture({
  renderer,camera:eye,pivot,flow,animate:animateScene,lamps,shadows,seasonPaint,
  draw(cam){if(close)optics.portrait(scene,cam);else optics.render(scene,cam,depth,farSky)},
  elapsed,paused,lightEnabled:view.daylight!==false,
  restore(){
   audio.muted=muted;capturing=false
   last=performance.now();resize()
  }
 })
 audio.muted=true;capturing=true
 return {
  adapter,title:sceneById[mode].name,
  live:liveScene(audio,muted),
  asset:{kind:'scene',id:mode,version:1,depth,close,season:seasons.querySelector(':checked').value},
  settings:{motion:'still',start:adapter.angle,end:adapter.angle+30,
   song:playing?audio.dataset.track:'',volume:Math.round(audio.volume*100)}
 }
})
