import * as T from 'three'
import {r,texture,palette,resetSeed} from './batches.js'
import {brushEdges,coverageGLSL} from './coverage.js'
import {wind} from '../environment/wind.js'
import {light,shadowGLSL,washGLSL,paletteRow,dyeGLSL} from '../lighting/light.js'

const cotton=palette('395b79 476983 57768d 6e899a 899aa3 9ba8ad b5b7b2 cfc9b8 e1d8c5 eee4cf f7efdc fff9ef')
const ivory=palette('355976 49718f 658ca7 87a4b5 a6bbc3 c0cbca d6d9cf e1e1d3 eee8d5 f6efd7 fff4d9 fff9df')
const mist=palette('365b77 416581 4e7290 557d98 66869c 738f9f 829bad 94a8b4 b0bbbd dcd5c4')

// Irregular flat brushes. The red channel only carries bristle variation.
function bristles(){
 resetSeed(4932)
 return texture(512,g=>{
  for(let i=0;i<16;i++){
   g.save()
   g.translate(64+128*(i%4),64+128*Math.floor(i/4))
   g.beginPath();g.rect(-60,-60,120,120);g.clip()
   const round=r(.12,.82),bend=r(-18,18),angle=r(-.33,.34)
   for(let j=0;j<109;j++){
    const y=r(-43,43),t=y/44,f=1-t*t*round
    const tip=r(28,57)*f+y*angle,heel=-r(27,50)*f-y*angle
    const v=Math.round(255*r(.19,.81))
    g.strokeStyle='rgb('+v+','+v+','+v+')'
    g.lineCap=j<58?'round':'butt'
    g.lineWidth=j<58?r(3,13):r(.6,2.8)
    g.beginPath();g.moveTo(heel,y)
    g.quadraticCurveTo(0,y+bend,tip,y+r(-8,8));g.stroke()
   }
   g.restore()
  }
 })
}

// Filled, gently uneven filbert impressions. A continuous perimeter keeps
// the tips clean. Only the interior carries faint streaks of pigment.
function filberts(){
 resetSeed(67184)
 return texture(512,g=>{
  for(let i=0;i<16;i++){
   g.save()
   g.translate(64+128*(i%4),64+128*Math.floor(i/4))
   g.beginPath();g.rect(-60,-60,120,120);g.clip()
   const roll=r(-.23,.23),bend=r(-.19,.19),radius=r(.39,.89)
   const phase=r(0,6.28),tip=r(-.13,.18),bump=r(.024,.086)
   g.beginPath()
   for(let j=0;j<=72;j++){
    const a=6.283185*j/72,x=Math.cos(a),y=Math.sin(a)
    const f=1+bump*Math.sin(5*a+phase)+.033*Math.sin(11*a+phase)+r(-.021,.021)
    const u=x*f*Math.abs(x)**(radius-1),v=Math.sign(y)*Math.abs(y)**.87*f*(1+x*tip)
    g.lineTo(50*(u+roll*v),45*(v+bend*(1-x*x)))
   }
   g.closePath()
   g.fillStyle='#808080'
   g.fill()
   g.clip()
   for(let j=0;j<29;j++){
    const y=r(-45,45),v=Math.floor(r(65,188))
    g.lineWidth=r(1,7)
    g.strokeStyle='rgba('+v+','+v+','+v+',.38)'
    g.beginPath();g.moveTo(r(-62,-9),y)
    g.quadraticCurveTo(4,y+bend*45,r(7,66),y+r(-7,7));g.stroke()
   }
   g.restore()
  }
 })
}

