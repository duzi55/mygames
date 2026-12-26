// A brush dab is an oriented patch, never a camera-facing sprite.
import * as T from 'three'
import {paint} from '../../../src/materials/brush.js'
import {resetSeed} from '../../../src/materials/batches.js'
import {brushEdges,coverageGLSL} from '../../../src/materials/coverage.js'
import {light,lightGLSL} from '../../../src/lighting/light.js'
import {roller} from './mason.js'
export function sprays(parent){
 const pts=[],vx=[],vy=[],normal=[],inks=[]
 const r=roller(55319)
 function dab(p,u,v,n,ink,leaf=true){
  pts.push(...p);vx.push(...u);vy.push(...v);normal.push(...n)
  inks.push(ink>>16&255,ink>>8&255,ink&255,Math.floor(r(0,16))+(leaf?16:0))
 }
 function finish(){
  resetSeed(3137)
  const brush=paint()
  const geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1)
  geo.index=quad.index
  geo.setAttribute('position',quad.attributes.position)
  geo.setAttribute('uv',quad.attributes.uv)
  for(const [key,list] of [['anchor',pts],['a',vx],['b',vy],['axis',normal]]){
   geo.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(list),3))
  }
  geo.setAttribute('tint',new T.InstancedBufferAttribute(new Uint8Array(inks),4,true))
  geo.instanceCount=pts.length/3
  const mat=new T.ShaderMaterial({
   ...brushEdges,side:T.DoubleSide,
   uniforms:{...light,brush:{value:brush},brushSamples:{value:0}},
   vertexShader:`
    attribute vec3 anchor,a,b,axis;
    attribute vec4 tint;
    varying vec3 p,n,ink;
    varying float green;
    varying vec2 coord;
    void main(){
     p=(modelMatrix*vec4(anchor+position.x*a+position.y*b,1.)).xyz;
     n=normalize((vec4(normalMatrix*axis,0.)*viewMatrix).xyz);
     ink=tint.rgb;
     float code=floor(tint.a*255.+.5);
     green=step(15.5,code);
     float id=mod(code,16.);
     coord=(vec2(mod(id,4.),floor(id/4.))+uv)*.25;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    ${lightGLSL}
    ${coverageGLSL}
    uniform sampler2D brush;
    varying vec3 p,n,ink;
    varying vec2 coord;
    varying float green;
    void main(){
     float alpha=brushCoverage(texture2D(brush,coord).a,.42);
     float f=dot(n,beam),mask=shadowAt(p+.041*n);
     float band=.21*smoothstep(-.33,-.094,f)+.49*smoothstep(.035,.384,f)+.3*smoothstep(.371,.834,f);
     float key=band*(1.-.96*mask);
     vec3 shade=ink*mix(vec3(.578,.632,.714),vec3(.391,.516,.617),green)+vec3(.032,.058,.085);
     vec3 gold=ink*vec3(1.12,1.045,.871)+vec3(.042,.027,.01);
     vec3 color=wash(mix(shade,gold,key),key,green);
     gl_FragColor=vec4(sRGBTransferEOTF(vec4(color,1.)).rgb,alpha);
     #include <colorspace_fragment>
    }`
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false;mesh.userData.fixed=true;mesh.name='向阳的野草与藤蔓'
  parent.add(mesh)
 }
 return {finish,dab}
}
