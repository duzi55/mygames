import {Color,PerspectiveCamera,Vector2} from 'three'
import {captureLight,light} from '../lighting/light.js'
import {clock} from '../environment/wind.js'
import {rad,moveShot} from './record-rig.js'

// Keep the scene's original camera and projection intact. A free shot in an
// orthographic scene gets its own perspective lens, focused at the same scale.
export function sceneCapture({renderer,camera,target,render,elapsed=clock.value,paused=false,lightEnabled=true,restore}){
 const original=camera.clone(),canvas=renderer.domElement
 original.rotation.reorder('YXZ')
 const ortho=original.isOrthographicCamera,roll=original.rotation.z
 const flying=ortho?new PerspectiveCamera(50,1,.028,Math.max(100,camera.far)):original
 const offset=target&&original.position.clone().sub(target)
 const yaw=target?Math.atan2(offset.x,offset.z):original.rotation.y
 const radius=target&&Math.hypot(offset.x,offset.z)
 const tilt=target?Math.atan2(offset.y,radius):-original.rotation.x
 const lighting=captureLight()
 const size=renderer.getSize(new Vector2()),ratio=renderer.getPixelRatio()
 const clear=renderer.getClearColor(new Color()),alpha=renderer.getClearAlpha()
 const initialClock=clock.value,canvasHeight=light.canvasHeight.value
 const view=original.view?.enabled?{...original.view}:null
 const {top,bottom,left,right}=original
 const distance=offset?.length()||4
 const span=ortho?top-bottom:2*distance*Math.tan(camera.fov*rad/2)
 const {x,y,z}=target||camera.position
 const rig={span,flyDistance:ortho?span/(2*Math.tan(25*rad)):distance,canFly:true,
  home:{x,y,z,free:!target,yaw:yaw/rad,tilt:tilt/rad,zoom:camera.zoom}}
 return {
  canvas,angle:yaw/rad,lightEnabled,lighting:lighting.state,rig,
  render(pose,w,h){
   const {angle,hour,seconds,shot}=pose
   if(canvas.width!==w||canvas.height!==h||renderer.getPixelRatio()!==1){
    renderer.setPixelRatio(1);renderer.setSize(w,h,false)
   }
   light.canvasHeight.value=h
   const eye=shot?.free?flying:original
   if(shot){
    const point=shot.free?shot:moveShot(shot,0,0,distance)
    eye.position.set(point.x,point.y,point.z)
    eye.rotation.set(-shot.tilt*rad,shot.yaw*rad,target?0:roll,'YXZ')
    eye.zoom=shot.zoom
   }else{
    const a=angle===null?yaw:angle*rad
    eye.copy(camera);eye.rotation.reorder('YXZ')
    if(target){
     eye.position.set(target.x+radius*Math.sin(a),target.y+offset.y,target.z+radius*Math.cos(a))
     eye.lookAt(target)
    }else eye.rotation.y=a
   }
   if(eye.isOrthographicCamera){
    const height=Math.max(top-bottom,(right-left)*h/w)
    eye.top=(top+bottom+height)/2;eye.bottom=(top+bottom-height)/2
    eye.left=(left+right-height*w/h)/2;eye.right=(left+right+height*w/h)/2
   }else eye.aspect=w/h
   if(view)eye.setViewOffset(w,h,w*view.offsetX/view.fullWidth,h*view.offsetY/view.fullHeight,w,h)
   eye.updateProjectionMatrix();eye.updateMatrixWorld()
   lighting.apply(lightEnabled?hour:null)
   clock.value=elapsed+(paused?0:seconds)
   render(eye,clock.value,pose)
  },
  restore(){
   lighting.restore();clock.value=initialClock;light.canvasHeight.value=canvasHeight
   renderer.setClearColor(clear,alpha)
   renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false)
   restore?.()
  }
 }
}
