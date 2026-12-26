import * as T from 'three'
import {recipe} from '../../library/catalog.js'
import {disposeObject} from '../core/resources.js'
import {capture,palette,resetSeed,r,V,TAU} from '../materials/batches.js'
import {understory} from './understory.js'
import {trailInk,trailLookupGLSL} from '../materials/trail-paint.js'
import {trailStyles} from './trail-styles.js'
import {imprint,cellSize,cellsPerBin,reach} from './trail-field.js'
import {wind} from './wind.js'

function sow(ground,field,params,target,foliage,scumble){
 const {heightAt,metresPerUnit:m}=ground
 const {trailWidth,leftGrass,rightGrass,seed}=params
 const style=trailStyles[params.pathStyle]
 const plants=understory(palette(style.leaves),true,foliage.range>0)
 const shadow=[]
 // Ground-locked clusters: changing either slider only thins that bank.
 // Neither the stroke tangent nor the camera sets a blade's direction.
 const cell=cellSize/m
 for(const {ix,iz} of field.bins.values()){
  for(let kCell=0;kCell<cellsPerBin**2;kCell++){
   const i=ix*cellsPerBin+kCell%cellsPerBin,j=iz*cellsPerBin+Math.floor(kCell/cellsPerBin)
   const key=seed^Math.imul(i,73856093)^Math.imul(j,19349663)
   resetSeed(key)
   const cx=(i+r())*cell,cz=(j+r())*cell
   const patch=field.sample(cx,cz)
   if(!patch||Math.abs(patch.distance-trailWidth*.5-.36)>.78+foliage.margin)continue
   const count=Math.floor(r(3,9)),tint=r(.26,.62),height=r(...style.height)
   for(let k=0;k<count;k++){
    resetSeed(key+Math.imul(k+1,83492791))
    const a=r(0,TAU),radius=r(0,.19)/m
    const x=cx+Math.cos(a)*radius,z=cz+Math.sin(a)*radius
    const hit=field.sample(x,z)
    if(!hit||r(0,100)>=(hit.right?rightGrass:leftGrass))continue
    const d=hit.distance-trailWidth*.5
    if(d<r(-.164,.103)||d>r(.43,1.02)+foliage.margin)continue
    if(foliage.coverage&&r()>foliage.coverage(x,z,d))continue
    const y=heightAt(x,z)
    if(y===null)continue
    const p=V(x,y,z),value=tint+r(-.054,.066)
    const h=height*r(.64,1.2)*(.23+.77*T.MathUtils.smoothstep(d,-.08,.32))/m
    scumble(x,z,h*(1+.61*foliage.margin))
    if(k===1&&d>.17&&r()<style.sorrel)plants.sorrel(p,value,h*.86)
    else if(k===3&&d>.32&&r()<style.rosette)plants.rosette(p,value,h,style.fern)
    else plants.turf(p,value,h)
    const dx=Math.sin(a)*h*.68,dz=Math.cos(a)*h*.68
    shadow.push(x-dx,y,z-dz,x+dx,y,z+dz,x,y+h,z,
                x+dz,y,z-dx,x-dz,y,z+dx,x,y+h,z)
   }
  }
 }
 if(!shadow.length)return
 const update=plants.finish(foliage.range,foliage)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(shadow,3))
 const caster=new T.Mesh(geometry,new T.MeshBasicMaterial())
 caster.name='路边草投影'
 caster.visible=false;caster.userData.solidOccluder=true
 target.add(caster)
 return update
}

