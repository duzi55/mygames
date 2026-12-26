import * as T from 'three'
const {max,min,sin,cos}=Math

export function measureScene(scene,surfaces,bounds,{gate:atGate,immersive}){
 surfaces.length=0
 scene.updateMatrixWorld(true)
 scene.traverse(obj=>{if(obj.userData.fixed)surfaces.push(obj)})
 const point=new T.Vector3()
 bounds.clear()
 // The dry brush fringe and grass are outside the solid ground. Include
 // their anchors for the gate camera without putting them in draft mode.
 const framing=surfaces.slice()
 if(atGate)scene.traverse(obj=>{
  if(!obj.userData.fixed&&obj.geometry?.attributes.anchor)framing.push(obj)
 })
 for(const mesh of framing){
  if(mesh.userData.fixed)mesh.userData.full=mesh.geometry
  if(immersive)continue
  const points=mesh.geometry.attributes.anchor||mesh.geometry.attributes.position
  const stride=atGate?1:3
  for(let i=0;i<points.count;i+=stride){
   const {x,y,z}=point.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld)
   const bin=Math.round(x*5)*128+Math.round(z*5)
   const box=bounds.get(bin)
   if(!box)bounds.set(bin,{x,z,lo:y,hi:y})
   else {box.lo=min(y,box.lo);box.hi=max(y,box.hi)}
  }
 }
}

// Preserve the eye point and perspective. Fit the painted silhouette into
// the entire canvas, with space for brush tips, wind and the broken path.
const gatePoint=new T.Vector3()
function fitGate(eye,bounds,zoom){
 eye.updateMatrixWorld()
 let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
 for(const cell of bounds.values()){
  for(let i=0;i<2;i++){
   const height=i?cell.hi:cell.lo
   const p=gatePoint.set(cell.x,height,cell.z).applyMatrix4(eye.matrixWorldInverse)
   const x=-p.x/p.z,y=-p.y/p.z
   left=min(left,x);right=max(right,x);bottom=min(bottom,y);top=max(top,y)
  }
 }
 eye.aspect=innerWidth/innerHeight
 const halfHeight=.56*max(top-bottom,(right-left)/eye.aspect)
 eye.fov=2*Math.atan(halfHeight)*180/Math.PI
 eye.zoom=zoom
 // Lens shift centres the silhouette without changing the angle of the roof.
 const unit=innerHeight/(2*halfHeight)
 eye.setViewOffset(innerWidth,innerHeight,unit*(left+right)/2,-unit*(top+bottom)/2,innerWidth,innerHeight)
}

export function frameOverview(camera,bounds,view,yaw,tilt,zoom,offset,closeCamera){
 const pitch=tilt+(view.pair?0:.195)*max(0,-cos(yaw))**2*(1.34-tilt)
 const h=cos(pitch),d=sin(pitch),dx=sin(yaw)*d,dz=cos(yaw)*d
 let base=20,crown=-20
 for(const cell of bounds.values()){
  const z=cell.x*dx+cell.z*dz
  base=min(base,h*cell.lo-z)
  crown=max(crown,h*cell.hi-z)
 }
 const y=((base+crown)*.5+(view.woodland?-.33:view.pair?.055:-.21))/h
 const fit=view.gate?min(1.05,15.25/(crown-base)):view.pair?1:min(1.027,(view.woodland?15.93:9.26)/(crown-base))
 camera.position.set(22*cos(pitch)*sin(yaw),y+22*sin(pitch),22*cos(pitch)*cos(yaw))
 camera.userData.focusDistance=22
 camera.lookAt(0,y,0)
 camera.translateX(offset.x);camera.translateY(offset.y)
 camera.zoom=zoom*fit;camera.updateProjectionMatrix()
 if(closeCamera){
  closeCamera.position.set(-.52+13.35*h*sin(yaw),3.65+13.35*d,13.35*h*cos(yaw))
  closeCamera.userData.focusDistance=13.35
  closeCamera.lookAt(-.52,3.65,0)
  fitGate(closeCamera,bounds,zoom)
 }
}
