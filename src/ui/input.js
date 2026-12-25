const $=id=>document.getElementById(id)
const {min,max}=Math
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))

export function bindInput({canvas,flight,cloud,camera,seasons,orbit,state,
 panel,setSpin,syncTilt,photo,refocus,follow,inspectTree,reset,setFlight,tour,request}){
 const pointers=new Map()
 let tap
 function distance(){
  const [a,b]=pointers.values()
  return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1
 }
 canvas.onpointerdown=e=>{
  panel(false)
  $('species').hidden=true
  if(cloud.held)return
  canvas.setPointerCapture(e.pointerId)
  if(flight.active){tap=e;flight.start(e);return}
  if(!document.body.classList.contains('clean')&&!state.animal.active&&!state.walk.active&&!pointers.size&&cloud.down(e)){
   tap=null;setSpin(false)
   if(state.paused)$('pause').click()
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
  if(!state.animal.active&&!state.walk.active&&cloud.move(e))return
  const p=pointers.get(e.pointerId)
  if(!p)return
  if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>5)tap=null
  const d=pointers.size>=2?distance():0
  pointers.set(e.pointerId,e)
  if(state.animal.active){
   const scale=3.2/Math.min(innerWidth,innerHeight)
   if(d)state.animal.zoom(d/distance())
   else state.animal.look((e.clientX-p.clientX)*scale,(e.clientY-p.clientY)*scale*.55)
   return
  }
  if(state.walk.active){
   const scale=2.2/Math.min(innerWidth,innerHeight)
   if(!d)state.walk.look((e.clientX-p.clientX)*scale,(e.clientY-p.clientY)*scale)
   return
  }
  if(d)orbit.targetZoom=clamp(orbit.targetZoom*distance()/d,.62,state.view.woodland?3.2:2.5)
  else if((e.shiftKey||e.buttons===2)&&(state.view.woodland||state.atGate&&!state.portrait)){
   const unit=(camera.top-camera.bottom)/camera.zoom/innerHeight
   orbit.goalOffset.x=clamp(orbit.goalOffset.x-(e.clientX-p.clientX)*unit,-7,7)
   orbit.goalOffset.y=clamp(orbit.goalOffset.y+(e.clientY-p.clientY)*unit,-5,5)
  }
  else{
   orbit.targetYaw-=(e.clientX-p.clientX)*5/min(innerWidth,innerHeight)
   orbit.targetTilt=clamp(orbit.targetTilt+(e.clientY-p.clientY)*.004,state.macro?.419:(state.portrait?-.24:state.atGate?.045:state.view.pair?0:.408),state.macro?1.222:1.25)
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
  }else if(!state.animal.active&&tap&&e.type==='pointerup'&&e.pointerId===tap.pointerId){
   if(state.walk.active)state.walk.toggle()
   else if(state.macro)refocus(e.clientX,e.clientY)
   else if(state.view.woodland){if(state.animal.hit(e,camera))follow(true);else inspectTree(e,camera,state.identify)}
  }
  tap=null;pointers.delete(e.pointerId)
 }
 canvas.ondblclick=()=>flight.active?flight.reset():state.animal.active?null:state.walk.active?state.walk.reset():reset()
 canvas.oncontextmenu=e=>{if(flight.active||state.view.woodland||state.atGate)e.preventDefault()}
 canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  if(cloud.held)return
  if(flight.active){flight.wheel(e.deltaY*(e.deltaMode?18:1));return}
  if(state.animal.active){state.animal.zoom(Math.exp(clamp(e.deltaY,-160,160)*.00165));return}
  if(state.walk.active){state.walk.step(-clamp(e.deltaY*(e.deltaMode?18:1),-180,180)*.00027);return}
  const next=clamp(orbit.targetZoom*Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-180,180)*.00145),.62,state.view.woodland?3.2:2.5)
  if(state.view.woodland||state.atGate&&!state.portrait){
   if(next>orbit.targetZoom&&next>1){
    const units=(camera.top-camera.bottom)*orbit.zoom/camera.zoom/innerHeight*(1/max(1,orbit.targetZoom)-1/next)
    orbit.goalOffset.x=clamp(orbit.goalOffset.x+(e.clientX-innerWidth*.5)*units,-7,7)
    orbit.goalOffset.y=clamp(orbit.goalOffset.y+(innerHeight*.5-e.clientY)*units,-5,5)
   }else if(next<orbit.targetZoom)orbit.goalOffset.multiplyScalar(clamp((next-1)/max(.001,orbit.targetZoom-1),0,1))
  }
  orbit.targetZoom=next
  request()
 },{passive:false})
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.body.classList.contains('clean')){e.preventDefault();photo(false);return}
  if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){setFlight(!flight.active);return}
  if(e.key==='Escape'&&flight.active){setFlight(false);return}
  if(e.key==='Escape'){panel(false);if(state.animal.active)follow(false);if(state.walk.active&&!state.view.immersive)tour(false);return}
  if(e.key.toLowerCase()==='h'&&!e.repeat&&!e.ctrlKey&&!e.metaKey)photo(!document.body.classList.contains('clean'))
  if(flight.active){flight.key(e);return}
  if(state.animal.active){state.animal.key(e);if(e.key==='Home')state.animal.home();return}
  if(state.walk.active){
   if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)state.walk.toggle()}
   if(e.target===$('distance')&&!(state.view.immersive&&['KeyW','KeyS'].includes(e.code)))return
   if(e.key==='Home')state.walk.reset()
   if(e.key==='ArrowLeft')state.walk.look(.12,0)
   if(e.key==='ArrowRight')state.walk.look(-.12,0)
   if(e.key==='ArrowUp'||e.key.toLowerCase()==='w')state.walk.step(.025)
   if(e.key==='ArrowDown'||e.key.toLowerCase()==='s')state.walk.step(-.025)
   return
  }
  if(e.target.tagName==='INPUT'&&!(seasons.contains(e.target)&&e.key==='Home')&&!['KeyW','KeyA','KeyS','KeyD'].includes(e.code))return
  if(cloud.held)return
  if(e.key.toLowerCase()==='c'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)cloud.reset()
  if(e.key==='Home')reset()
  if(state.view.woodland&&['KeyW','KeyA','KeyS','KeyD'].includes(e.code)&&!e.ctrlKey&&!e.metaKey&&!e.repeat){
   follow(true);state.animal.key(e);return
  }
  if(e.target===$('mode'))return
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault()
  setSpin(false)
  if(e.key==='ArrowLeft')orbit.targetYaw+=.15
  if(e.key==='ArrowRight')orbit.targetYaw-=.15
  if(e.key==='ArrowUp')orbit.targetTilt=min(1.25,orbit.targetTilt+.09)
  if(e.key==='ArrowDown')orbit.targetTilt=max(state.portrait?-.24:state.atGate?.045:state.view.pair?0:.408,orbit.targetTilt-.09)
  if(state.macro){orbit.targetTilt=clamp(orbit.targetTilt,.419,1.222);syncTilt()}
 })
 return ()=>{tap=null;pointers.clear()}
}
