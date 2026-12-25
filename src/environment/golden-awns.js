import * as T from 'three'
import {scumble} from './grassland.js'
import {coverageGLSL,brushEdges} from '../materials/coverage.js'
import {scene,texture,air,r,TAU,V,resetSeed} from '../materials/batches.js'
import {light,lightGLSL} from '../lighting/light.js'
import {breeze,gust,wind,clock} from './wind.js'

const grainGLSL=`
float fleck(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);return fract((v.x+v.y)*v.z);
}
float dab(vec2 p){
 vec2 b=floor(p),t=smoothstep(vec2(0.),vec2(1.),fract(p));
 return mix(mix(fleck(b),fleck(b+vec2(1,0)),t.x),mix(fleck(b+vec2(0,1)),fleck(b+1.),t.x),t.y);
}
float brush(vec2 p){
 p+=dab(p*.54)*.7;
 return .52*dab(p)+.31*dab(p*2.7)+.17*dab(p*7.);
}
`
// Alpha and pigment variation for the smaller stems in a sheaf. These marks
// wrap over swept surfaces between the separate three-dimensional seed heads.
// No direction of illumination is stored in this atlas.
function sheafInk(){
 return texture(1024,(ctx,n)=>{
  const cell=n/4
  for(let tile=0;tile<16;tile++){
   ctx.save()
   ctx.translate((tile%4)*cell,Math.floor(tile/4)*cell)
   ctx.beginPath();ctx.rect(3,3,250,250);ctx.clip()
   ctx.lineCap='round'
   const pigment=t=>{
    const k=Math.floor(t*255)
    ctx.fillStyle=ctx.strokeStyle='rgb('+k+','+k+','+k+')'
   }
   for(let j=0;j<23;j++){
    const u=(j+.5)/23,x=128+(u-.5)*167+r(-8,8)
    const tip=128+(u-.5)*212+r(-12,12)
    const end=r(25,88)+32*Math.abs(u-.5),bend=r(-14,19)
    const value=r(.18,.84)
    const at=t=>[x+(tip-x)*t+bend*t*(1-t)*4,254+(end-254)*t]
    pigment(value)
    ctx.lineWidth=r(1.5,4.6)
    ctx.beginPath();ctx.moveTo(x,254)
    for(let k=1;k<=9;k++)ctx.lineTo(...at(k/9))
    ctx.stroke()
    for(const dir of [-1,1]){
     const [a,b]=at(r(.14,.54)),w=r(1,8),dx=dir*r(8,48)
     ctx.beginPath();ctx.moveTo(a,b)
     ctx.quadraticCurveTo(a+dx*.37-w,b-51,a+dx,b-78)
     ctx.quadraticCurveTo(a+dx*.35+w,b-55,a,b);ctx.fill()
    }
    if(j%3===1)continue
    pigment(Math.min(.98,value+.16))
    for(let k=0;k<7;k++){
     const [a,b]=at(1+k*.017)
     ctx.beginPath()
     ctx.ellipse(a,b,1.7,4.7,(k%2?.35:-.35)+(tip-x)*.004,0,TAU)
     ctx.fill()
    }
   }
   ctx.restore()
  }
 })
}

