import {brushEdges,coverageGLSL} from './coverage.js'
import {light,shadowGLSL,dyeGLSL,occlusionVertex,occlusionFragment} from '../lighting/light.js'
import * as T from 'three'
import {clock,breeze,wind,gust} from '../environment/wind.js'
import {air,depthTint,sin,cos,sqrt,abs,floor,min,TAU,r,sat,resetSeed,palette,scene,texture} from './batches.js'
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
 },'paint')
}
// A denser centre and a few split, translucent-looking edge strokes keep
// the backlit underside from resolving into rows of identical oval stamps.
export function canopyAtlas(){
 let state=62839
 const rand=(a,b)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 return texture(768,c=>{
  for(let i=0;i<16;i++){
   c.save()
   c.translate(192*(i%4+.5),192*(floor(i/4)+.5))
   c.beginPath();c.rect(-91,-91,182,182);c.clip()
   function stroke(x,y,w,h,angle,value){
    c.save();c.translate(x,y);c.rotate(angle)
    const shade=Math.floor(255*sat(value))
    c.fillStyle='rgb('+shade+','+shade+','+shade+')'
    for(let k=0;k<18;k++){
     const u=rand(-.9,.9)
     c.beginPath()
     c.ellipse(rand(-.23,.23)*w,u*h,w*sqrt(1-u*u)*rand(.7,1.08),rand(.13,.42)*h,rand(-.15,.15),0,TAU)
     c.fill()
    }
    c.restore()
   }
   const tilt=rand(-.38,.38)
   stroke(0,0,57,48,tilt,.40)
   for(let j=0;j<32;j++){
    const a=j*2.4,f=rand(.29,1),x=55*f*cos(a),y=51*f*sin(a)
    const w=rand(14,33)
    stroke(x,y,w,w*rand(.39,.78),tilt+rand(-.68,.68),rand(.26,.82)-y*.002)
   }
   for(let j=0;j<21;j++){
    const a=j*2.4,f=rand(.78,1)
    stroke(73*f*cos(a),70*f*sin(a),rand(5,16),rand(3,10),rand(-.74,.74),rand(.28,.92))
   }
   c.restore()
  }
 },'canopyAtlas')
}
// Sixteen cut-out sprays. The stem runs along local X, which renderMarks
// projects along the bough. Split, tapered tips keep the edge broken.
export function needleAtlas(){
 resetSeed(73189)
 return texture(768,c=>{
  for(let i=0;i<16;i++){
   c.save()
   c.translate(192*(i%4+.5),192*(Math.floor(i/4)+.5))
   c.beginPath();c.rect(-91,-91,182,182);c.clip()
   c.fillStyle='white'
   function blade(x,y,dx,dy,w){
    const a=Math.atan2(dy,dx),d=Math.hypot(dx,dy)
    c.save();c.translate(x,y);c.rotate(a)
    c.beginPath();c.moveTo(0,0)
    c.quadraticCurveTo(.51*d,-w,d,0)
    c.quadraticCurveTo(.42*d,w*.67,0,0)
    c.fill();c.restore()
   }
   const curl=r(-16,16)
   blade(-86,0,169,curl,24)
   for(let j=0;j<30;j++){
    const f=j/30,x=-80+f*140,y=curl*f*f,side=j%2?1:-1
    const dx=r(26,61)*(1-f*.57),dy=side*r(38,82)*(1-f*.7)
    blade(x,y,dx,dy,r(19,33))
    for(let k=1;k<=5;k++){
     const t=k*.16
     blade(x+t*dx,y+t*dy,r(14,33),side*r(3,25),r(5,14))
    }
   }
   c.restore()
  }
 },'needleAtlas')
}

