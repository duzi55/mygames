import * as T from 'three'
import {visibleIndices} from '../../core/visible-indices.js'
import {scene,air} from '../../materials/batches.js'
import {routeCamera} from '../../camera/walk.js'
import {paintedTerrain} from '../../environment/terrain.js'
import {paintedTrail} from '../../environment/painted-trail.js'
import {buildHouses} from '../../../library/models/hamlet/settlement.js'
import {recipe} from '../../../library/catalog.js'
import {wheatField} from '../../environment/wheat-field.js'
import {meadowWash} from '../../environment/grassland.js'
import {margins,flattened,grassMargin,paintBanks} from './country.js'
import {pasture,pastureSoil,pastureTurf,pastureTint} from './pasture.js'
import {orchard} from './orchard.js'
import {skyline} from './sky.js'
import {land,town,sown,trail,route,eyeFloor,blocked,cultivated} from './landscape.js'

const {smoothstep:smooth,lerp,clamp}=T.MathUtils
export {trail}
const far=2600
let surface=land
export const floorY=(x,z)=>eyeFloor(surface,x,z)
const rise=z=>1-smooth(z,97,112)
const eyeY=z=>floorY(trail(z),z)+1.655+.43*smooth(z,99,112)
// Match the house study's 1373 × 1824 off-centre lens at the first
// viewpoint. Ease back to a centred lens as the player leaves the ridge.
function frame(cam,aspect,p){
 const portrait=1-smooth(aspect,.74,1.7)
 const t=1-smooth(Math.hypot(p.x,p.z-112),1.2,14)
 const f=lerp(68,lerp(54,2*T.MathUtils.radToDeg(Math.atan(912/1570)),portrait),t)
 cam.fov=f+(1-t)*10.5*portrait
 const x=lerp(.115,.137,portrait)*t,y=lerp(.03,lerp(.139,.152,portrait),t)
 cam.setViewOffset(innerWidth,innerHeight,-innerWidth*x,innerHeight*y,innerWidth,innerHeight)
}
export const view={
 immersive:true,startFree:true,localLights:true,touchDpr:1.5,far,north:3.227,
 startZ:112,flightBounds:[-58,54,-39,132],flightSpeed:3.65,
 flight:{minHeight:.24,maxHeight:47,frame,blocked},
 shadowSpan:174,shadowFrame:{center:[0,7,57],resolution:2048}
}
export const pathCamera=(request,overview)=>routeCamera(request,overview,trail,floorY,1,{
 startZ:view.startZ,endZ:3.55,eyeY,far,speed:2.78,
 frame(cam,t,yaw,pitch){
  const {z}=cam.position
  const d=lerp(2.73,6.8,smooth(z,17,39))
  const turn=Math.atan2(trail(z-d)-trail(z+.42),d+.42)
  const slope=Math.atan2(eyeY(z-4)-eyeY(z),4)
  const skyline=Math.min(-.045,Math.atan2(35.5-eyeY(z),z+.92)-.505)
  const valley=smooth(z,37,53)*(1-smooth(z,86,105))
  const tilt=Math.max(skyline+.103*valley,clamp(slope*.61-.125,-.41,.35))*rise(z)
  const bearing=-turn*smooth(112-z,0,6)*(1-.36*valley)
  // Keep the bell tower in frame while the lane veers west on narrow
  // screens. Touch and mouse offsets remain unrestricted on the rail.
  const landmark=Math.atan2(cam.position.x-4.8,z+1)
  const portrait=(1-smooth(cam.aspect,.67,1.29))*smooth(z,38,57)*(1-smooth(z,93,109))
  const angle=lerp(bearing,clamp(bearing,landmark-.27,landmark+.654*cam.aspect),portrait)
  cam.rotation.set(pitch+tilt-.092*portrait,yaw+angle,0,'YXZ')
  frame(cam,cam.aspect,cam.position)
 }
})
export function startCamera(eye){
 eye.position.set(trail(112),eyeY(112),112)
 frame(eye,eye.aspect,eye.position)
 eye.updateProjectionMatrix()
 eye.updateMatrixWorld()
}

export function build(season,request){
 const bounds=[-64,-48,64,144]
 const ground=paintedTerrain({
  bounds,segments:[192,288],floorY:land,metresPerUnit:1,seed:712,
  groundStyle:1,ochre:39,strokeScale:.92,shortGrass:56
 })
 surface=ground.heightAt
 paintBanks(ground,pastureSoil)
 margins(ground.mesh.material.uniforms.slopeInk.value,bounds)
 scene.add(ground.mesh)
 const townRoot=new T.Group()
 scene.add(townRoot)
 const sites=[]
 const landscape={...town,heightAt:surface,rootedCover:true,plantThicket:(...site)=>sites.push(site)}
 const detail=buildHouses(townRoot,'hilltown',{...recipe('house.hilltown').params,landscape})
 const slices=visibleIndices()
 const sky=skyline(ground,slices)
 const trees=orchard(ground,sites,request,sky.outerFloor)
 const pastureUpdate=pasture(ground)
 const lane=paintedTrail(ground,[route],{
  seed:712,pathStyle:0,trailWidth:.948,leftGrass:74,rightGrass:86
 },{
  range:23,margin:.51,coverage(x,z,d){
   const meadow=1-smooth(z,31,46)
   return .87+.31*Math.sin(z*1.67+.96*x)+.14*Math.cos(3.19*z+3.6*x)-meadow*(.61+.45*Math.sin(.73*z+2.2*x)+.21*Math.cos(.81*z-.47*x)+.38*(d-.19))
  }
 })
 // Retain perennial ground cover in the shallow waterways and field
 // margins. Leave the sandy strand, path and building aprons alone.
 const meadow=meadowWash({seed:961,tone:.291,fusion:.824,density:.72,bladeHeight:.139})
 const banks=meadow.sow({
  bounds:[-62,-15,62,137],floorY:surface,tint:pastureTint,
  mask(x,z){
   const wet=Math.max(grassMargin(x,z),pastureTurf(x,z))
   if(!wet||lane.clearance(x,z)<.47||!cultivated(x,z))return 0
   return smooth(wet,.007,.33)*(.82+.17*Math.sin(.83*x+.3*z))
  }
 })
 const crop=wheatField(ground,trail,lane,recipe('plant.golden-ears').params,sown,flattened,sky.outerFloor)
 // Stop at the margin of the village and leave salt-wet sand bare.
 ground.filterGrass?.((x,z)=>cultivated(x,z,.38)&&sown(x,z)>.32?lane.clearance(x,z):0)
 slices.add(ground.mesh,8)
 for(const patch of ground.mesh.children)if(patch.isMesh)slices.add(patch,9,.41)
 for(const block of townRoot.children)if(block.userData.lod?.[0]>16000)slices.add(block,4.5)
 return {sky,prepare:trees.prepare,animate(seconds,camera){
  air.value=0
  detail(seconds,camera)
  trees.update(camera)
  pastureUpdate(camera)
  lane.update(camera)
  banks(camera)
  crop(camera)
  slices.update(camera)
  sky.update(seconds,camera)
 }}
}