// Crossed tapered culms, three swept flag leaves and alternating grainlets.
// The local height coordinate controls both the bend and the pigment wash.
function specimen(){
 const pos=[],index=[],part=[]
 function strip(points,angle,type){
  let i=pos.length/3
  for(const [h,w,offset=0] of points){
   for(const s of [-1,1]){
    pos.push((offset+s*w)*Math.cos(angle),h,(offset+s*w)*Math.sin(angle))
    part.push(type)
   }
   if(h!==points[0][0])index.push(i-2,i-1,i,i,i-1,i+1)
   i+=2
  }
 }
 for(const a of [0,1.57]){
  strip([[0,.004],[.42,.003],[.82,.002]],a,0)
  strip([[.79,.003],[.89,.009],[1.048,0]],a,1)
 }
 for(let i=0;i<5;i++){
  const h=.765+.042*i
  strip([[h,.005],[h+.094,0,.022]],i*2.42,1.3)
 }
 for(let j=0;j<3;j++){
  const h=.055+.115*j
  strip([[h,.004],[h+.21,.007,.035],[h+.41,0,.19]],j*2.39,2)
 }
 // Low, interleaved fans share each crest. Only their serrated tips
 // project above the painted volume, independent of view direction.
 for(const a of [0,1.57])strip([[0,.236],[.44,.26],[.79,.28],[1.09,.301]],a,3)
 return {pos:new T.Float32BufferAttribute(pos,3),part:new T.Float32BufferAttribute(part,1),index:new T.Uint16BufferAttribute(index,1)}
}
// Connected meadow skin. A broad crest is a single painted mass seen
// from any direction. It also gives the solar pass its stable silhouette.
function sward(floor,height,mask){
 const pos=[],fill=[],idx=[]
 const nx=54,nz=54
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const u=i*2/nx-1,v=j*2/nz-1
  const x=u*.69,z=v*.69
  const f=mask(x,z),h=height(x,z)*.29
  pos.push(x,floor(x,z)+h,z)
  fill.push(f,h)
  const k=j*(nx+1)+i
  if(i&&j){
   const a=k-nx-1
   if(fill[k*2]+fill[a*2]+fill[(a-1)*2]+fill[(k-1)*2]>.002)idx.push(a-1,k-1,a,a,k-1,k)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('extent',new T.Float32BufferAttribute(fill,2))
 g.setIndex(idx);g.computeVertexNormals()
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,
  uniforms:{...light,air,windPower:wind,seconds:clock,gustPoint:gust,paintAtlas:{value:scumble(true,false)}},
  vertexShader:`
   ${breeze}
   attribute vec2 extent;
   varying vec3 world,n,local;
   varying float wave,cover;
   void main(){
    local=position;
    vec3 root=(modelMatrix*vec4(position-vec3(0.,extent.y,0.),1.)).xyz;
    wave=windPower*currentAt(root);
    cover=extent.x;
    vec3 p=position+extent.y*vec3(.17*wave,-.065*wave*wave,.072*wave);
    world=(modelMatrix*vec4(p,1.)).xyz;
    n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${grainGLSL}
   uniform sampler2D paintAtlas;
   varying vec3 world,n,local;
   varying float wave,cover;
   void main(){
    vec3 axis=normalize(n);
    vec2 p=local.xz+vec2(.24,.85)*local.y;
    vec2 uv=mat2(.48,.86,-.86,.48)*p;
    float wide=texture2D(paintAtlas,uv*.38).r-.5;
    float dry=texture2D(paintAtlas,uv*1.59+.016*vec2(wave,wide)).r-.5;
    float grain=texture2D(paintAtlas,uv*3.7).r-.5;
    float band=brush(p*vec2(.23,.86));
    float tufts=texture2D(paintAtlas,vec2(.18,.54)*uv+vec2(.6,.1)).r;
    float swale=brush(p*vec2(.17,.72)+vec2(.43,.13)*sin(p.x*.71+p.y*.31));
    float hedge=smoothstep(.59,.78,swale+.21*wide+.14*dry+.097*tufts);
    float crest=smoothstep(.07,.94,band+.5*wide+.33*dry+.14*grain+.13*wave);
    float tone=smoothstep(.21,1.04,cover);
    vec3 base=mix(vec3(.37,.226,.095),vec3(.626,.437,.175),tone);
    vec3 col=mix(base,vec3(.976,.744,.331),crest*(.32+.68*tone));
    col*=1.+.28*wide+.28*dry+.13*grain;
    float facing=dot(axis,beam);
    float sun=smoothstep(-.56,.85,facing)*(1.-shadowAt(world+.039*axis));
    float dist=length(world-cameraPosition);
    vec3 hay=mix(vec3(.59,.393,.136),vec3(.997,.754,.357),crest);
    hay=mix(hay,vec3(.267,.309,.144),hedge*.76);
    hay*=1.+.43*wide+.31*dry+.29*(tufts-.5)+.13*wave;
    col=mix(col,hay,.9*smoothstep(3.1,9.,dist));
    col=wash(col,sun,1.)*mix(vec3(.44,.425,.5),vec3(1.1,1.08,1.),sun);
    col=mix(col,mix(vec3(.08,.14,.23),vec3(.35,.51,.63),sky.x),air*.28*smoothstep(8.,32.,dist));
    gl_FragColor=vec4(col,1.);
   }`
 })
 const mesh=new T.Mesh(g,mat)
 mesh.userData.solidOccluder=true
 scene.add(mesh)
}

