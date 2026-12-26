import * as T from 'three'
import {scene} from '../../materials/batches.js'
import {light,lightGLSL} from '../../lighting/light.js'
import {grainGLSL} from '../../materials/grain.js'
import {margins} from './country.js'
import {slopeWash} from '../../materials/slope-wash.js'
import {countryY,coastZ,seaLevel,unit,beach,shore,coastDistance} from './landscape.js'
import {coast} from '../../environment/coast.js'
import {skyCamera} from '../../camera/sky.js'
import {wind} from '../../environment/wind.js'
import {assemble} from '../../core/assemble.js'
import {builders} from '../../../library/builders/sky.js'
import {recipe} from '../../../library/catalog.js'

// A connected skirt leaves the walkable grid at its exact edge vertices.
// Broad terraces give way to blue atmospheric layers at the horizon.
function plains({mesh,bounds:[west,north,east,south]}){
 const rx=(east-west)/2,rz=(south-north)/2,cx=west+rx,cz=north+rz
 const g=mesh.geometry,{widthSegments:w,heightSegments:h}=g.parameters
 const edge=[],stride=w+1
 for(let i=0;i<w;i++)edge.push(i)
 for(let j=0;j<h;j++)edge.push(stride*j+w)
 for(let i=w;i>0;i--)edge.push(stride*h+i)
 for(let j=h;j>0;j--)edge.push(stride*j)
 const a=g.attributes.position,n=edge.length,p=[],inland=[],indices=[],rings=[]
 for(let j=0;j<=55;j++){
  const expansion=j*.018+j*j*.00062+Math.max(0,j-21)**2*.0044
  rings.push(1+expansion)
  for(let i=0;i<n;i++){
   const at=edge[i],x=cx+(a.getX(at)-cx)*(1+expansion),z=cz+(a.getZ(at)-cz)*(1+expansion)
   const y=j===0?a.getY(at):countryY(x,z)
   const k=p.length/3,b=i===n-1?k-i:k+1
   p.push(x,y,z)
   inland.push(coastDistance(x,z))
   if(j&&z>-239)indices.push(k-n,k,b-n,b-n,k,b)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setIndex(indices)
 geo.setAttribute('inland',new T.Float32BufferAttribute(inland,1))
 geo.computeVertexNormals()
 const bounds=[-263,-138,263,303]
 const ink=slopeWash({bounds,metresPerUnit:1,floorY:countryY,params:{seed:712,strokeScale:.83,groundStyle:1,ochre:54}})
 margins(ink,bounds,true)
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{...light,slopeInk:{value:ink},turf:mesh.material.uniforms.brush},
  vertexShader:`
   attribute float inland;
   varying vec3 world,axis;
   varying float dune;
   void main(){
    world=position;axis=normal;dune=inland;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${grainGLSL}
   varying vec3 world,axis;
   varying float dune;
   uniform sampler2D slopeInk,turf;
   void main(){
    vec2 p=world.xz;
    float dist=length(world-cameraPosition);
    float dry=texture2D(turf,p*vec2(.021,.079)).g-.407;
    float shortStroke=texture2D(turf,mat2(.92,.39,-.39,.92)*p*vec2(.091,.49)).g-.41;
    vec2 uv=(p+vec2(263.,138.))/vec2(526.,441.);
    float edges=smoothstep(.0,34.,max(abs(p.x)-64.,abs(p.y-48.)-96.));
    vec3 crop=texture2D(slopeInk,uv+vec2(.0038,.0022)*dry).rgb;
    float variation=dab(p*vec2(.086,.217)+.31*dry);
    vec3 field=mix(vec3(.905,.68,.318),crop,.58+.35*edges);
    field+=vec3(.78,.67,.41)*(1.61*dry+.92*shortStroke+.216*(variation-.45));
    // Long, irregular bands of stubble follow the low terraces out
    // to the bay. The direction is world-locked, including from the sand.
    float lower=edges*smoothstep(62.,100.,-p.x)*(1.-smoothstep(-1.,61.,p.y));
    float terrace=p.y-.14*p.x+1.29*sin(p.x*.092)+dry;
    float cropTone=dab(vec2(p.x*.027,terrace*.141));
    float bank=smoothstep(.57,.88,cropTone+shortStroke*.82);
    field=mix(field,field*vec3(.54,.79,.81),bank*lower*.94);
    field+=lower*vec3(.24,.19,.09)*(dab(vec2(p.x*.048,terrace*.36)+dry*.81)-.53);
    float duneGrass=(1.-smoothstep(6.9,11.9,dune+dry*3.41+1.7*variation));
    vec3 bankPaint=mix(vec3(.369,.409,.245),vec3(.763,.641,.347),cropTone);
    bankPaint+=vec3(1.,.89,.66)*(.57*dry+.36*shortStroke+.22*(variation-.38));
    field=mix(field,bankPaint,.84*duneGrass);
    vec3 n=normalize(axis);
    float sun=clamp(dot(n*sign(n.y),beam),0.,1.);
    field*=.729+.305*sun;
    vec3 haze=mix(vec3(.349,.446,.333),vec3(.361,.531,.618),smoothstep(118.,363.,dist));
    field=mix(field,vec3(.739,.628,.412),1.-smoothstep(-.14,1.47,world.y+4.12+.32*dry));
    field=mix(field,haze+.087*dry,smoothstep(67.,321.,dist)*.88);
    gl_FragColor=vec4(wash(field,sun,0.),1.);
   }`
 })
 const field=new T.Mesh(geo,mat)
 field.name='地平线田畴'
 scene.add(field)
 // Each sector is a trapezoid. Locate the same triangle as the
 // renderer, including in the expanding strips beyond walking distance.
 // Sampling the analytic hillside here makes crops hover over hollows.
 const vertices=geo.attributes.position
 function heightAt(x,z){
  const u=(x-cx)/rx,v=(z-cz)/rz,r=Math.max(Math.abs(u),Math.abs(v))
  if(r<1||r>rings.at(-1)||z< -239)return null
  let j=1
  while(rings[j]<r)j++
  const inner=rings[j-1],outer=rings[j],f=(r-inner)/(outer-inner)
  const perimeter=Math.abs(v)>=Math.abs(u)
   ? (v<0?w*(1+u/r)*.5:w+h+w*(1-u/r)*.5)
   : (u>0?w+h*(1+v/r)*.5:2*w+h+h*(1-v/r)*.5)
  const i=Math.floor(perimeter)%n,next=(i+1)%n
  const across=perimeter-Math.floor(perimeter),a=(j-1)*n+i,c=(j-1)*n+next
  if(across*r<=inner*(1-f)){
   const t=across*r/inner
   return vertices.getY(a)*(1-f-t)+vertices.getY(a+n)*f+vertices.getY(c)*t
  }
  const t=(1-across)*r/outer
  return vertices.getY(c)*(1-f)+vertices.getY(a+n)*t+vertices.getY(c+n)*(f-t)
 }
 return {mesh:field,heightAt}
}

