import * as T from 'three'
import {air} from '../materials/batches.js'
export function routeCamera(request,overview,trail,floorY,metresPerUnit=1,profile={}){
 const immersive=metresPerUnit!==1||!!profile.frame

 // Arc length along the actual painted path, independent of the viewing direction.
 const startZ=profile.startZ??8.87,endZ=profile.endZ??(startZ-(immersive?18:13.57))
 const route=[{z:startZ,s:0}]
 for(let i=1;i<=400;i++){
  const z=startZ-(startZ-endZ)*i/400,prev=route.at(-1)
  route.push({z,s:prev.s+Math.hypot(z-prev.z,trail(z)-trail(prev.z))})
 }
 const length=route.at(-1).s
 function point(t){
  const s=length*T.MathUtils.clamp(t,0,1)
  const i=route.findIndex(p=>p.s>=s)
  const a=route[Math.max(i-1,0)],b=route[i]
  const z=i?T.MathUtils.lerp(a.z,b.z,(s-a.s)/(b.s-a.s)):a.z
  return z
 }
 function eye(z){
  if(profile.eyeY)return profile.eyeY(z)
  const y=q=>floorY(trail(q),q)
  return (y(z-.32)+2*y(z)+y(z+.32))*.25+(immersive?1.59/metresPerUnit:1.35)
 }

 const cam=new T.PerspectiveCamera(63,1,.055,65)
 const $=id=>document.getElementById(id)
 const bar=$('distance'),button=$('playWalk')
 const origin=new T.Vector3(),focus=new T.Vector3(),start=new T.Quaternion()
 let entry=1
 let active=false,playing=false,progress=0,angle=0,pitch=0,goalAngle=0,goalPitch=0
 function play(value){
  playing=value
  if(value&&progress>=1)progress=0
  const label=playing?'暂停漫步':progress>=1?'重新漫步':'继续漫步'
  button.title=label;button.setAttribute('aria-label',label)
  button.querySelector('path').setAttribute('d',playing?'M8 5v14M16 5v14':progress>=1?'M4 11a8 8 0 1 1 2 7M4 4v7h7':'M7 4l12 8-12 8z')
  request()
 }
 function seek(value){
  entry=1
  progress=T.MathUtils.clamp(value,0,1);play(false)
 }
 function look(dx,dy){
  goalAngle+=dx
  goalPitch=T.MathUtils.clamp(goalPitch+dy,-1.03,1.45)
  request()
 }
 function reset(){goalAngle=goalPitch=0;request()}
 function toggle(){play(!playing)}
 function open(value){
  active=value
  document.body.classList.toggle('walking',value)
  air.value=0
  if(value){
   origin.set(0,0,-22).applyMatrix4(overview.matrixWorld)
   start.copy(overview.quaternion)
   entry=immersive||matchMedia('(prefers-reduced-motion: reduce)').matches?1:0
   progress=angle=pitch=0;reset()
   $('species').hidden=true
  }
  play(value&&!immersive)
 }
 function update(dt){
  if(playing&&entry<1)entry=Math.min(1,entry+dt/2.3)
  else if(playing){
   progress=Math.min(1,progress+dt/(immersive?length*metresPerUnit/(profile.speed??1.42):28))
   if(progress>=1)play(false)
  }
  bar.value=Math.round(progress*1000)
  bar.style.setProperty('--fill',progress*100+'%')
  bar.setAttribute('aria-valuetext',Math.round(progress*100)+'%')
  const z=point(progress)
  const ease=1-Math.exp(-dt*12)
  angle+=(goalAngle-angle)*ease;pitch+=(goalPitch-pitch)*ease
  const aspect=innerWidth/innerHeight
  cam.aspect=aspect
  cam.fov=profile.fov?.(aspect,progress)??(immersive?T.MathUtils.clamp(35/Math.sqrt(aspect),34,44):T.MathUtils.clamp(66/Math.sqrt(aspect/1.54),55,91))

  // Look through a bend, averaging nearby tangents so turns start gently.
  const lookZ=z-(profile.lookAhead??(immersive?6.5:2.42))
  const aimX=(trail(lookZ-.65)+trail(lookZ+.65)+2*trail(lookZ))*.25
  const heading=Math.atan2(aimX-trail(z),z-lookZ)*(immersive?T.MathUtils.smoothstep(progress,0,.34):1)
  cam.position.set(trail(z),eye(z),z)
  // Raise the crop instead of pitching the lens up. Vertical trunks
  // remain parallel while the path falls in the lower third.
  if(immersive){
   const shift=profile.shift?.(aspect,progress)??T.MathUtils.clamp(.29-.14*aspect,.075,.21)
   cam.setViewOffset(innerWidth,innerHeight,0,-innerHeight*shift,innerWidth,innerHeight)
  }
  const tilt=profile.pitch?.(progress,aspect)??(immersive?-.10*T.MathUtils.smoothstep(progress,0,.29):-.102)
  cam.rotation.set(pitch+tilt,angle-(profile.heading?.(progress,heading)??heading),0,'YXZ')
  profile.frame?.(cam,progress,angle,pitch)
  // Match the overview scale and orbit centre at take-off, then lower the
  // eye to the trail as the field of view opens up. No background plate.
  air.value=T.MathUtils.smoothstep(entry,.61,1)
  if(entry<1){
   const k=T.MathUtils.smoothstep(entry,0,1)
   focus.set(0,0,-2.45).applyQuaternion(cam.quaternion).add(cam.position)
   focus.lerpVectors(origin,focus,k)
   const halfHeight=overview.top/overview.zoom
   const halfFov=cam.fov*Math.PI/360
   const field=T.MathUtils.lerp(.054,halfFov,k)
   cam.fov=field*360/Math.PI
   const dist=T.MathUtils.lerp(halfHeight,2.45*Math.tan(halfFov),k)/Math.tan(field)
   cam.quaternion.slerp(start,1-k)
   cam.position.set(0,0,dist).applyQuaternion(cam.quaternion).add(focus)
  }
  cam.far=entry<1?Math.max(80,cam.position.length()+45):(profile.far??65)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  if(playing||Math.abs(goalAngle-angle)+Math.abs(goalPitch-pitch)>.0001)request()
  return cam
 }
 bar.oninput=()=>seek(+bar.value/1000)
 button.onclick=toggle
 $('centerWalk').onclick=reset
 return {open,update,toggle,look,reset,step:dt=>seek(progress+dt),get active(){return active},
  get moving(){return playing||Math.abs(goalAngle-angle)+Math.abs(goalPitch-pitch)>.0001}}
}
