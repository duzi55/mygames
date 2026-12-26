// Render one catalogue recipe without importing the gallery or any other builder.
import * as T from 'three'
import {byId,recipe} from '../../library/catalog.js'
import {builders} from '../../library/builders/house.js'
import {capture} from '../../src/materials/batches.js'
import {light,setHour,setSunDirection} from '../../src/lighting/light.js'
import {localLights} from '../../src/lighting/local-lights.js'
import {treeShadows} from '../../src/lighting/shadows.js'

const lights={
 right:[.948,.805,.527],left:[-.948,.805,.527],front:[0,.72,1],back:[0,.72,-1],top:[0,1,0]
}
// Preserve the approved framing at unit scale. Fit variants by their largest scale.
const studies={
 // width, height, yaw, pitch, distance, target Y, target Z, field of view, shadow span
 farm:   [1920,1440,.554,.189,24.58,3.036,.361,30.7,22],
 barn:   [1440,1080,.536,.242,15.54,1.99,.85,30,18],
 belfry: [1000,1600,.497,.143,46,12.2,0,34,54],
 chapel: [1200,1440,.527,.203,27,5.58,.70,34,32],
 gate:   [1440,1080,.383,.176,15.96,2.87,.43,30,18]
}
function pose(camera,type,params,view){
 const scale=Math.max(params.width,params.depth,params.tall)
 if(type==='hilltown'){
  // Off-axis perspective calibrated in the original 1373 × 1824 painting.
  const portrait=view==='reference'
  const [w,h]=portrait?[1373,1824]:[2400,1302]
  const factor=portrait?1:Math.max(1500/w,814/h)
  const [cx,cy]=portrait?[w/2,h/2]:[882,638]
  const [basis,span]=[w*factor,h*factor]
  camera.position.set(0,13.37*scale,112*scale)
  camera.fov=2*T.MathUtils.radToDeg(Math.atan(span/(2*1635)))
  camera.setViewOffset(basis,span,cx-870,cy-650,basis,span)
  return [w,h,98*scale]
 }
 const [w,h,yaw,pitch,range,y,z,fov,shadow]=studies[type]
 const distance=range*scale*(1+.38*Math.max(0,(params.roofHeight??1)-1))
 const center=new T.Vector3(0,y*params.tall,z*params.depth)
 camera.position.setFromSphericalCoords(distance,Math.PI/2-pitch,yaw).add(center)
 camera.lookAt(center)
 camera.aspect=w/h
 camera.fov=fov
 camera.updateProjectionMatrix()
 return [w,h,shadow*scale]
}

export function render({id,params,version,render={}}){
 const asset=byId[id]
 if(asset?.category!=='house')throw Error('仅接受 house.* 建筑编号')
 if(version!==undefined&&version!==asset.version)throw Error('配方版本与当前建筑版本不符')
 const normalized=recipe(id,params)
 for(const key of Object.keys(render)){
  if(!['view','light','cutout'].includes(key))throw Error('未知出图设置 '+key)
 }
 const {view='default',light:side='right',cutout=false}=render
 if(view!=='default'&&!(view==='reference'&&id==='house.hilltown'))throw Error('reference 机位仅用于 house.hilltown')
 if(typeof side!=='string'||!Object.hasOwn(lights,side)||typeof cutout!=='boolean')throw Error('请检查光向和透明底设置')
 const type=id.slice(6)
 const scene=new T.Scene(),root=new T.Group()
 const [near,far]=type==='hilltown'?(cutout?[8,332]:[.132,464]):[.036,600]
 const camera=new T.PerspectiveCamera(32,1,near,far)
 const [w,h,span]=pose(camera,type,normalized.params,view)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:!cutout,preserveDrawingBuffer:true})
 // Complete depth samples prevent hairlines at the cutaway terrain boundary.
 renderer.setPixelRatio(cutout?2:1)
 renderer.setSize(w,h,false)
 if(!cutout)scene.background=new T.Color(0xfffefa)
 scene.add(root)
 // Keep the local origin of the painting. Gallery previews re-centre the bounds.
 const update=capture(root,()=>builders.house(asset,{...normalized.params,cutout},root))
 const {width,tall,depth}=normalized.params
 root.scale.set(width,tall,depth)
 const lamps=localLights(),shadows=treeShadows(renderer)
 lamps.attach(root)
 shadows.attach(root,span)
 light.canvasHeight.value=renderer.domElement.height
 light.enabledForest.value=1
 setHour(9)
 const sun=type==='farm'&&side==='right'?[.992,.754,.452]:lights[side]
 setSunDirection(new T.Vector3(...sun))
 scene.updateMatrixWorld(true)
 update(0,camera)
 lamps.update()
 shadows.update()
 renderer.render(scene,camera)
 let canvas=renderer.domElement
 if(cutout){
  canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  canvas.getContext('2d').drawImage(renderer.domElement,0,0,w,h)
 }
 const png=canvas.toDataURL('image/png')
 if(!png.startsWith('data:image/png;'))throw Error('当前显卡无法输出此尺寸')
 return {png,recipe:{...normalized,render:{view,light:side,cutout}},w,h}
}