// Attach one editable trail layer to a height field. Paths use local [x,z].
// Preview while dragging skips the foliage pass. Commit once on pointer up.
export function paintedTrail(ground,paths,settings={},{editable=false,range=0,coverage,margin=0}={}){
 const {mesh}=ground,uniforms=mesh.material.uniforms
 if(mesh.userData.trail)throw Error('同一地表的多笔路线请合并传入')
 let field,cover,undercoat,update,drawing=false
 let config=recipe('nature.painted-trail',settings)
 const foliage={range,coverage,margin,lookup:trailLookupGLSL,metresPerUnit:ground.metresPerUnit,paint:uniforms.soilInk,region:uniforms.routeBounds}
 let power=settings.wind===undefined?wind:{value:config.params.wind}
 function bindWind(){
  cover?.traverse(o=>{
   if(o.material?.uniforms?.windPower)o.material.uniforms.windPower=power
  })
 }
 function apply(preview=false,vergeOnly=false){
  const {trailWidth,leftGrass,rightGrass}=config.params
  const style=trailStyles[config.params.pathStyle]
  uniforms.drawing.value=preview
  uniforms.trailColor.value.set(style.preview).convertLinearToSRGB()
  uniforms.halfWidth.value=field?trailWidth*.5:0
  uniforms.verge.value.set(leftGrass/100,rightGrass/100)
  mesh.userData.trail=config
  update=null
  if(cover){disposeObject(cover);cover=null}
  if(!vergeOnly)undercoat=null
  if(!preview&&!vergeOnly)ground.filterGrass?.(field?clearance:null)
  if(preview||!field)return
  const m=ground.metresPerUnit
  const {x0,z0,x1,z1}=field
  if(!vergeOnly){
   const long=Math.max(x1-x0,z1-z0)*m>22
   uniforms.longTrail.value=long
  }
  const ink=undercoat?.ink??trailInk({
   footprint:field.map,
   style,seed:config.params.seed,texture:uniforms.soilInk.value,metresPerUnit:m,compact:true,extended:uniforms.longTrail.value,
   bounds:[x0,z0,x1,z1],strokeScale:uniforms.strokeScale.value,
   site(x,z){
    const edge=field.dabDistance(x,z)-trailWidth*.5
    if(edge>1.75)return null
    const dry=T.MathUtils.smoothstep(edge,.24+margin,.88+margin)
    return {edge:edge/m,dry}
   },
   stoneCount:Math.min(9500,field.length*171),stoneAt:r=>field.at(r(),r(-.63,.67)*trailWidth)
  })
  // Keep at most one clean coat for the interactive specimen. A density
  // change replays only the plant contacts. Scenes keep no pixel copy.
  if(editable){
   const canvas=ink.map.image,ctx=canvas.getContext('2d')
   if(undercoat){
    ctx.putImageData(undercoat.data,0,0)
    ink.map.needsUpdate=true
   }else if(canvas.width*canvas.height<=1024*1024){
    undercoat={ink,data:ctx.getImageData(0,0,canvas.width,canvas.height)}
   }
  }
  if(!!mesh.material.defines.TRAIL_COLUMNS!==ink.paged){
   if(ink.paged)mesh.material.defines.TRAIL_COLUMNS=1
   else delete mesh.material.defines.TRAIL_COLUMNS
   mesh.material.needsUpdate=true
  }
  foliage.paged=ink.paged
  if(ink.paged)foliage.windows=uniforms.trailWindows={value:ink.windows}
  uniforms.soilInk.value=ink.map
  if(!(leftGrass||rightGrass))return
  cover=new T.Group()
  update=capture(cover,()=>sow(ground,field,config.params,cover,foliage,ink.scumble))
  bindWind()
  mesh.add(cover)
 }
 function setPaths(lines,preview=false,params){
  const nextConfig=params?recipe(config.id,params):config
  const next=imprint(ground,lines,drawing?field:null)
  if(params){
   config=nextConfig
   power='wind' in params?{value:config.params.wind}:wind
  }
  if(field!==next)field?.map.dispose()
  field=next
  uniforms.paintAtlas.value=field?.map??null
  if(field)uniforms.routeBounds.value.set(field.x0,field.z0,1/(field.x1-field.x0),1/(field.z1-field.z0))
  const keepShadows=drawing&&preview
  drawing=preview
  apply(preview)
  return !keepShadows
 }
 function setParams(values){
  const previous=config.params
  config=recipe(config.id,{...previous,...values})
  if('wind' in values)power={value:config.params.wind}
  const edits=Object.keys(values).filter(k=>k!=='wind'&&config.params[k]!==previous[k])
  if(edits.length)apply(drawing,edits.every(k=>k==='leftGrass'||k==='rightGrass'))
  else{bindWind();mesh.userData.trail=config}
 }
 function setStyle(key){
  const pathStyle=trailStyles.findIndex(style=>style.key===key)
  if(pathStyle<0)throw Error('路径样式无效 '+key)
  setParams({pathStyle})
 }
 function pointAt(fraction,offset=0){
  if(!field)return null
  const [x,z]=field.at(fraction,offset),y=ground.heightAt(x,z)
  return y===null?null:V(x,y,z)
 }
 function clearance(x,z){
  // Signed distance to the worn edge in metres, saturated past the verge.
  return (field?.sample(x,z)?.distance??reach)-config.params.trailWidth*.5
 }
 function dispose(){
  setPaths([])
  uniforms.soilInk.value?.dispose()
  uniforms.soilInk.value=null
  foliage.atlas=null
  delete mesh.userData.trail
 }
 setPaths(paths)
 return {mesh,setPaths,setParams,setStyle,pointAt,clearance,update:eye=>update?.(eye),dispose}
}
