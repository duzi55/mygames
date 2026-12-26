import {OrthographicCamera,PerspectiveCamera,Vector3} from 'three'
import {sceneCapture} from '../camera/capture.js'
import {light} from '../lighting/light.js'
import {scene} from '../materials/batches.js'
import {wind} from '../environment/wind.js'

// Camera data only. The offline player rebuilds its own camera and never
// deserializes Three.js objects, material scripts or external resources.
export function takeCamera(v){
 const camera=v.ortho?new OrthographicCamera(...v.ortho,v.near,v.far):new PerspectiveCamera(v.fov,1,v.near,v.far)
 camera.zoom=v.zoom
 camera.position.fromArray(v.position)
 camera.quaternion.fromArray(v.quaternion).normalize()
 if(v.shift)camera.setViewOffset(1,1,...v.shift,1,1)
 return camera
}

// Shared by the full scene and the single-file player.
export function groveSceneCapture({renderer,camera,pivot,flow,animate,lamps,shadows,elapsed,paused,lightEnabled,restore,draw}){
 const adapter=sceneCapture({
  renderer,camera,target:pivot?new Vector3().fromArray(pivot):null,elapsed,paused,lightEnabled,restore,
  render(eye,t){
   flow?.(t);animate?.(t,eye);lamps.update();shadows.update()
   const night=light.sky.value.z
   renderer.setClearColor(night?0x14233c:0xffffff,night||1)
   if(draw)draw(eye)
   else renderer.render(scene,eye)
  }
 })
 const {fov,zoom,near,far,position,quaternion,view}=camera
 const ortho=camera.isOrthographicCamera?[camera.left,camera.right,camera.top,camera.bottom]:null
 adapter.view={fov,ortho,zoom,near,far,position:position.toArray(),quaternion:quaternion.toArray(),pivot,
  shift:view?.enabled?[view.offsetX/view.fullWidth,view.offsetY/view.fullHeight]:null,
  elapsed,paused,wind:wind.value,lighting:adapter.lighting}
 return adapter
}