// One instance covers a row of quads, reducing the cost of tiny draws.
// Each mark occupies 13 floats. The first three texels hold the position,
// normal and shape plus the colour and moisture offsets. The row ends in
// one scalar per mark for its distance outside the surface.
const batch=128
function strokeRows({anchor,axes,shape,pigment}){
 const count=anchor.length/3,rows=Math.ceil(count/batch)
 const data=new Float32Array(rows*batch*13)
 for(let i=0;i<count;i++){
  const row=Math.floor(i/batch)*batch*13
  const col=i%batch,offset=row+col*12
  for(let j=0;j<3;j++){
   data[offset+j]=anchor[i*3+j]
   data[offset+4+j]=axes[i*3+j]
  }
  data[offset+3]=pigment[i*3]
  data[offset+7]=pigment[i*3+1]
  data[row+batch*12+col]=pigment[i*3+2]
  for(let j=0;j<4;j++)data[offset+8+j]=shape[i*4+j]
 }
 const marks=new T.DataTexture(data,batch*13/4,rows,T.RGBAFormat,T.FloatType)
 marks.needsUpdate=true
 // position.xy is the corner of a stamp, position.z its column in the row.
 const g=new T.InstancedBufferGeometry()
 const pos=[],indices=[]
 for(let i=0;i<batch;i++){
  for(const [u,v] of [[-.5,.5],[.5,.5],[-.5,-.5],[.5,-.5]])pos.push(u,v,i)
  for(const j of [0,2,1,2,3,1])indices.push(i*4+j)
 }
 g.setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.instanceCount=rows
 g.boundingBox=new T.Box3().setFromBufferAttribute(new T.Float32BufferAttribute(anchor,3)).expandByScalar(.056)
 g.boundingSphere=g.boundingBox.clone().expandByScalar(1.1).getBoundingSphere(new T.Sphere())
 return {geometry:g,marks}
}

