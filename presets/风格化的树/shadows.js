import {localGLSL} from '../../library/local-lights.js'
import * as T from 'three'
import {light,shadowGLSL} from './light.js'

// Render a view from the light. The crown is made of instanced paint dabs,
// so the camera-facing quads must face the light during this pass too.
export function treeShadows(renderer){
 const view=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,80.1)
 const size=1024
 const target=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)})
 const leaves=new T.ShaderMaterial({
  colorWrite:false,
  vertexShader:`
   attribute vec3 anchor;
   attribute vec4 shape;
   varying vec2 local;
   void main(){
    vec4 q=modelViewMatrix*vec4(anchor,1.);
    local=position.xy*2.;
    q.xy+=local*shape.x*.31*length(modelMatrix[0].xyz);
    gl_Position=projectionMatrix*q;
   }`,
  fragmentShader:`varying vec2 local;
   void main(){if(dot(local,local)>1.)discard;gl_FragColor=vec4(1.);}`
 })
 const branches=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const center=new T.Vector3(),previous=new T.Vector3()
 const sun=light.beam.value
 function attach(root,span){
  view.clear()
  previous.set(0,0,0)
  light.crownMap.value=null
  light.shadowScale.value=0
  if(!root)return
  root.updateWorldMatrix(true,true)
  root.traverse(obj=>{
   // Solid occluders use their own simplified silhouette. Only foliage
   // needs the light-facing dab shader.
   const {treePart,solidOccluder,draft,full}=obj.userData
   if(!treePart&&!solidOccluder)return
   const geometry=solidOccluder&&draft?draft:full||obj.geometry
   const proxy=new T.Mesh(geometry,treePart==='crown'?leaves:branches)
   proxy.matrixAutoUpdate=false;proxy.frustumCulled=false
   proxy.matrix.copy(obj.matrixWorld)
   proxy.userData.source=obj
   view.add(proxy)
  })
  if(!view.children.length)return
  center.set(0,Math.min(3.5,span*.25),0)
  camera.left=camera.bottom=-span/2
  camera.right=camera.top=span/2
  camera.updateProjectionMatrix()
  light.shadowScale.value=1/span
  light.crownMap.value=target.depthTexture
 }
 function update(){
  if(!view.children.length)return
  let dirty=!previous.equals(sun)
  for(const proxy of view.children){
   const obj=proxy.userData.source
   obj.updateWorldMatrix(true,false)
   if(!proxy.matrix.equals(obj.matrixWorld)){proxy.matrix.copy(obj.matrixWorld);dirty=true}
   proxy.matrixWorldNeedsUpdate=true
  }
  if(!dirty)return
  camera.position.copy(center).addScaledVector(sun,40)
  camera.lookAt(center);camera.updateMatrixWorld()
  light.sunView.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const saved=renderer.getRenderTarget()
  try{
   renderer.setRenderTarget(target)
   renderer.clearDepth()
   renderer.render(view,camera)
   previous.copy(sun)
  }finally{renderer.setRenderTarget(saved)}
 }
 function dispose(){attach(null);target.dispose();leaves.dispose();branches.dispose()}
 return {attach,update,dispose}
}

// Catch reflected lamplight and the feathered solar shadow on white paper.
export function paperShadow(radius){
 const g=new T.PlaneGeometry(radius*2,radius*2)
 g.rotateX(-Math.PI/2)
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{...light,radius:{value:radius}},
  vertexShader:`varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`
   ${shadowGLSL}
   ${localGLSL}
   varying vec3 p;
   uniform float radius;
   void main(){
    float a=shadowAt(p)*(1.-smoothstep(.48,1.,length(p.xz)/radius));
    vec3 warm=nearby(p,vec3(0.,1.,0.));
    float glow=min(.52,.50*warm.r)*(1.-smoothstep(.72,1.,length(p.xz)/radius));
    vec3 pigment=mix(vec3(.052,.095,.081),warm/max(.001,warm.r),glow/(glow+.25*a+.001));
    gl_FragColor=vec4(pigment,.25*a+glow);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(g,m)
 mesh.renderOrder=1
 return mesh
}
