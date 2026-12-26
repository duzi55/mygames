import * as T from 'three'
import {paint} from '../../../src/materials/brush.js'
import {light,lightGLSL} from '../../../src/lighting/light.js'
import {brushEdges,coverageGLSL} from '../../../src/materials/coverage.js'

// Oriented dabs are fixed in the tangent plane of soil or a spray of leaves.
// Looking over a roof cannot rotate an edge of grass towards the lens.
export function daubs(parent){
 const anchor=[],along=[],across=[],normal=[],pigment=[]
 function dab(p,u,v,n,ink,tile){
  anchor.push(...p);along.push(...u);across.push(...v);normal.push(...n)
  pigment.push(ink>>16&255,ink>>8&255,ink&255,tile)
 }
 function finish(){
  const g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1)
  g.index=quad.index
  g.setAttribute('position',quad.attributes.position)
  g.setAttribute('uv',quad.attributes.uv)
  for(const [name,list] of [['anchor',anchor],['along',along],['across',across],['axis',normal]]){
   g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(list),3))
  }
  g.setAttribute('pigment',new T.InstancedBufferAttribute(new Uint8Array(pigment),4,true))
  g.instanceCount=anchor.length/3
  const material=new T.ShaderMaterial({
   ...brushEdges,side:T.DoubleSide,uniforms:{...light,brush:{value:paint()},brushSamples:{value:0}},
   vertexShader:`
    attribute vec3 anchor,along,across,axis;
    attribute vec4 pigment;
    varying vec3 world,n,ink;
    varying vec2 coord;
    void main(){
     n=normalize((vec4(normalMatrix*axis,0.)*viewMatrix).xyz);
     vec3 stroke=position.x*along+position.y*across;
     #ifdef DISTANT_MEADOW
      // At walking distance the planted ground owns these silhouettes.
      vec3 root=(modelMatrix*vec4(anchor,1.)).xyz;
      stroke*=smoothstep(10.,28.,distance(cameraPosition,root));
     #endif
     vec3 p=anchor+stroke;
     world=(modelMatrix*vec4(p,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
     float tile=floor(pigment.a*255.+.5);
     coord=(vec2(mod(tile,4.),floor(tile/4.))+uv)*.25;
     ink=pigment.rgb;
    }`,
   fragmentShader:`
    ${lightGLSL}
    ${coverageGLSL}
    uniform sampler2D brush;
    varying vec3 world,n,ink;
    varying vec2 coord;
    void main(){
     float a=brushCoverage(texture2D(brush,coord).a,.41);
     float f=dot(n,beam);
     vec3 wash=mix(ink*vec3(.31,.413,.57)+vec3(.027,.033,.052),ink*vec3(1.12,1.067,.96)+.019,smoothstep(-.16,.591,f));
     vec3 c=sRGBTransferEOTF(vec4(wash,1.)).rgb;
     gl_FragColor=vec4(illuminate(c,world+.042*n,0.,f,n),a);
     #include <colorspace_fragment>
    }`
  })
  const mesh=new T.Mesh(g,material)
  mesh.name='草叶与灌木笔触'
  mesh.frustumCulled=false;mesh.userData.fixed=true
  parent.add(mesh)
  return mesh
 }
 return {dab,finish}
}
