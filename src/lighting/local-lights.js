import * as T from 'three'

// Positions are in the generator's coordinates. The parent can be moved,
// rotated and scaled without having to copy offsets into the scene recipe.
export function emitter(parent,position,color,intensity,radius,{span,power=1}={}){
 const lamp=new T.PointLight(color,intensity*power,radius)
 lamp.position.copy(position)
 lamp.userData.groveLight=true
 lamp.userData.baseIntensity=intensity
 if(span)lamp.userData.span=span.toArray()
 lamp.castShadow=false
 parent.add(lamp)
 return lamp
}
// The inspector can adjust the paper and reflected light together without
// replacing the model, recentering it or invalidating the solar depth map.
export function setLightPower(root,value){
 root.traverse(obj=>{
  if(obj.userData.groveLight)obj.intensity=obj.userData.baseIntensity*value
  const power=obj.material?.uniforms?.lightPower
  if(power)power.value=value
 })
}
const capacity=5
const slots=()=>({value:Array.from({length:capacity},()=>new T.Vector4())})
export const localUniforms={
 lampCount:{value:0},lampPos:slots(),lampInk:slots(),lampLine:slots()
}
export function localLights(){
 const lamps=[],p=new T.Vector3(),v=new T.Vector3()
 const {lampCount,lampPos,lampInk,lampLine}=localUniforms
 function attach(root){
  lamps.length=0
  root?.traverse(o=>{if(o.isPointLight&&o.userData.groveLight)lamps.push(o)})
  update()
 }
 function update(){
  let i=0
  for(const lamp of lamps){
   if(i===capacity)break
   if(!lamp.visible||lamp.intensity<=0)continue
   let parent=lamp.parent
   while(parent&&parent.visible)parent=parent.parent
   if(parent)continue
   lamp.updateWorldMatrix(true,false)
   const m=lamp.matrixWorld,c=lamp.color
   p.setFromMatrixPosition(m)
   lampPos.value[i].set(...p,lamp.distance*m.getMaxScaleOnAxis())
   lampInk.value[i].set(c.r,c.g,c.b,lamp.intensity)
   const span=lamp.userData.span
   if(span)v.fromArray(span).applyMatrix4(m).sub(p)
   else v.set(0,0,0)
   lampLine.value[i].set(...v,span?1/Math.max(.0001,v.lengthSq()):0)
   i++
  }
  lampCount.value=i
 }
 return {attach,update}
}

export const localGLSL=`
 uniform int lampCount;
 uniform vec4 lampPos[${capacity}],lampInk[${capacity}],lampLine[${capacity}];
 // Short strings are line sources. Keep the two strongest contributions
 // per surface, independent of the order in which the scene was assembled.
 vec3 nearby(vec3 p,vec3 axis){
  vec4 first=vec4(0.),second=vec4(0.);
  for(int i=0;i<${capacity};i++){
   if(i>=lampCount)break;
   vec3 d=lampPos[i].xyz-p;
   vec4 line=lampLine[i];
   d+=line.xyz*clamp(-dot(d,line.xyz)*line.w,0.,1.);
   float r=lampPos[i].w;
   float dist2=dot(d,d);
   if(dist2>=r*r)continue;
   float facing=max(0.,dot(axis,d)*inversesqrt(max(.0001,dist2)));
   float edge=1.-sqrt(dist2)/r;
   float flux=lampInk[i].w*edge*edge*(.16+.84*facing);
   vec4 hit=vec4(lampInk[i].rgb*flux,flux);
   if(flux>first.w){second=first;first=hit;}
   else if(flux>second.w)second=hit;
  }
  return first.rgb+second.rgb;
 }
`