export function blades(){
 return texture(512,c=>{
  c.fillStyle='#fff'
  for(let i=0;i<16;i++){
   c.save()
   c.translate(i%4*128,Math.floor(i/4)*128)
   // Lay curved strokes along a shared arch. The first four tiles are
   // dense underpainting, the others separate into fine leaves at the rim.
   const body=i<4
   const bow=r(-18,18)
   for(let j=0;j<(body?18:9);j++){
    const f=r(-1,1),y=64+f*(body?47:39),w=body?10:5
    const end=(body?119:111)+r(-8,8)-20*f*f
    c.beginPath();c.moveTo(6+f*f*12,64+f*(body?26:11))
    c.bezierCurveTo(29,y+bow-w*1.6,78,y-w*1.28,end,y+f*4)
    c.bezierCurveTo(85,y+w*1.6,34,y+bow+w,7+f*f*12,64+f*(body?26:11))
    c.fill()
   }
   c.restore()
  }
 },'blades')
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
   #ifdef LIT_CLOUD
    attribute vec3 cloudNormal;
    uniform vec3 beam;
   #endif
   attribute vec4 direction,shape;
   #ifdef GRADED_SPRAYS
    uniform float sprayScale;
   #endif
   ${layered?occlusionVertex:''}
   ${foliage?shadowGLSL+dyeGLSL+'attribute vec4 leafNormal;attribute vec2 radial;uniform vec3 beam;':''}
   #ifdef LEAF_CLUSTER
    varying vec2 slopeLight;
   #endif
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
     world=(modelMatrix*vec4(anchor,1.)).xyz;
     float radius=shape.x*length(modelMatrix[0].xyz)*.19;
     float lit=leafLight(world,radius);
     float level=ink.y+lit*${layered?'.36':'.375'}+.108*facingLight+side*${layered?'.228':'.197'};
     float band=level*9.;
     float paint=(floor(band)+smoothstep(.13,.87,fract(band)))*.11;
     col=dye(ink.x,paint+ink.z);
     #ifdef LEAF_CLUSTER
      vec3 tangent=normalize(cross(abs(axis.y)>.98?vec3(1.,0.,0.):vec3(0.,1.,0.),axis));
      slopeLight=vec2(dot(beam,tangent),dot(beam,cross(axis,tangent)));
      col=vec3(ink.x,level+ink.z,lit);
     #endif
    `:'col=ink;'}
    #ifdef LIT_CLOUD
     vec3 axis=normalize((vec4(normalMatrix*cloudNormal,0.)*viewMatrix).xyz);
     facingLight=dot(axis,beam);
     float facingBand=floor(4.*facingLight+.5)*.25;
     col*=mix(vec3(.68,.81,.94),vec3(1.27,1.19,1.05),.49+.5*facingBand);
    #endif
    coord=(vec2(mod(shape.w,4.),floor(shape.w*.25))+uv)*.25;
    vec3 place=anchor;
    float roll=0.;
    ${foliage?`
     vec3 flowAt=anchor;
     #ifdef GRADED_SPRAYS
      flowAt=world;
     #endif
     float gust=windPower*currentAt(flowAt)+puff(flowAt);
     // Nearby marks follow a single spray. Atlas tile IDs are unrelated
     // to branch position and should not give adjacent leaves opposite rolls.
     float flutter=windPower*sin(3.6*seconds-1.7*flowAt.x+flowAt.y*2.15+flowAt.z*1.6);
     float scale=mix(1.,.74,direction.w);
     #ifndef ROOTED_SPRAYS
      scale*=windDetail((modelMatrix*vec4(anchor,1.)).xyz,shape.y);
     #endif
     vec3 sway=treeBend(flowAt)+scale*vec3(.032*gust+.011*flutter,.019*flutter-.008*gust,.015*gust);
     #ifdef GRADED_SPRAYS
      // The bole uses world-space wind. Undo the instance transform before
      // bending local anchors, including the recipe's centring offset.
      sway=transpose(mat3(modelMatrix))*sway/dot(modelMatrix[0].xyz,modelMatrix[0].xyz);
     #endif
     place+=sway;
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
    vec2 span=shape.xy;
    #ifdef GRADED_SPRAYS
     // Subdivide pigment in place. As the small anchored sprays fill in,
     // the older, broader dabs pull back towards their own centres.
     span*=sprayScale;
    #endif
    #ifndef ROOTED_SPRAYS
     // Camera-facing marks bypass the usual model-space transform below.
     // Keep them in proportion when the receiving scene scales the asset.
     if(direction.w>=0.)span*=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    #endif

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
     vec2 local=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*span*vec2(1.24,1.62));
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
    d/=max(.0001,length(modelMatrix[0].xyz));
    float a=shape.z+roll+(direction.w>.5?atan(d.y,d.x):0.);
    vec2 local=position.xy*span;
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
   #ifdef LEAF_CLUSTER
    ${dyeGLSL}
    varying vec2 slopeLight;
   #endif
   varying vec3 col;
   varying vec2 coord;
   varying vec3 world;varying float facingLight;
   void main(){
    vec4 mark=texture2D(brush,coord);
    float coverage=brushCoverage(mark.a,.42);
    vec3 c=col;
    #ifdef LEAF_CLUSTER
     mark.rgb/=max(.08,mark.a);
     float lightness=col.y+.31*(mark.r-.5)+(.07+.21*col.z)*dot(mark.gb-.5,slopeLight);
     float band=lightness*9.;
     c=dye(col.x,(floor(band)+smoothstep(.13,.87,fract(band)))*.11);
    #else
    ${layered?`
     float nearLeaf=air*(1.-smoothstep(2.5,11.,1./gl_FragCoord.w));
     #ifdef GRADED_SPRAYS
      nearLeaf=1.-.76*smoothstep(4.,40.,1./gl_FragCoord.w);
     #endif
     float value=clamp(mark.r/mark.a,.13,.91)-.53;
     c*=1.+value*(.25+.79*nearLeaf);
     c+=vec3(.031,.017,.006)*max(0.,value)*nearLeaf;
    `:''}
    #endif
    ${layered?'revealWolf();':''}
    gl_FragColor=vec4(illuminate(c,world,${foliage?'1.':'0.'},facingLight),coverage);
    #include <colorspace_fragment>
    gl_FragColor.rgb=aerial(gl_FragColor.rgb);
   }`
 })
 const mesh=new T.Mesh(g,mat)
 if(brush.userData.cluster)mat.defines.LEAF_CLUSTER=1
 if(foliage){mesh.userData.treePart='crown';mesh.userData.layered=layered}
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
