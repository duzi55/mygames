import * as T from 'three'

// A new, independently timed updraft or dissipation event for each part of
// the bank. Random access works for large time steps and replay with a seed.
export function cloudRandom(seed,slot){
 let k=Math.imul(slot+1,0x9e3779b1)^seed
 k=Math.imul(k^(k>>>16),0x7feb352d)
 k=Math.imul(k^(k>>>15),0x846ca68b)
 return ((k^(k>>>16))>>>0)/4294967296
}
// Optional whole-bank cycle. Boundary jitter varies the lifetime of each
// front. Both neighbours are clear where their travel origins change.
export function cloudEvent(seed,seconds){
 const period=53+41*cloudRandom(seed,13)
 const now=seconds+period*(.505+.055*cloudRandom(seed,3))
 const start=i=>period*(i+.18*cloudRandom(seed+79,i))
 let index=Math.floor(now/period)
 if(start(index)>now)index--
 const age=now-start(index),duration=start(index+1)-start(index)
 const u=age/duration
 const growing=T.MathUtils.smoothstep(u,.04,.17+.15*cloudRandom(seed+39,index))
 const drying=T.MathUtils.smoothstep(u,.57+.17*cloudRandom(seed+41,index),.97)
 return {index,age,duration,coverage:growing*(1-drying)}
}

export function cloudWeather(body,params,form,root=body){
 const {seed,cloudCover,cloudShade,opticalDepth}=params
 const {zones,shear,cover,shadeStrength,thickness}=body.material.uniforms
 const pace={cumulus:1,swept:1,stratus:1.37,fair:.91,fractus:.52,cirrus:1.24}[form]
 const events=Array.from(zones.value,(_,i)=>({
  period:pace*(9+cloudRandom(seed,i)*14),
  key:seed+7927*(i+1)
 }))
 const shearScale={cumulus:.055,swept:.07,stratus:.115,fair:.088,fractus:.35,cirrus:.29}[form]
 const delta=new T.Vector3(),inverse=new T.Matrix3()
 let last=0,phase=0
 // The gallery follows a bank. A scene may additionally provide a world
 // velocity in metres per second and a 0..1 coverage from its weather model.
 return function update(seconds,_camera,weather={}){
  const dt=seconds-last
  last=seconds
  const power=weather.wind??body.material.uniforms.windPower.value
  phase+=dt*power/.3
  const {velocity}=weather
  if(velocity&&dt){
   delta.set(velocity.x??0,0,velocity.z??0).multiplyScalar(dt)
   if(root.parent){
    root.parent.updateWorldMatrix(true,false)
    delta.applyMatrix3(inverse.setFromMatrix4(root.parent.matrixWorld).invert())
   }
   root.position.add(delta)
  }
  const amount=T.MathUtils.clamp(weather.coverage??cloudCover,0,1)
  shadeStrength.value=T.MathUtils.clamp(weather.shade??cloudShade,0,1)
  thickness.value=Math.max(0,weather.opticalDepth??opticalDepth)
  const event=weather.cycle?cloudEvent(seed,phase):null
  cover.value=amount*(event?.coverage??1)
  body.visible=cover.value>0
  let drift=0
  for(let i=0;i<events.length;i++){
   const {key,period}=events[i]
   const t=phase/period,slot=Math.floor(t),u=t-slot
   const state=n=>n===0?0:cloudRandom(key,n)*2-1
   const lift=T.MathUtils.lerp(state(slot),state(slot+1),u*u*(3-2*u))
   zones.value[i]=lift
   drift+=lift
  }
  shear.value.set(shearScale*Math.sin(.17*phase+drift),.04*Math.sin(.22*phase-.35*drift))
  return event
 }
}
