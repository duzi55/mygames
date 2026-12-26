import * as T from 'three'
import {air,depthTint,palette,TAU} from '../materials/batches.js'
import {light} from '../lighting/light.js'
import {clock,breeze,wind,gust} from './wind.js'

// Sparse, short strokes break the skyline of a painted slope. Each cluster
// has a fixed footprint, a handful of bent, cut tips and one index range.
// Changing the route filters these ranges for both the sun and the camera.
export function fieldGrass(ground,params,windPower=wind){
 const {mesh,bounds:[x0,z0,x1,z1],heightAt,metresPerUnit:m}=ground
 const {seed,shortGrass,groundStyle}=params
 const tint=palette(groundStyle?'52472a 7c6f39 978344 cc9e49 ecc266 ffe299 ffe7b1':'223429 324528 53662f 7b833c a9af50 d7cd74 f4dd94')
 const positions=[],lifts=[],colors=[],indices=[],clumps=[]
 const area=(x1-x0)*(z1-z0)*m*m,cell=Math.max(1.16,Math.sqrt(area/4400))/m
 let state=seed
 const r=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 for(let iz=Math.floor(z0/cell);iz*cell<z1;iz++){
  for(let ix=Math.floor(x0/cell);ix*cell<x1;ix++){
   state=seed^Math.imul(ix,363650799)^Math.imul(iz,947431381)
   const x=(ix+r())*cell,z=(iz+r())*cell
   const patch=Math.sin(.47*x*m+.24*z*m)+.58*Math.sin(.97*z*m-.24*x*m)
   if(r()>shortGrass*.01*(.56+.32*patch))continue
   const groups=r(1,4.6),pigment=r(.21,.84),bearing=r(0,TAU)
   for(let j=0;j<groups;j++){
    const cx=x+r(-.51,.51)/m,cz=z+r(-.29,.29)/m
    const start=indices.length,tall=r(.125,.356)/m,leaves=Math.floor(r(3,7))
    for(let i=0;i<leaves;i++){
     const px=cx+r(-.54,.54)*tall,pz=cz+r(-.46,.46)*tall,py=heightAt(px,pz)
     if(py===null)continue
     const a=bearing+r(-1.9,1.9),h=tall*r(.52,1.18),w=h*r(.096,.174)
     const lean=h*r(.1,.65),sx=Math.sin(a),sz=Math.cos(a),tone=pigment+r(-.16,.15)
     const k=lifts.length
     function mark(t,side,ink){
      const bend=lean*t*(.61+.39*t)
      positions.push(px+sx*bend+sz*w*side,py+h*t,pz+sz*bend-sx*w*side)
      lifts.push(t*h)
      colors.push(...tint(ink))
     }
     mark(-.045,-.87,tone-.31);mark(0,.78,tone-.24)
     mark(.57,-1,tone-.09);mark(.7,.73,tone+.05)
     mark(1,r(-.71,.61),tone+.184)
     indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
    }
    if(indices.length>start){
     clumps.push({x:cx,z:cz,start,end:indices.length})
     ground.underpaint?.(cx,cz,tall*1.31,.32)
    }
   }
  }
 }
 if(!indices.length)return
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('rise',new T.Float32BufferAttribute(lifts,1))
 geometry.setAttribute('ink',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(indices)
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,
  uniforms:{...light,air,windPower,seconds:clock,gustPoint:gust,metresPerUnit:{value:m}},
  vertexShader:`
   ${breeze}
   attribute float rise;
   attribute vec3 ink;
   uniform float metresPerUnit;
   varying vec3 world,colorInk;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    colorInk=ink;
    world+=bladeBend(world,max(rise,0.)*metresPerUnit)/metresPerUnit;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${depthTint}
   varying vec3 world,colorInk;
   void main(){
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    float f=abs(dot(n,beam));
    gl_FragColor=vec4(illuminate(colorInk*(.8+.42*f),world,0.,f,n),1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb=aerial(gl_FragColor.rgb);
   }`
 })
 const grass=new T.Mesh(geometry,material)
 grass.name='坡地短草'
 grass.userData.solidOccluder=true
 mesh.add(grass)
 const index=geometry.index,original=index.array.slice()
 return clearance=>{
  let count=0
  for(const {x,z,start,end} of clumps){
   if(clearance&&clearance(x,z)<.53)continue
   index.array.set(original.subarray(start,end),count)
   count+=end-start
  }
  index.needsUpdate=true
  geometry.setDrawRange(0,count)
 }
}
