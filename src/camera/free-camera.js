import * as T from 'three'

// Keep the rail, orbit and follow cameras untouched. In particular, the
// projection shift on the trail is part of the composition at take-over.
export function freeCamera(request){
 const eye=new T.PerspectiveCamera(),home=new T.PerspectiveCamera()
 const keys=new Set(),stick=new T.Vector2(),motion=new T.Vector3()
 const pad=document.getElementById('flightPad'),lifts=document.querySelectorAll('[data-lift]')
 const clamp=T.MathUtils.clamp
 let profile,active=false,terrain,immersive=false,bounds,speed,held=null,drag=null,changed=false
 const controls=['KeyW','KeyS','KeyA','KeyD','KeyE','KeyQ','ShiftLeft','ShiftRight']
 function reset(){
  eye.copy(home)
  eye.rotation.reorder('YXZ')
  changed=true;request()
 }
 function enter(from,view,floorY){
  active=true
  profile=view.flight
  immersive=!!view.immersive
  terrain=immersive?floorY:null
  if(from.isPerspectiveCamera)home.copy(from)
  else{
   // Match the span of the miniature at the orbit pivot.
   home.clearViewOffset()
   home.zoom=1;home.fov=50
   home.position.copy(from.position);home.quaternion.copy(from.quaternion)
   const dist=from.top/from.zoom/Math.tan(home.fov*Math.PI/360)
   home.translateZ(dist-22)
  }
  home.far=view.far??Math.max(100,home.position.length()+60)
  bounds=view.flightBounds??[-10,10,-26,17]
  home.near=.028
  speed=immersive?(view.flightSpeed??1.02):Math.max(1.9,Math.min(8,home.position.length()*.24))
  reset()
 }
 function movePad(e){
  if(e.pointerId!==held)return
  const b=pad.getBoundingClientRect()
  stick.set(e.clientX-b.x-b.width/2,e.clientY-b.y-b.height/2).divideScalar(b.width*.32).clampLength(0,1)
  pad.firstElementChild.style.transform='translate('+stick.x*92+'%,'+stick.y*92+'%)'
  request()
 }
 function center(){
  held=null;stick.set(0,0);pad.firstElementChild.style.transform=''
 }
 pad.onpointerdown=e=>{
  if(held!==null)return
  held=e.pointerId;pad.setPointerCapture(held);movePad(e)
 }
 pad.onpointermove=movePad
 pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=e=>{if(held===e.pointerId)center()}
 const lifting=new Map()
 for(const button of lifts){
  button.onpointerdown=e=>{
   button.setPointerCapture(e.pointerId)
   lifting.set(e.pointerId,Number(button.dataset.lift));request()
  }
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=e=>lifting.delete(e.pointerId)
 }
 function stop(){
  keys.clear();lifting.clear();center();drag=null
 }
 window.addEventListener('blur',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 window.addEventListener('keyup',e=>keys.delete(e.code))
 function key(e){
  if(e.ctrlKey||e.altKey||e.metaKey)return
  if(e.code==='Home'){e.preventDefault();reset()}
  if(!controls.includes(e.code))return
  e.preventDefault();keys.add(e.code);request()
 }
 function look(dx,dy){
  const k=2.25/Math.min(innerWidth,innerHeight)
  eye.rotation.y-=dx*k
  eye.rotation.x=clamp(eye.rotation.x-dy*k,-1.54,1.54)
  changed=true;request()
 }
 function translate(x,y,z,d){
  motion.set(x,0,z).clampLength(0,1)
  if(terrain){
   // Retain height above the sloping path while strafing off the rail.
   const p=eye.position,h=p.y-terrain(p.x,p.z)
   motion.applyAxisAngle(T.Object3D.DEFAULT_UP,eye.rotation.y)
   const nextX=clamp(p.x+motion.x*d,bounds[0],bounds[1])
   const nextZ=clamp(p.z+motion.z*d,bounds[2],bounds[3])
   // Slide along the masonry. Substeps keep a fast strafe clear of corners.
   const steps=Math.max(1,Math.ceil(Math.hypot(nextX-p.x,nextZ-p.z)/.27))
   const dx=(nextX-p.x)/steps,dz=(nextZ-p.z)/steps
   for(let i=0;i<steps;i++){
    if(!profile?.blocked?.(p.x+dx,p.z,p.y))p.x+=dx
    if(!profile?.blocked?.(p.x,p.z+dz,p.y))p.z+=dz
   }
   const height=terrain(p.x,p.z)+clamp(h+y*d,profile?.minHeight??.085,profile?.maxHeight??16)
   if(height>=p.y||!profile?.blocked?.(p.x,p.z,height))p.y=height
  }else{
   eye.position.addScaledVector(motion.applyQuaternion(eye.quaternion),d)
   eye.position.y+=y*d
  }
  changed=true
 }
 function update(dt){
  const down=k=>Number(keys.has(k))
  const x=down('KeyD')-down('KeyA')+stick.x,z=down('KeyS')-down('KeyW')+stick.y
  let y=down('KeyE')-down('KeyQ')
  for(const lift of lifting.values())y+=lift
  if(x||y||z){
   const fast=keys.has('ShiftLeft')||keys.has('ShiftRight')
   translate(x,y,z,speed*Math.min(.1,dt)*(fast?3:1))
  }
  const moving=changed
  if(moving)request()
  changed=false
  const v=home.view
  if(profile?.frame)profile.frame(eye,innerWidth/innerHeight,eye.position)
  else if(v?.enabled)eye.setViewOffset(innerWidth,innerHeight,innerWidth*v.offsetX/v.fullWidth,innerHeight*v.offsetY/v.fullHeight,innerWidth,innerHeight)
  eye.aspect=innerWidth/innerHeight
  eye.updateProjectionMatrix();eye.updateMatrixWorld()
  return {eye,moving}
 }
 return {get active(){return active},enter,exit(){active=false;stop()},stop,key,reset,update,
  wheel(d){translate(0,0,Math.sign(d),speed*Math.min(Math.abs(d),180)*.0018);request()},
  start(e){if(!drag)drag=e},
  drag(e){
   if(drag?.pointerId!==e.pointerId)return
   look(e.clientX-drag.clientX,e.clientY-drag.clientY);drag=e
  },
  end(e){if(drag?.pointerId===e.pointerId)drag=null}
 }
}
