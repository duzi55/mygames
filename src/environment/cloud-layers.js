// A small fair-weather column for the renderer. Heights are metres AGL,
// pressures hPa, temperatures °C, lapse rates K/km and wind vectors m/s.
// Each layer supplies its own moisture and wind. See docs/clouds.md.
const cp=1004,Rd=287.05,g=9.80665,epsilon=.622,L=2.5e6
const vapour=t=>6.112*Math.exp(17.67*t/(243.5+t))
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))

// Dry ascent keeps the mixing ratio constant until the parcel saturates.
// Solve es(T0 * (p/p0)^k) = e0 * p/p0, then use the dry lapse rate.
export function condensationLevel({temperature,dewPoint,pressure=1013.25}){
 if(![temperature,dewPoint,pressure].every(Number.isFinite)||temperature<=-100||dewPoint<=-100||pressure<=0){
  throw new RangeError('需要近地气温、露点和正气压')
 }
 const initial=temperature+273.15,e=vapour(Math.min(temperature,dewPoint))
 if(e>=pressure)throw new RangeError('水汽分压应小于气压')
 if(dewPoint>=temperature)return {height:0,temperature,pressure}
 let lo=.1,hi=1
 for(let i=0;i<32;i++){
  const ratio=(lo+hi)/2,tk=initial*ratio**(Rd/cp)
  if(vapour(tk-273.15)>e*ratio)hi=ratio
  else lo=ratio
 }
 const ratio=(lo+hi)/2,tk=initial*ratio**(Rd/cp)
 return {height:(initial-tk)*cp/g,temperature:tk-273.15,pressure:ratio*pressure}
}

// Follow a buoyant parcel above cloud base until neutral buoyancy or the
// supplied capping inversion. This approximation omits entrainment, virtual
// temperature and deep convection. It only represents the first 3 km of Cu.
function convection(air,lcl){
 const {thermal=0,cap=0,lapse=9}=air
 const env=z=>air.temperature-thermal-lapse*z/1000
 if(!(thermal>0&&cap>lcl.height&&lcl.temperature>env(lcl.height)))return 0
 let t=lcl.temperature+273.15,p=lcl.pressure,z=lcl.height
 const limit=Math.min(cap,z+3000)
 while(z<limit&&t-273.15>env(z)){
  const dz=Math.min(20,limit-z),e=vapour(t-273.15),r=epsilon*e/(p-e)
  const rate=g*(1+L*r/(Rd*t))/(cp+L*L*r*epsilon/(Rd*t*t))
  p*=Math.exp(-g*dz/(Rd*t))
  t-=rate*dz
  z+=dz
 }
 return z-lcl.height
}

export function cloudLayers(air){
 const lcl=condensationLevel(air)
 const layers=[]
 function layer(genus,asset,base,depth,level){
  const amount=clamp(level.amount??1)
  if(!(amount>0&&base>=0&&depth>0))return
  const wind={x:level.wind?.x??0,z:level.wind?.z??0}
  if(![base,depth,wind.x,wind.z].every(Number.isFinite))throw new RangeError('云层高度和风速必须是有限值')
  layers.push({genus,asset,base,depth,amount,wind})
 }
 const {sheet,upper}=air
 // A saturated, capped low sheet is a stable boundary layer in this model.
 // Fractus is a fragment of a parent cloud, never a random third deck.
 if(sheet?.rh>=100&&sheet.inversion>0){
  layer('St','sky.stratus',sheet.base,sheet.depth,sheet)
 }else{
  const depth=convection(air,lcl)
  if(depth>=80){
   const base=air.observedBase??lcl.height
   const capped=Math.min(depth,air.cap-base)
   if(capped>=80)layer('Cu',capped<620?'sky.fair':'sky.cumulus',base,capped,air)
  }
 }
 // Model growth of existing ice in a cold, ice-supersaturated upper layer.
 // The -35 °C filter bounds this preset, not a universal cirrus threshold.
 if(upper?.iceSeeded&&upper.temperature<=-35&&upper.rhi>100){
  layer('Ci','sky.cirrus',upper.base,upper.depth,upper)
 }
 return {lcl,layers}
}

// Mid-latitude examples. Observed bases, temperatures and dew points are
// from the cited reports. Unobserved column properties are illustrative.
export const cloudProfiles={
 sun:{label:'晴日积云',temperature:24,dewPoint:20,thermal:1.8,lapse:9.1,cap:2650,wind:{x:7,z:-1.5}},
 shallow:{label:'浅积云',temperature:22,dewPoint:16,thermal:1.1,lapse:9,cap:1170,observedBase:762,wind:{x:5,z:1}},
 veils:{label:'高空卷云',temperature:23,dewPoint:13,cap:960,thermal:.6,
  upper:{base:7620,depth:1780,temperature:-42,rhi:116,iceSeeded:true,wind:{x:29,z:-8}}},
 layers:{label:'积云和卷云',temperature:25,dewPoint:12,thermal:2.2,lapse:9.2,cap:2120,observedBase:1524,
  amount:.42,wind:{x:4,z:1},upper:{base:7925,depth:1480,temperature:-40,rhi:109,iceSeeded:true,amount:.38,wind:{x:27,z:-5}}},
 sheet:{label:'低层云',temperature:11,dewPoint:8,
  sheet:{base:427,depth:530,rh:100,inversion:3,wind:{x:-6,z:1}}},
 dry:{label:'晴空',temperature:28,dewPoint:8,cap:1420,thermal:1.2,wind:{x:3,z:0}}
}
