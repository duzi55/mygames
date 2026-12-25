import {brushEdges,coverageGLSL} from './coverage.js'
import {light,shadowGLSL,dyeGLSL,occlusionVertex,occlusionFragment} from '../lighting/light.js'
import * as T from 'three'
import {clock,breeze,wind,gust} from '../environment/wind.js'
import {air,depthTint,sin,cos,sqrt,abs,floor,min,TAU,r,palette,scene,texture} from './batches.js'
export const autumn=palette('572539 702837 8d302a a73d20 bf491b d25a1f e97823 f59630 f9b44e ffd479')
export const fir=palette('1c2b31 203337 2b403a 365443 4c6a45 647f48 80994e a4ad5b c4be72 ebda8a')
// A tiny dry-brush atlas shared by every crown. White paint on transparent canvas.
export function paint(){
 return texture(512,(c,w)=>{
  for(let tile=0;tile<16;tile++){
   c.save()
   c.translate((tile%4+.5)*128,(floor(tile/4)+.5)*128)
   c.fillStyle='white'
   for(let i=0;i<76;i++){
    const y=r(-42,42),f=sqrt(1-(y/46)**2),x=r(-10,9)
    c.save()
    c.translate(x,y);c.rotate(r(-.23,.22))
    c.beginPath()
    c.ellipse(0,0,min(52-abs(x),f*r(24,53)),r(1.9,9.6),0,0,TAU)
    c.fill()
    c.restore()
   }
   for(let j=0;j<110;j++){
    const a=r(0,TAU),s=r(38,56)
    c.beginPath();c.ellipse(s*cos(a),s*sin(a)*.93,r(1.2,6),r(.7,3),r(-.6,.6),0,TAU);c.fill()
   }
   c.restore()
  }
 })
}
export function pigment(ramp,value){
 return ramp(Math.round(value*9)*.11+r(-.018,.018))
}
// Crowns, moss and grass use the very same stipple atlas and projection.
export function renderMarks(offsets,ink,directions,shape,brush,foliage=false,layered=false,normals=null,radials=null,rooted=false){
 const g=new T.InstancedBufferGeometry()
 const quad=new T.PlaneGeometry(1,1)
 g.index=quad.index
 g.setAttribute('position',quad.attributes.position)
 g.setAttribute('uv',quad.attributes.uv)
 for(const [name,list,d] of [['anchor',offsets,3],['ink',ink,3],['direction',directions,4],['shape',shape,4]])
  g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(list),d))
 if(radials)g.setAttribute('radial',new T.InstancedBufferAttribute(new Float32Array(radials),2))
 if(normals)g.setAttribute('leafNormal',new T.InstancedBufferAttribute(new Float32Array(normals),4))
 g.instanceCount=offsets.length/3
 const mat=new T.ShaderMaterial({
  ...brushEdges,
  side:rooted?T.DoubleSide:T.FrontSide,
  defines:rooted?{ROOTED_SPRAYS:1,RIGID_BOLE:1}:{},
  uniforms:{...light,air,brushSamples:{value:0},brush:{value:brush},seconds:clock,windPower:wind,gustPoint:gust},
  vertexShader:`
   ${breeze}
   attribute vec3 anchor, ink;
   attribute vec4 direction,shape;
   ${layered?occlusionVertex:''}
   ${foliage?shadowGLSL+dyeGLSL+'attribute vec4 leafNormal;attribute vec2 radial;uniform vec3 beam;':''}
   varying vec3 col;
   varying vec2 coord;
   varying vec3 world;varying float facingLight;
   void main(){
    ${layered?'hideTree=transmission[int(leafNormal.w)];':''}
    facingLight=.75;
    ${foliage?`
     #ifdef ROOTED_SPRAYS
      // Reject a whole spray only once even its wind envelope is outside
      // the viewport. Keep a generous margin for off-centre projections.
      vec4 center=projectionMatrix*modelViewMatrix*vec4(anchor,1.);
      float reach=max(shape.x,shape.y)*1.7+.52;
      if(center.w < -reach || any(greaterThan(abs(center.xy),vec2(abs(center.w))+reach*
        (vec2(projectionMatrix[0].x,projectionMatrix[1].y)+abs(projectionMatrix[2].xy)+1.) ))){
       gl_Position=vec4(2.,2.,2.,1.);return;
      }
     #endif
     vec3 axis=normalize((vec4(normalMatrix*leafNormal.xyz,0.)*viewMatrix).xyz);
     facingLight=dot(axis,beam);
     vec3 outward=mat3(modelMatrix)*vec3(radial.x,0.,radial.y);
     float side=dot(outward.xz,beam.xz)/max(.01,length(modelMatrix[0].xyz));
     float lit=leafLight((modelMatrix*vec4(anchor,1.)).xyz,shape.x*.19);
     float level=ink.y+lit*${layered?'.36':'.375'}+.108*facingLight+side*${layered?'.228':'.197'};
     float band=level*9.;
     float paint=(floor(band)+smoothstep(.13,.87,fract(band)))*.11;
     col=dye(ink.x,paint+ink.z);
    `:'col=ink;'}
    coord=(vec2(mod(shape.w,4.),floor(shape.w*.25))+uv)*.25;
    vec3 place=anchor;
    float roll=0.;
    ${foliage?`
     float gust=windPower*currentAt(anchor)+puff(anchor);
     // Nearby marks follow a single spray. Atlas tile IDs are unrelated
     // to branch position and should not give adjacent leaves opposite rolls.
     float flutter=windPower*sin(3.6*seconds-1.7*anchor.x+anchor.y*2.15+anchor.z*1.6);
     float scale=mix(1.,.74,direction.w);
     #ifndef ROOTED_SPRAYS
      scale*=windDetail((modelMatrix*vec4(anchor,1.)).xyz,shape.y);
     #endif
     place+=treeBend(anchor)+scale*vec3(.032*gust+.011*flutter,.019*flutter-.008*gust,.015*gust);
     roll=scale*(.088*gust+.061*flutter);
    `:`
     float h=direction.y;
     if(h>0.){
      float gust=windPower*currentAt(anchor)+puff(anchor);
      place+=bladeBend(anchor,h);
      roll=-.27*gust*smoothstep(0.,.185,h)*windDetail((modelMatrix*vec4(anchor,1.)).xyz,h);
     }
    `}
    // Keep the lighting sample attached to the rooted pigment as the tip
    // moves through neighbouring texels of the solar depth map.
    world=(modelMatrix*vec4(anchor,1.)).xyz;

    #ifdef ROOTED_SPRAYS
     // Orient the painted stem along the bough. Tilt its cross axis by
     // the spray normal, retaining its real depth as the camera turns.
     vec3 along=normalize(direction.xyz);
     vec3 width=cross(vec3(0.,1.,0.),along);
     if(dot(width,width)<.001){
      width=cross(vec3(1.,0.,0.),along);
     }
     width=normalize(width);
     // Adjacent fans bank at different, fixed angles. A whole whorl
     // cannot turn edge-on at once, even from below or beside the tree.
     float bank=leafNormal.y*2.45;
     width=cos(bank)*width+sin(bank)*cross(along,width);
     float a=shape.z+roll;
     vec2 local=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*shape.xy*vec2(1.24,1.62));
     vec3 tip=place+along*local.x+width*local.y;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(tip,1.);
    #else
    vec4 p=modelViewMatrix*vec4(place,1.);
    ${foliage?`
     // Keep the depth order of overlapping brush cards. Apply the wind
     // to their projected centres, without exchanging whole layers of ink.
     float restZ=(modelViewMatrix*vec4(anchor,1.)).z;
     if(projectionMatrix[2].w<0.&&p.z<-.1)p.xy*=restZ/p.z;
     p.z=restZ;
    `:''}
    vec2 d=(mat3(modelViewMatrix)*direction.xyz).xy;
    float a=shape.z+roll+(direction.w>.5?atan(d.y,d.x):0.);
    vec2 local=position.xy*shape.xy;
    mat2 twist=mat2(cos(a),sin(a),-sin(a),cos(a));
    if(direction.w<0.){
     vec2 xz=twist*vec2(local.x,-local.y);
     p+=modelViewMatrix*vec4(xz.x,dot(xz,direction.xz),xz.y,0.);
    }else{
     local.x*=mix(1.,.65+.35*length(d),direction.w);
     p.xy+=twist*local;
    }
    gl_Position=projectionMatrix*p;
    #endif
   }`,
  fragmentShader:`
   ${depthTint}
   ${coverageGLSL}
   ${layered?occlusionFragment:''}
   uniform sampler2D brush;
   varying vec3 col;
   varying vec2 coord;
   varying vec3 world;varying float facingLight;
   void main(){
    vec4 mark=texture2D(brush,coord);
    float coverage=brushCoverage(mark.a,.42);
    vec3 c=col;
    ${layered?`
     float nearLeaf=air*(1.-smoothstep(2.5,11.,1./gl_FragCoord.w));
     float value=clamp(mark.r/mark.a,.13,.91)-.53;
     c*=1.+value*(.25+.79*nearLeaf);
     c+=vec3(.031,.017,.006)*max(0.,value)*nearLeaf;
    `:''}
    ${layered?'revealWolf();':''}
    gl_FragColor=vec4(illuminate(c,world,${foliage?'1.':'0.'},facingLight),coverage);
    #include <colorspace_fragment>
    gl_FragColor.rgb=aerial(gl_FragColor.rgb);
   }`
 })
 const mesh=new T.Mesh(g,mat)
 if(foliage)mesh.userData.treePart='crown'
 mesh.layers.enable(1)
 // Changing the population on pointer-up makes the entire canopy pop.
 // Only non-foliage details can opt into the legacy reduced batch.
 mesh.frustumCulled=false
 mesh.userData.fixed=true;scene.add(mesh)
 if(foliage)return mesh
 const draft=new T.InstancedBufferGeometry()
 draft.index=quad.index
 draft.setAttribute('position',quad.attributes.position)
 draft.setAttribute('uv',quad.attributes.uv)
 for(const name of ['anchor','ink','direction','shape',...(normals?['leafNormal','radial']:[])]){
  const {array,itemSize:n}=g.attributes[name]
  const stride=6,length=Math.floor(g.instanceCount/stride),picked=new Float32Array(n*length)
  for(let i=0;i<length;i++){
   for(let j=0;j<n;j++)picked[i*n+j]=array[i*stride*n+j]
   if(name==='shape'){picked[i*n]*=1.62;picked[i*n+1]*=1.57}
  }
  draft.setAttribute(name,new T.InstancedBufferAttribute(picked,n))
  draft.instanceCount=length
 }
 mesh.userData.draft=draft
 return mesh
}