// Heights and spans are angular targets converted to metres here, once.
// A player can walk underneath this outlook and turn toward the inland bank.
function clouds(sky){
 const banks=[]
 function bank(form,seed,x,z,base,width,height,yaw,shade,depth=1){
  const model=assemble('sky.'+form,{seed,cloudSpan:width/1000,cloudShade:shade,opticalDepth:depth},builders)
  const root=model.root
  root.scale.y*=height/model.bounds.max.y
  root.rotation.y=yaw
  root.position.set(x,base,z)
  sky.add(root)
  banks.push(model)
 }
 bank('cumulus',2368,-4080,-15000,424,10360,5413,.27,.91,1.68)
 bank('cumulus',6948,-3450,-15400,410,8830,3960,-.14,.92,1.74)
 bank('cumulus',7202,2100,-13500,536,11032,5095,.34,.95,1.78)
 bank('stratus',578,-3530,-25500,221,15800,1450,.08,.98)
 bank('stratus',7349,9300,-21300,467,13600,1050,-.24,.92)
 bank('fractus',6132,-7490,-16110,701,8270,1491,.36,.96)
 bank('fractus',2519,320,-18900,1120,4370,843,.08,.96)
 bank('cumulus',5185,-10950,-6590,617,6520,3140,1.08,.93,1.38)
 bank('stratus',8731,-11200,1210,450,13100,1670,1.52,.93)
 bank('stratus',1873,11700,1330,513,14500,1390,-1.51,.88)
 bank('cumulus',5360,-4810,14680,1142,8850,3220,2.94,.86)
 bank('fractus',5186,2750,12520,972,7410,1130,-2.95,.79)
 return seconds=>{
  for(const m of banks)m.update(seconds,null,{wind:wind.value,cycle:false})
 }
}

export function skyline(ground,slices){
 const land=plains(ground)
 slices.add(land.mesh,24)
 const coastRoot=new T.Group()
 coastRoot.position.set(0,seaLevel,coastZ)
 coastRoot.scale.setScalar(unit)
 scene.add(coastRoot)
 const bay=coast(coastRoot,recipe('nature.coast').params,{shore,height:beach,inlandRows:[1.45,1.81,2.26,2.76,3.19,3.84,4.56,5.64]})
 const skyWorld=new T.Scene(),eye=new T.PerspectiveCamera()
 const evolve=clouds(skyWorld)
 const sky=new T.Mesh(new T.SphereGeometry(65400,64,36),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{sky:light.sky,beam:light.beam},
  vertexShader:`varying vec3 direction;
   void main(){direction=position-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   ${grainGLSL}
   uniform vec3 sky,beam;
   varying vec3 direction;
   void main(){
    vec3 dir=normalize(direction);
    vec2 p=vec2(atan(dir.x,-dir.z),dir.y);
    float band=brush(p*vec2(6.,24.));
    float grain=dab(p*vec2(74.,136.)+band*1.3);
    vec3 blue=mix(vec3(.399,.575,.678),vec3(.098,.362,.53),smoothstep(-.036,.215,dir.y));
    blue=mix(blue,vec3(.054,.266,.458),smoothstep(.18,.67,dir.y));
    blue+=vec3(.08,.071,.06)*(band-.49)+.021*(grain-.5);
    blue=mix(blue,vec3(.991,.593,.287),sky.y*(.37+pow(max(0.,dot(dir,beam)),3.)*.63));
    gl_FragColor=vec4(mix(vec3(.037,.073,.139),blue,sky.x),1.);
   }`
 }))
 sky.renderOrder=-1
 sky.name='天际'
 skyWorld.add(sky)
 return {scene:skyWorld,camera:eye,outerFloor:land.heightAt,update(seconds,camera){
  skyCamera(camera,eye)
  evolve(seconds)
  bay.update(seconds,camera)
 }}
}
