import * as T from 'three'
import {createAsset} from './create.js'
import {cloudLayers,cloudProfiles} from '../src/environment/cloud-layers.js'
import {cloudEvent,cloudRandom} from '../src/environment/cloud-weather.js'

// Keep the ground camera's framing and world pose, including a parent rig or
// tiled view offset. The separate depth range resolves paint at km distances.
export function skyCamera(source,target=new T.PerspectiveCamera()){
 if(!source.isPerspectiveCamera||source===target)throw new TypeError('远景需要独立的透视相机')
 source.updateWorldMatrix(true,false)
 target.copy(source,false)
 source.matrixWorld.decompose(target.position,target.quaternion,target.scale)
 target.near=1200
 target.far=72000
 target.updateProjectionMatrix()
 target.updateMatrix()
 target.updateMatrixWorld(true)
 return target
}

// Generate a sector facing -Z. One weather column selects the participating
// families; seeded spacing, height, spread and age vary within each layer.
function placement(layer,seed,style){
 const {base,depth,amount,genus}=layer
 const cu=genus==='Cu',ci=genus==='Ci',tall=cu&&layer.asset==='sky.cumulus'
 let slot=0
 const pick=(a,b)=>T.MathUtils.lerp(a,b,cloudRandom(seed,slot++))
 const count=cu?Math.round(1+amount*4):ci?Math.round(1+amount):3
 const radius=Math.max(3900,(base+.88*depth)/(cu&&!tall?.139:.276))
 function span(distant){
  if(ci)return pick(12,16)
  if(!cu)return pick(6,10)
  if(distant)return tall?pick(8.2,12.2):pick(3.9,6.3)
  if(tall)return T.MathUtils.clamp(depth*.00231,3.2,6.5)*pick(.95,1.13)
  return pick(1.6,2.55)
 }
 const pieces=[]
 for(let i=0;i<count;i++){
  const distant=cu&&i>=3,companion=tall&&i===1
  const asset=cu&&style==='swept'?'sky.swept':distant?'sky.fair':layer.asset
  const id=i?Math.floor(pick(1,1000000)):seed
  const side=i%2?1:-1
  // Separate the main head and its flank, leaving the distant row in
  // view through their saddle. Preserve the seed's draw order per slot.
  let bearing,rise,distance
  if(i===0){
   bearing=pick(-.165,-.098)
   rise=.84
   distance=radius
  }else if(distant){
   bearing=side*pick(.156,.265)
   rise=i===3?pick(.165,.272):pick(.325,.535)
   distance=i===3?pick(21000,26100):pick(13500,17500)
  }else if(companion){
   bearing=pick(.295,.365)
   rise=pick(.68,.805)
   distance=radius*pick(1.01,1.14)
  }else{
   bearing=side*pick(.33,.46)
   rise=pick(.47,.78)
   if(!ci)distance=radius*pick(1.14,1.55)
  }
  if(ci)distance=pick(34300,42900)
  const home=new T.Vector3(bearing*distance,base,-distance)
  const width=span(distant),angle=pick(-.17,.17)
  const offset=!i?0:companion?pick(-12,15):pick(-18,29)
  pieces.push({layer,asset,id,span:width,home,height:depth*rise,angle,offset,
   pace:ci?.47:cu?pick(.77,1.07):.41,shade:ci?.31:cu?1:.86,water:ci?.96:1})
 }
 return pieces
}

// Creating a new column is asynchronous. Rendering, changing the light,
// advection and seeded growth thereafter only update transforms/uniforms.
export async function createCloudSky({air=cloudProfiles.sun,seed=4729,style='impasto'}={}){
 if(!['impasto','swept'].includes(style))throw new RangeError('未知积云画法')
 const {lcl,layers}=cloudLayers(air)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),banks=[]
 function dispose(){
  for(const {model} of banks)model.dispose()
  banks.length=0
 }
 try{
  for(const layer of layers){
   const key=layer.genus==='Ci'?(seed+16126)%999999+1:seed
   for(const part of placement(layer,key,style)){
    const {id,asset,span,home,height,offset,angle}=part
    const model=await createAsset(asset,{seed:id,cloudSpan:span})
    model.root.rotation.y=angle
    model.root.scale.y*=height/model.bounds.max.y
    model.root.position.copy(home)
    scene.add(model.root)
    banks.push({...part,model,start:cloudEvent(id,offset)})
   }
  }
 }catch(error){dispose();throw error}
 function update(seconds,source,{coverage=1,shade=.75,cycle=true,drift=1}={}){
  skyCamera(source,camera)
  for(const bank of banks){
   const {model,home,layer,offset,pace,start}=bank
   const phase=seconds*pace+offset
   const event=model.update(phase,camera,{wind:.3,coverage:coverage*bank.water,shade:shade*bank.shade,cycle})
   // Re-seed the horizontal path only in clear air between fronts. Travel is
   // in world seconds, independent of the growth rate of the layer.
   const travel=drift*(event?(event.age-start.age)/pace:seconds)
   const x=event?.index?cloudRandom(bank.id+191,event.index)-.5:0
   const {wind}=layer
   model.root.position.set(home.x+x*bank.span*420+wind.x*travel,home.y,home.z+wind.z*travel)
  }
  return camera
 }
 return {scene,camera,lcl,layers,banks,update,dispose}
}
