import * as T from 'three'
import {scene,resetSeed,r,V,cos,sin,TAU,capture} from '../../materials/batches.js'
import {brushEdges,coverageGLSL} from '../../materials/coverage.js'
import {light,lightGLSL} from '../../lighting/light.js'
import {clock,breeze,wind,gust} from '../../environment/wind.js'
import {sheafInk} from '../../environment/golden-awns.js'
import {meadowGreen} from '../../environment/land.js'
import {understory} from '../../environment/understory.js'

const {smoothstep}=T.MathUtils
const tile=6,steps=23,count=steps*steps,reach=16

// Reuse the wild grass atlas on arched sheaves near the camera. A ring of
// small, seeded cells replaces the meadow wash only within walking range.
function sheaves(floor,trail,cover){
 const material=new T.ShaderMaterial({
  ...brushEdges,side:T.DoubleSide,
  uniforms:{...light,windPower:wind,seconds:clock,gustPoint:gust,paintAtlas:{value:sheafInk()},brushSamples:{value:0}},
  vertexShader:`
   ${breeze}
   attribute vec3 anchor;
   attribute vec4 habit;
   varying vec3 stroke;
   varying vec3 tint,world;
   varying float direct;
   uniform vec3 beam;
   void main(){
    float t=uv.y;
    float d=distance(anchor,cameraPosition);
    float phase=fract(47.53*habit.x);
    float fade=1.-smoothstep(7.+4.*phase,16.,d);
    float h=t*habit.z*fade;
    vec2 axis=habit.xy;
    vec2 lean=vec2(.18+.16*sin(anchor.z*1.78),.026)+axis*.23;
    vec2 across=vec2(axis.y,-axis.x);
    vec2 offset=across*(uv.x-.5)*habit.z*(1.19+.46*t)*fade;
    world=anchor+vec3(offset.x,h,offset.y)+h*t*vec3(lean.x,0.,lean.y);
    vec3 p=world+bladeBend(anchor,h)*.64;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    float tile=floor(phase*16.);
    stroke=vec3((vec2(mod(tile,4.),floor(tile*.25))+.006+.988*uv)*.25,t);
    vec3 n=normalize(vec3(axis.x*.58-lean.x,.86,axis.y*.58-lean.y));
    direct=clamp(.47+.55*dot(beam,n),.07,1.);
    vec3 hay=mix(vec3(.405,.252,.116),vec3(1.,.817,.438),smoothstep(.06,.79,t));
    vec3 green=mix(vec3(.127,.17,.107),vec3(.692,.712,.316),smoothstep(.04,.86,t));
    tint=mix(hay,green,habit.w)*(.82+.27*phase);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${coverageGLSL}
   varying vec3 stroke,tint,world;
   varying float direct;
   uniform sampler2D paintAtlas;
   void main(){
    vec4 ink=texture2D(paintAtlas,stroke.xy);
    float alpha=brushCoverage(ink.a,.295);
    float sun=direct*(1.-shadowAt(world));
    float value=clamp(ink.r/max(.1,ink.a),.12,.92);
    vec3 hue=tint*(.81+.41*value);
    hue+=sun*vec3(.11,.09,.046)*smoothstep(.74,.94,stroke.z);
    vec3 pigment=wash(hue,sun,1.)*mix(vec3(.47,.54,.66),vec3(1.13,1.08,1.),sun);
    gl_FragColor=vec4(pigment,alpha);
   }`
 })
 const source=new T.PlaneGeometry(1,1,1,2)
 const cells=Array.from({length:49},()=>{
  const g=new T.InstancedBufferGeometry()
  g.index=source.index
  g.setAttribute('position',source.attributes.position)
  g.setAttribute('uv',source.attributes.uv)
  for(const [key,n] of [['anchor',3],['habit',4]]){
   const a=new T.InstancedBufferAttribute(new Float32Array(count*n),n)
   g.setAttribute(key,a.setUsage(T.DynamicDrawUsage))
  }
  g.boundingSphere=new T.Sphere()
  const mesh=new T.Mesh(g,material)
  mesh.name='林缘草穗'
  mesh.visible=false
  scene.add(mesh)
  return mesh
 })
 function plant(g,i,j){
  // Cell coordinates are part of the seed. Reversing direction recovers
  // exactly the same grass, without a growing map of visited terrain.
  resetSeed((Math.imul(i,182127)+Math.imul(j,345721)+687351)>>>0)
  const {anchor,habit}=g.attributes
  let n=0
  for(let k=0;k<count;k++){
   const x=tile*(i+(k%steps+r())/steps),z=tile*(j+(Math.floor(k/steps)+r())/steps)
   const edge=Math.abs(x-trail(z)),gap=edge+r(-.18,.18)
   if(gap<.51)continue
   const [bed,foot]=cover(x,z)
   if(foot>.86)continue
   const green=Math.max(smoothstep(bed,.04,.81),1-smoothstep(gap,.86,1.85))
   const patch=.79+.16*sin(.73*x+z*2.13)+.08*cos(z*5+x*3)
   const h=(.53-.247*green)*patch*r(.73,1.29)*smoothstep(gap,.41,1.09)
   if(h<.064)continue
   const a=r(0,TAU)
   anchor.setXYZ(n,x,floor(x,z)-.046,z)
   habit.setXYZW(n,cos(a),sin(a),h,green)
   n++
  }
  anchor.needsUpdate=habit.needsUpdate=true
  g.instanceCount=n
  const x=(i+.5)*tile,z=(j+.5)*tile
  g.boundingSphere.center.set(x,floor(x,z),z)
  g.boundingSphere.radius=tile*.92
 }
 const seen=new T.Frustum(),matrix=new T.Matrix4()
 const mod7=x=>((x%7)+7)%7
 return eye=>{
  eye.updateMatrixWorld(true,false)
  seen.setFromProjectionMatrix(matrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
  const u=Math.floor(eye.position.x/tile),v=Math.floor(eye.position.z/tile)
  const sphere=new T.Sphere()
  for(let i=u-3;i<=u+3;i++)for(let j=v-3;j<=v+3;j++){
   const mesh=cells[mod7(i)+7*mod7(j)]
   const x=(i+.5)*tile,z=(j+.5)*tile
   sphere.center.set(x,floor(x,z),z)
   sphere.radius=tile*.92
   mesh.visible=sphere.distanceToPoint(eye.position)<reach&&seen.intersectsSphere(sphere)
   if(mesh.visible&&mesh.userData.key!==i*65536+j){
    plant(mesh.geometry,i,j)
    mesh.userData.key=i*65536+j
   }
  }
 }
}

export function verge(floor,trail,cover){
 const grass=sheaves(floor,trail,cover)
 const patch=new T.Group()
 scene.add(patch)
 const update=capture(patch,()=>{
  const plants=understory(meadowGreen,true)
  resetSeed(6372)
  for(const center of [-6,29])for(let i=0;i<570;i++){
   const z=center+r(-8,7),x=trail(z)+r(-6.3,6.3),edge=Math.abs(x-trail(z))
   const [bed,foot]=cover(x,z)
   if(edge<.43||foot>.87||bed<.15&&edge>1.54)continue
   const root=V(x,floor(x,z)-.024,z)
   const value=r(.34,.685)-.19*foot
   if(i%9===0)plants.rosette(root,value,r(.21,.59),i%3===0&&i%2===0)
   else if(i%5===0)plants.sorrel(root,value,r(.145,.24))
   else plants.turf(root,value,r(.085,.242))
  }
  return plants.finish(10)
 })
 for(const mesh of patch.children)mesh.material.uniforms.air={value:.07}
 return eye=>{grass(eye);update(eye)}
}
