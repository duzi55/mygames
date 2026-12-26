import {Color,Vector2} from 'three'
import {captureLight,light} from '../lighting/light.js'
import {clock} from '../environment/wind.js'

const radians=Math.PI/180

// Reusable adapter for a free-look or orbiting Three.js camera. The source
// camera is read only. All angles in the recorder API are horizontal degrees.
export function sceneCapture({renderer,camera,target,render,elapsed=clock.value,paused=false,lightEnabled=true,restore}){
 const eye=camera.clone(),canvas=renderer.domElement
 eye.rotation.reorder('YXZ')
 const offset=target&&eye.position.clone().sub(target)
 const yaw=target?Math.atan2(offset.x,offset.z):eye.rotation.y
 const radius=target&&Math.hypot(offset.x,offset.z)
 const lighting=captureLight()
 const size=renderer.getSize(new Vector2()),ratio=renderer.getPixelRatio()
 const clear=renderer.getClearColor(new Color()),alpha=renderer.getClearAlpha()
 const initialClock=clock.value,canvasHeight=light.canvasHeight.value
 const view=eye.view?.enabled?{...eye.view}:null
 const {top,bottom,left,right}=eye
 return {
  canvas,angle:yaw/radians,lightEnabled,lighting:lighting.state,
  render({angle,hour,seconds},w,h){
   if(canvas.width!==w||canvas.height!==h||renderer.getPixelRatio()!==1){
    renderer.setPixelRatio(1);renderer.setSize(w,h,false)
   }
   light.canvasHeight.value=h
   const a=angle===null?yaw:angle*radians
   if(target){
    eye.position.set(target.x+radius*Math.sin(a),target.y+offset.y,target.z+radius*Math.cos(a))
    eye.lookAt(target)
   }else eye.rotation.y=a
   if(eye.isOrthographicCamera){
    // Preserve the entire original framing when changing the aspect ratio.
    const span=Math.max(top-bottom,(right-left)*h/w)
    eye.top=(top+bottom+span)/2;eye.bottom=(top+bottom-span)/2
    eye.left=(left+right-span*w/h)/2;eye.right=(left+right+span*w/h)/2
   }else eye.aspect=w/h
   if(view)eye.setViewOffset(w,h,w*view.offsetX/view.fullWidth,h*view.offsetY/view.fullHeight,w,h)
   eye.updateProjectionMatrix();eye.updateMatrixWorld()
   lighting.apply(lightEnabled?hour:null)
   clock.value=elapsed+(paused?0:seconds)
   render(eye,clock.value)
  },
  restore(){
   lighting.restore();clock.value=initialClock;light.canvasHeight.value=canvasHeight
   renderer.setClearColor(clear,alpha)
   renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false)
   restore?.()
  }
 }
}