// Cover is sampled in patch space and ranges from bare earth (0) to full growth (1).
function patchCover(x,z){
 const margin=Math.hypot(x,z)+.027*Math.sin(21*x+9*z)+.018*Math.cos(27*z-7*x)
 return 1-T.MathUtils.smoothstep(margin,.43,.624)
}

export function wildAwnPatch({grassHeight,sowing,seed},floor=()=>0,cover=patchCover){
 resetSeed(seed)
 const blade=specimen(),atlas=sheafInk()
 const crest=(x,z)=>.5+.26*Math.sin(4.3*z-2.2*x+Math.sin(3*x))+.19*Math.sin(7.6*x+2.1*z)+.05*Math.cos(13*x+11*z)
 const rise=(x,z)=>grassHeight*cover(x,z)*(.725+.155*crest(x,z))
 sward(floor,rise,cover)
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,...brushEdges,uniforms:{...light,air,windPower:wind,gustPoint:gust,seconds:clock,paintAtlas:{value:atlas},brushSamples:{value:0}},
  vertexShader:`
   ${breeze}
   varying vec3 foot;
   attribute vec3 anchor;
   attribute vec4 habit;
   attribute float part;
   varying vec3 col,world;
   varying float direct;varying vec3 tuft;varying float fan;
   uniform vec3 beam;
   void main(){
    vec3 root=(modelMatrix*vec4(anchor,1.)).xyz;
    float d=projectionMatrix[2].w==0.?0.:length(root-cameraPosition);
    float fade=1.-smoothstep(2.13+habit.w*2.65,3.35+habit.w*3.9,d);
    float h=position.y;
    float phase=fract(17.*habit.y);
    float crest=part>2.5?.92+.13*phase:(phase<.59?.66:1.08);
     foot=anchor;
     if(part>.5&&part<1.5&&phase<.78){crest=0.;h=0.;}
     else if(part<1.5&&phase>=.78)crest=1.08+.13*phase;
    float tile=floor(phase*16.);
    vec2 uv=vec2((position.x+position.z)/(.472+.12*h)+.5,h/1.09);
    tuft=vec3((vec2(mod(tile,4.),floor(tile*.25))+uv)*.25,h);
    fan=step(2.5,part);
    vec2 axis=habit.xy;
    vec2 turn=mat2(axis.x,axis.y,-axis.y,axis.x)*position.xz;
     turn*=mix(.76,.70,fan);
     vec2 lean=axis*.182+vec2(-.156+.093*sin(anchor.z*8.+anchor.x*3.),.035);
     lean.x+=.105*sin(12.*anchor.x+8.*anchor.z)+.09*sin(31.*anchor.z-7.*anchor.x);
     lean+=vec2(.24,.14)*windPower*currentAt(root*5.);
    vec2 ofs=turn+lean*h*(.32+.68*h);
    ofs+=fan*vec2(-axis.y,axis.x)*.054*sin(h*3.14+uv.x*3.14);
    vec3 p=anchor+habit.z*vec3(ofs.x,crest*h*(1.-.27*dot(lean,lean)),ofs.y)*fade;
    world=(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    direct=clamp(.52+.32*dot(beam,normalize(mat3(modelMatrix)*vec3((axis-lean).x,0.,(axis-lean).y)))+.38*beam.y,0.,1.);
    vec3 straw=mix(vec3(.115,.063,.052),vec3(.96,.67,.28),smoothstep(.03,.73,h));
    col=part>1.5?straw*vec3(.99,1.,.91):part>.5?mix(vec3(.88,.51,.17),vec3(1.,.912,.575),clamp((h-.77)*3.+part-.96,0.,1.)):straw;
    if(part>2.5){
     col=mix(vec3(.294,.18,.117),vec3(.904,.633,.255),smoothstep(.18,.82,h));
     direct=mix(beam.y,direct,.48);
    }else col*=.83+.28*phase;
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${grainGLSL}
   ${coverageGLSL}
   uniform sampler2D paintAtlas;
   varying vec3 foot;
   varying vec3 world,col;
   varying float direct;varying vec3 tuft;varying float fan;
   void main(){
    vec3 tone=col;
    float alpha=1.;
    if(fan>.5){
     vec4 mark=texture2D(paintAtlas,tuft.xy);
     alpha=brushCoverage(mark.a,.35);
     float value=mark.r/max(.002,mark.a)-.5;
     tone*=1.+.36*value;
     tone+=vec3(.052,.055,.023)*smoothstep(.74,.86,tuft.z);
    }
    float visibility=(1.-shadowAt(world));
    float sun=direct*visibility;
    // The lower internodes sit inside the stand, under the moving canopy.
    sun*=.35+.65*smoothstep(.25,.77,tuft.z);
    tone*=.926+.146*dab(world.xz*6.);
    vec3 pigment=wash(tone,sun,1.)*mix(vec3(.53,.5,.56),vec3(1.147,1.1,1.04),sun);
     // Group neighbouring stems into broad washes. Keep pigment variation
     // in planting space, with directional light and shadows in world space.
     vec2 p=foot.xz+vec2(.063,.098)*tuft.z;
     float tuftColor=dab(foot.xz*vec2(8.,7.)+.2);
     float stroke=dab(p*vec2(61.,28.));
     float eddy=dab(p*vec2(21.,16.));
     float flecks=dab((p+vec2(-.013,.02)*tuft.z)*vec2(181.,77.));
     float value=.214*tuft.z+.046*(tuftColor-.5)+.038*(eddy-.5)+.029*(stroke-.5);
     float edge=smoothstep(.014,.232,value);
     vec3 base=mix(vec3(.131,.078,.066),vec3(.54,.311,.105),smoothstep(-.012,.144,value));
     vec3 gold=mix(vec3(.689,.419,.139),vec3(1.,.775,.381),tuftColor*.48+eddy*.32+stroke*.2);
     vec3 mass=mix(base,gold,smoothstep(.048,.202,value));
     mass*=.852+.17*stroke+.12*flecks+.046*eddy;
     float exposed=visibility*direct;
     mass+=vec3(.12,.094,.043)*smoothstep(.60,.98,stroke)*exposed;
     mass+=vec3(.128,.132,.124)*smoothstep(.66,.87,flecks)*edge*exposed;
     mass=wash(mass,exposed*(.33+.61*edge),1.)*mix(.62,1.12,exposed);
     float accent=(1.-fan)*smoothstep(.45,.94,tuft.z);
     pigment=mix(pigment,mass,.82+.081*edge-.43*accent);
     pigment+=vec3(.164,.125,.078)*accent*exposed;
    gl_FragColor=vec4(pigment,alpha);
   }`
 })
 const plot=1.36
 const anchor=[],habit=[],box=new T.Box3()
 for(let k=0;k<plot*plot*154*(4.45*sowing);k++){
  const x=r(-.5,.5)*plot,z=r(-.5,.5)*plot
  const f=cover(x,z)
  // Retain individual ears at bank edges and broken crests only.
  const edge=1-T.MathUtils.smoothstep(f,.59,.91)
  const peak=T.MathUtils.smoothstep(crest(x,z),.57,.91)
  if(f<.19||r()>.79+.21*edge+.21*peak)continue
  const a=r(0,TAU),y=floor(x,z),h=rise(x,z)*r(.97,1.186)+edge*.047
  anchor.push(x,y,z);habit.push(Math.cos(a),Math.sin(a),h,0)
  box.expandByPoint(V(x,y,z));box.expandByPoint(V(x,y+h,z))
 }
 if(!anchor.length){
  atlas.dispose()
  mat.dispose()
  return
 }
 // Ordered fade thresholds allow a conservative per-plot draw range.
 for(let k=3;k<habit.length;k+=4)habit[k]=1-(k-3)/habit.length
 const g=new T.InstancedBufferGeometry()
 g.setIndex(blade.index)
 g.setAttribute('position',blade.pos)
 g.setAttribute('part',blade.part)
 g.setAttribute('anchor',new T.InstancedBufferAttribute(new Float32Array(anchor),3))
 g.setAttribute('habit',new T.InstancedBufferAttribute(new Float32Array(habit),4))
 g.instanceCount=anchor.length/3
 g.boundingBox=box.expandByScalar(.19)
 g.boundingSphere=box.getBoundingSphere(new T.Sphere())
 scene.add(new T.Mesh(g,mat))
}