export function cloudPaint(strokes,{density,invSize,lo,pitch},{opticalDepth,cloudShade},flat,broad){
 const {geometry,marks}=strokeRows(strokes)
 const material=new T.ShaderMaterial({
  ...brushEdges,
  defines:broad?{BROAD_STROKES:1}:{},
  uniforms:{...light,marks:{value:marks},brushSamples:{value:0},brush:{value:broad?filberts():bristles()},volume:{value:density},
   origin:{value:lo.clone().addScalar(-pitch*.5)},invSize:{value:invSize},
   windPower:wind,zones:{value:new Float32Array(7)},shear:{value:new T.Vector2()},cover:{value:1},
   thickness:{value:opticalDepth},shadeStrength:{value:cloudShade},size:{value:flat?.58:1},row:{value:paletteRow(flat?mist:broad?ivory:cotton)}},
  vertexShader:`
   precision highp sampler3D;
   #include <colorspace_pars_fragment>
   uniform vec3 beam,sky;
   ${shadowGLSL}
   ${washGLSL}
   ${dyeGLSL}
   uniform sampler3D volume;
   uniform vec3 origin,invSize;
   uniform float thickness,size,row,cover,zones[7],shadeStrength;
   uniform vec2 shear;

   uniform highp sampler2D marks;
   varying vec3 ink;
   varying float opacity;
   varying vec2 coord;
   // A differentiable height profile. Its slope transforms the normals
   // with the displaced surface, even under non-uniform parent scales.
   const vec2 zoneAxis=vec2(1.,.28);
   float updraft(vec2 xz,out float slope){
    float t=clamp(.5+invSize.x*dot(xz,zoneAxis),0.,.99999)*6.;
    int i=int(t);
    float u=fract(t),a=zones[i],b=zones[i+1];
    slope=(b-a)*36.*invSize.x*u*(1.-u);
    return mix(a,b,u*u*(3.-2.*u));
   }
   float growth(float event){
    return (.52+.48*cover)*(1.+.22*event);
   }
   float water(float dry,float event){
    return smoothstep(-.066,.096,cover-dry+.37*event*smoothstep(0.,.48,cover));
   }
   // Trace towards the shared sun in object space. Short steps keep the
   // small folds legible. Longer steps account for the other columns.
   float opticalDepth(vec3 p,vec3 ray){
    float fog=0.,span=.077,t=.036;
    for(int i=0;i<10;i++){
     vec3 samplePoint=p+ray*(size*t);
     samplePoint.xz-=shear*samplePoint.y;
     float slope;
     float event=updraft(samplePoint.xz,slope);
     samplePoint.y/=growth(event);
     vec2 mass=textureLod(volume,(samplePoint-origin)*invSize,0.).rg;
     fog+=span*mass.r*water(mass.g,event);
     t+=span*1.16;
     span*=1.32;
    }
    return fog*thickness*(.37+.63*cover);
   }
   void main(){
    int col=int(position.z);
    ivec2 at=ivec2(3*col,gl_InstanceID);
    vec4 shape=texelFetch(marks,at+ivec2(2,0),0);
    // Unused columns in the final row have zero length.
    if(shape.x==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec4 base=texelFetch(marks,at,0);
    vec4 axes=texelFetch(marks,at+ivec2(1,0),0);
    vec3 anchor=base.xyz, brushNormal=axes.xyz;
    float scatterAt=texelFetch(marks,ivec2(${batch*3}+col/4,gl_InstanceID),0)[col%4];
    vec3 pigment=vec3(base.w,axes.w,scatterAt);
    vec2 corner=position.xy+.5;
    float slope;
    float event=updraft(anchor.xz,slope);
    float wet=water(pigment.y,event);
    if(wet<.003){gl_Position=vec4(2.,2.,2.,1.);return;}
    // Shrink loose tips as water evaporates. Avoid a large translucent
    // quad that resolves into a visible sample grid on a distant skyline.
    float fringe=smoothstep(0.,.14,pigment.z);
    #ifdef BROAD_STROKES
     // Keep neighbouring dabs overlapped until a patch evaporates.
     opacity=smoothstep(.0,.095,wet)*smoothstep(.02,.15,cover);
     float contraction=smoothstep(.0,.105,wet)*(.87+.13*wet);
    #else
     opacity=smoothstep(.0,.45,wet)*smoothstep(.02,.15,cover);
     float contraction=pow(wet,.76);
    #endif
    vec3 place=anchor+brushNormal*(pigment.z*.55*event);
    place.y*=growth(event);
    place.xz+=shear*place.y;
    coord=(vec2(mod(shape.w,4.),floor(shape.w*.25))+corner)*.25;
    // Uniform in each brush mark. No per-fragment lighting work.
    vec3 white=wash(vec3(.996,.985,.951),.94,0.);
    ink=white;
    vec4 p=modelViewMatrix*vec4(place,1.);
    if(shadeStrength>0.){
     vec3 warped=brushNormal;
     warped.y/=growth(event);
     warped.xz-=warped.y*anchor.y*.22*(.52+.48*cover)*slope*zoneAxis;
     warped.y-=dot(shear,warped.xz);
     vec3 n=normalize((vec4(normalMatrix*warped,0.)*viewMatrix).xyz);
     vec3 ray=normalize(inverse(mat3(modelMatrix))*beam);
     vec3 world=(modelMatrix*vec4(place,1.)).xyz;
     float blocked=shadowAt(world);
     float fog=opticalDepth(place,ray);
     float facing=dot(n,beam);
     float direct=smoothstep(-.56,.90,facing)*exp(-1.43*fog);
     float scatter=exp(-.88*fog);
     float exposure=.097+.195*scatter+.557*direct+.082*facing;
     exposure*=1.-.65*blocked;
     float band=clamp(exposure+pigment.x,.015,1.)*9.;
     float lightness=(floor(band)+smoothstep(.14,.86,fract(band)))/9.;
     #ifdef BROAD_STROKES
      // Broad strokes respond to both the local curl and the whole
      // bank's curvature. Both lobes receive the same scene light.
      vec3 bank=((anchor-origin)*invSize-.5)*invSize;
      vec3 ridge=normalize((vec4(normalMatrix*bank,0.)*viewMatrix).xyz);
      float rounded=.46+.59*dot(ridge,beam);
      lightness=clamp(mix(.964*exposure+.52*pigment.x,rounded,.418)+.022,.056,.992);
     #endif
     ink=sRGBTransferOETF(vec4(dye(row,lightness),1.)).rgb;
     if(!isOrthographic){
      float range=length(world-cameraPosition);
      float depth=smoothstep(3100.,17100.,range);
      float elevation=normalize(world-cameraPosition).y;
      vec3 ambient=mix(vec3(.34,.51,.63),vec3(.19,.39,.54),smoothstep(.03,.26,elevation));
      // At low elevations the long path through haze reduces contrast.
      float haze=.48*smoothstep(11600.,23000.,range)*(1.-smoothstep(.035,.16,elevation));
      ink=mix(ink,ambient,min(.88,depth*(.53-.33*lightness)+haze));
     }
     ink=mix(white,wash(ink,lightness,0.),shadeStrength);
    }
    float a=shape.z;
    vec2 scale=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    vec2 span=shape.xy;
    #ifdef BROAD_STROKES
     // Let the surface turn the brush, and shorten it continuously where
     // the cloud turns away. Never switch stamp identity during an orbit.
     vec3 plane=normalize(normalMatrix*brushNormal);
     float inner=smoothstep(.086,.64,abs(plane.z));
     a=a*(.21+.79*inner)-.43*plane.x*plane.y-.17*plane.x;
     // Test both ends against the volume just behind the painted surface.
     // A normal alone misses head-on dabs projecting past a narrow tip.
     mat3 back=transpose(normalMatrix);
     vec3 eye=normalize(back[2]);
     vec3 stroke=back*vec3(vec2(cos(a),sin(a))*scale,0.);
     vec3 center=(anchor-origin-.31*plane.z*eye)*invSize;
     vec3 extent=stroke*(.49*span.x)*invSize;
     // A drying pocket can become the new silhouette inside the bank.
     // Test each end against the local water content as well as density.
     vec3 tip=center+extent*(2.*corner.x-1.);
     vec2 mass=textureLod(volume,tip,0.).rg;
     float gradient;
     float lift=updraft((tip/invSize+origin).xz,gradient);
     float support=smoothstep(.025,.58,mass.r)*smoothstep(.23,.97,water(mass.g,lift));
     float full=inner*smoothstep(.22,.89,wet);
     // Finish each pocket with short, rounded dabs.
     float tipRoll=1.-smoothstep(.18,.9,wet);
     span.x=mix(.198+.084*tipRoll,span.x,full*support);
     span.y=mix(.163+.048*tipRoll,span.y,full);
    #endif
    vec2 daub=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*span);
    #ifdef BROAD_STROKES
     daub-=.32*plane.xy*dot(plane.xy,daub);
    #endif
    p.xy+=daub*scale*mix(1.,.62,fringe)*contraction;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   ${coverageGLSL}
   uniform sampler2D brush;
   uniform float shadeStrength;
   varying vec3 ink;
   varying float opacity;
   varying vec2 coord;
   void main(){
    vec4 mark=texture2D(brush,coord);
    // As strokes get narrower than two pixels the coarsest mip averages
    // the bristles with their padding. Conserve coverage for those strokes.
    float small=smoothstep(.049,.16,max(length(dFdx(coord)),length(dFdy(coord))));
    float area=brushCoverage(min(1.,mark.a*(1.+.92*small))*opacity,.38);
    float relief=(mark.r-.5)*.132;
    #ifdef BROAD_STROKES
     relief*=.62;
    #endif
    vec3 color=ink+relief*shadeStrength;
    gl_FragColor=vec4(sRGBTransferEOTF(vec4(color,1.)).rgb,area);
    #include <colorspace_fragment>
   }`
 })
 material.addEventListener('dispose',()=>{density.dispose();marks.dispose()})
 return new T.Mesh(geometry,material)
}
