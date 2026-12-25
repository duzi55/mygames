import * as T from 'three'
import {air,scene,V,cos,sin,TAU} from '../presets/风格化的树/common.js'
import {light} from '../presets/风格化的树/light.js'
import {grove} from '../presets/风格化的树/forest.js'
import {inBounds,floorY,trail} from './grove.js'
import {instinct} from './instinct.js'
import {recipe} from '../library/catalog.js'
import {whiteWolf} from './wolf.js'

const clamp=T.MathUtils.clamp
const $=id=>document.getElementById(id)
const obstacles=grove.map(([name,x,z,h,w])=>{
 const pine=name==='黑松', maple=name==='红枫'
 return [x+(pine?.23:maple?.128:0)*w,z,.31+h*(pine||name==='栎树'?.051:maple?.044:.023)]
})
export function roam(canvas,request){
 const definition=recipe('animal.wolf').params
 const mind=instinct(obstacles),actor=whiteWolf(definition,floorY),wolf=actor.root,cam=new T.PerspectiveCamera(47,1,.045,65)
 const keys=new Set(),stick=new T.Vector2()
 let active=false,heading=2.59,phase=0,speed=0,effort=0,turn=0
 let az=0,elev=.285,dist=3.61,goalAz=az,goalElev=elev,goalDist=dist
 const pad=$('joystick')
 let held,entering=false
 function moveStick(e){
  if(held!==e.pointerId)return
  const box=pad.getBoundingClientRect()
  stick.set((e.clientX-box.left-box.width/2)/(.36*box.width),(e.clientY-box.top-box.height/2)/(.36*box.height)).clampLength(0,1)
  pad.firstElementChild.style.transform='translate('+stick.x*box.width*.31+'px,'+stick.y*box.height*.31+'px)'
  request()
 }
 function stop(){keys.clear();held=null;stick.set(0,0);pad.firstElementChild.style.transform='';effort=speed=0}
 pad.onpointerdown=e=>{held=e.pointerId;pad.setPointerCapture(held);moveStick(e)}
 pad.onpointermove=moveStick
 pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=e=>{if(held===e.pointerId){held=null;stick.set(0,0);pad.firstElementChild.style.transform=''}}
 window.addEventListener('blur',stop)
 const controls=['KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
 function key(e){
  if(!active||e.ctrlKey||e.metaKey||e.altKey||!controls.includes(e.code))return false
  if(e.target===$('hour')&&e.code.startsWith('Arrow'))return false
  e.preventDefault()
  keys.add(e.code);request();return true
 }
 window.addEventListener('keyup',e=>keys.delete(e.code))
 function home(){
  stop();mind.reset();heading=2.59;phase=turn=0
  const z=4.68,x=trail(z)
  wolf.position.set(x,floorY(x,z),z)
  az=goalAz=0;elev=goalElev=.275;dist=goalDist=3.51
  request()
 }
 function attach(forest){
  if(!forest){scene.remove(wolf);light.pelt.value.w=0;return}
  home();scene.add(wolf)
 }
 function open(value){
  active=value
  document.body.classList.toggle('following',active)
  stop();turn=0
  if(active)mind.takeover()
  air.value=active?1:0
  light.transmission.value.fill(0)
  entering=active
  canvas.focus({preventScroll:true})
  request()
 }
 function look(dx,dy){
  goalAz-=dx
  goalElev=clamp(goalElev+dy,.039,1.24);request()
 }
 function zoom(v){goalDist=clamp(goalDist*v,1.83,7.6);request()}
 function advance(dx,dz){
  const p=wolf.position
  let x=p.x+dx,z=p.z+dz
  // Slide around trunks and stay inside the feathered paper margin.
  for(const [tx,tz,r] of obstacles){
   const ox=x-tx,oz=z-tz,d=Math.hypot(ox,oz)
   if(d<r&&d>0){x=tx+ox*r/d;z=tz+oz*r/d}
  }
  if(!inBounds(x,z,.13)){
   const nx=x/(12.6*12.6),nz=z/(9.55*9.55)
   const d=Math.max(0,dx*nx+dz*nz)/(nx*nx+nz*nz)
   x-=d*nx;z-=d*nz
   if(!inBounds(x,z,.13))return 0
  }
  const travelled=Math.hypot(x-p.x,z-p.z)
  p.set(x,floorY(x,z),z)
  return travelled
 }
 // Project the trunks onto the camera-to-wolf segment. Above the first
 // branches test the canopy as well. Hide no part of the ground or path.
 function clearView(to,dt){
  const eye=cam.position,dx=eye.x-to.x,dz=eye.z-to.z
  const fade=light.transmission.value
  for(let i=0;i<grove.length;i++){
   const [species,x,z,h,w]=grove[i]
   const ox=x-to.x,oz=z-to.z
   const t=(ox*dx+oz*dz)/Math.max(.01,dx*dx+dz*dz)
   const k=clamp(t,0,1)
   const y=to.y+k*(eye.y-to.y)-floorY(x,z)
   const broad=['白桦','栎树','红枫','山樱','银杏'].includes(species)
   const crown=T.MathUtils.smoothstep(y/h,broad?.15:.04,broad?.53:.32)
   const gap=Math.hypot(ox-k*dx,oz-k*dz)-.41-.041*h-crown*w*.71
   const overlap=1-T.MathUtils.smoothstep(gap,-.09,.27)
   const between=T.MathUtils.smoothstep(t,0,.17)*(1-T.MathUtils.smoothstep(t,1.03,1.33))
   const hide=overlap*between*(1-T.MathUtils.smoothstep(y,h+.05,h+.57))
   const step=entering?1:dt*5.7
   fade[i]+=clamp(hide-fade[i],-step,step)
  }
  entering=false
 }
 function update(dt,time,walker){
  const p=wolf.position
  const ease=1-Math.exp(-dt*15)
  az+=(goalAz-az)*ease;elev+=(goalElev-elev)*ease;dist+=(goalDist-dist)*ease
  const down=(a,b)=>+(keys.has(a)||keys.has(b))
  const right=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stick.x
  const back=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')+stick.y
  const strength=Math.min(1,Math.hypot(right,back))
  const running=down('ShiftLeft','ShiftRight')||stick.length()>.87
  const manual=active&&strength>.065
  const action=mind.tick(dt,p,heading,effort,manual,light.sky.value.z)
  let desiredSpeed=manual?strength*(running?3.6:1.56):action.speed
  if(desiredSpeed>0){
   const want=manual?Math.atan2(back,right)-az:action.angle
   const diff=Math.atan2(sin(want-heading),cos(want-heading))
   const step=dt*(manual?10:2.68)
   heading+=clamp(diff,-step,step)
   desiredSpeed*=clamp(1.67-Math.abs(diff),0,1)
   turn+=(clamp(diff,-1,1)-turn)*ease
  }else turn*=1-ease
  speed+=(desiredSpeed-speed)*(manual?ease:1-Math.exp(-dt*8))
  let moved=0
  const count=Math.max(1,Math.ceil(speed*dt/.058))
  for(let i=0;i<count;i++)moved+=advance(cos(heading)*speed*dt/count,sin(heading)*speed*dt/count)
  phase+=moved*TAU/(1.21+.256*speed)
  effort+=(clamp(moved/Math.max(dt,.001),0,1)-effort)*ease
  wolf.rotation.y=-heading
  // In first-person mode, keep the animal in the world but avoid putting
  // the camera inside its fur when the player crosses its path.
  wolf.visible=!walker||Math.hypot(walker.position.x-p.x,walker.position.z-p.z)>1.15
  light.pelt.value.set(p.x,p.y,p.z,wolf.visible?1:0);light.wolfAxis.value.set(cos(heading),sin(heading))
  actor.pose(time*definition.pace,phase,effort,clamp((speed-1.5)/2.1,0,1),turn,action)
  if(!active)return
  const aspect=innerWidth/innerHeight
  cam.aspect=aspect
  cam.fov=clamp(48/Math.sqrt(aspect/1.5),39,76)
  cam.updateProjectionMatrix()
  const zoom=dist*(aspect<1?1+.45*(1-aspect):1)
  const target=V(p.x,p.y+.682,p.z)
  cam.position.set(p.x+sin(az)*cos(elev)*zoom,target.y+sin(elev)*zoom,p.z+cos(az)*cos(elev)*zoom)
  cam.position.y=Math.max(cam.position.y,floorY(cam.position.x,cam.position.z)+.44)
  clearView(target,dt)
  cam.lookAt(target);cam.updateMatrixWorld()
  return cam
 }
 function hit(e,eye){
  const q=wolf.position.clone();q.y+=.65;q.project(eye)
  return Math.hypot(e.clientX-(1+q.x)*innerWidth*.5,e.clientY-(1-q.y)*innerHeight*.5)<Math.max(19,innerHeight*eye.zoom*.88/(eye.top-eye.bottom))
 }
 return {attach,open,update,home,hit,look,zoom,key,stop,get active(){return active}}
}
