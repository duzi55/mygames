import * as T from 'three'
import {air,depthTint,texture} from './batches.js'
import {light} from '../lighting/light.js'
import {dabGLSL} from './grain.js'
import {brushEdges,coverageGLSL} from './coverage.js'
import {slopeWash} from './slope-wash.js'
import {reach} from '../environment/trail-field.js'

// Opaque gouache laid down in overlapping blocks. The road and the uncut
// surface use different palettes and bearings, with no directional lighting.
const earth=['#61442c','#825835','#98653c','#a77749','#654b37','#7e6436']
const moss=['#414328','#52502b','#63632d','#7e7639','#989040','#766a2e','#453e26','#535625']

function pigment(seed){
 const rand=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=colors=>colors[Math.floor(rand(0,colors.length))]
 const map=texture(896,(c,n)=>{
  c.fillStyle='#646731';c.fillRect(0,0,n,n)
  function stroke(x,y,w,h,angle,color,alpha){
   const path=new Path2D(),bristles=[]
   const bow=rand(-.38,.38)
   for(const side of [1,-1])for(let j=0;j<=10;j++){
    const u=(j/5-1)*side,arch=1-u*u
    path.lineTo((u*.5+rand(-.09,.09))*w,h*(bow*arch+side*(.21+.27*arch)+rand(-.14,.12)))
   }
   path.closePath()
   if(h>2)for(let j=0;j<5;j++)
    bristles.push([rand(-.74,-.19)*w,rand(-.58,.58)*h,rand(.38,1.14)*w,rand(.022,.084)*h,alpha*rand(.23,.78)])
   // Wrap whole stamps and loose bristles, including ones on tile corners.
   for(const X of [x,x<n/2?x+n:x-n])for(const Y of [y,y<n/2?y+n:y-n]){
    if(X< -w||Y< -w||X>n+w||Y>n+w)continue
    c.save();c.translate(X,Y);c.rotate(angle)
    c.fillStyle=color;c.globalAlpha=alpha;c.fill(path)
    for(const [l,t,u,v,a] of bristles){c.globalAlpha=a;c.fillRect(l,t,u,v)}
    c.restore()
   }
  }
  const circle=2*Math.PI/n
  // The first two passes carry the colour shapes. Broken tips touch only
  // part of the surface, so distant views keep the same blocks of paint.
  for(const [count,length,opacity] of [[1050,83,1],[2290,43,.98],[2790,16,.51],[2150,5,.41]]){
   for(let i=0;i<count;i++){
    const x=rand(0,n),y=rand(0,n),a=x*circle,b=y*circle
    const patch=.57*Math.sin(3*a+2*b+Math.sin(3*b))+.28*Math.cos(5*b-2*a)+.15*Math.sin(8*a+6*b)
    const mark=.61*Math.sin(a*7-b*11)+.39*Math.cos(a*19+b*5)
    const colors=rand()<.081?earth:moss
    const w=length*rand(.61,1.78),h=w*rand(.103,.34)
    let angle=.77*patch+.6*mark+rand(-.76,.72)
    if(rand()<.124)angle+=rand(-1.4,1.4)
    stroke(x,y,w,h,angle,pick(colors),opacity*rand(.8,1))
   }
  }
 },undefined,{willReadFrequently:true})
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=4
 return map
}

// Local metre coordinates survive camera motion, model transforms and tile
// boundaries. Existing height meshes can use the material directly.
export function terrainMaterial({seed=712,strokeScale=1,ochre=34,metresPerUnit=1,groundStyle=0,rimScale=1,bounds,floorY=()=>0}={}){
 const size=bounds?Math.max(bounds[2]-bounds[0],bounds[3]-bounds[1])*metresPerUnit:0
 const wash=bounds&&(size>12||groundStyle===1)?slopeWash({bounds,metresPerUnit,floorY,params:{seed,strokeScale,groundStyle,ochre}}):null
 return new T.ShaderMaterial({
  ...brushEdges,defines:wash?{SLOPE_WASH:1}:{},
  uniforms:{...light,air,brushSamples:{value:0},brush:{value:pigment(seed)},soilInk:{value:null},paintAtlas:{value:null},
   harvest:{value:groundStyle===1},rimScale:{value:rimScale},slopeInk:{value:wash},
   soilBounds:{value:bounds?new T.Vector4(bounds[0],bounds[1],1/(bounds[2]-bounds[0]),1/(bounds[3]-bounds[1])):new T.Vector4()},
   trailColor:{value:new T.Color()},drawing:{value:false},routeBounds:{value:new T.Vector4()},halfWidth:{value:0},verge:{value:new T.Vector2()},
   strokeScale:{value:strokeScale},ochre:{value:ochre/100},metresPerUnit:{value:metresPerUnit}},
  vertexShader:`
   #ifdef PAINTED_RIM
    attribute float margin;
   #endif
   varying vec3 world,axis;
   varying vec2 soil;
   #ifdef PAINTED_RIM
    varying float rim;
   #endif
   void main(){
    #ifdef PAINTED_RIM
     rim=margin;
    #endif
    world=(modelMatrix*vec4(position,1.)).xyz;
    axis=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
    soil=position.xz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${depthTint}
   ${dabGLSL}
   ${coverageGLSL}
   uniform sampler2D brush,soilInk,paintAtlas;
   uniform vec4 routeBounds,soilBounds;
   uniform sampler2D slopeInk;
   uniform vec2 verge;
   uniform vec3 trailColor;
   uniform bool drawing,harvest;
   uniform float halfWidth,strokeScale,ochre,metresPerUnit,rimScale;
   varying vec3 world,axis;
   varying vec2 soil;
   #ifdef PAINTED_RIM
    varying float rim;
   #endif
   void main(){
    vec2 p=soil*metresPerUnit/strokeScale;
    vec2 twist=mat2(.8,.6,-.6,.8)*p;
    vec3 turf=texture2D(brush,p*.12).rgb;
    float tone=texture2D(brush,twist*.054).g-.39;
    // A metre projects differently in a map and on a grazing hillside.
    // Only the weight of the coats changes. Their coordinates never move.
    vec2 dx=dFdx(p),dy=dFdy(p);
    float footprint=sqrt(abs(dx.x*dy.y-dx.y*dy.x));
    float distant=smoothstep(.017,.18,footprint);
    float bed=(dab(twist*.61+tone*.45)-.5)*(1.-smoothstep(.25,.98,footprint));
    float tooth=texture2D(brush,twist*vec2(.84,1.63)).g-.41;
    float coverage=1.;
    #ifdef PAINTED_RIM
     float tear=0.;
     #ifdef SLOPE_WASH
      float rimDry=texture2D(brush,p*vec2(.009,.244)).g-.4;
      float fringe=texture2D(brush,p*vec2(.027,.891)).g-.4;
      tear=(2.84*rimDry+1.3*fringe+.47*tone)*smoothstep(1.,3.,rimScale);
     #endif
     float mask=rim/rimScale-(.19+tear+.45*tooth+.57*(turf.r-.4));
     coverage=brushCoverage(mask*1.28,.0);
    #endif
    float dry=smoothstep(.16,.87,ochre+.59*bed+.53*tone+.25*(turf.r-.41));
    vec3 grass=turf*vec3(.94,1.11,1.08)+vec3(.072,.102,.05);
    vec3 earth=turf*vec3(1.28,.91,.77)+vec3(.254,.177,.12);
    vec3 base=mix(grass,earth,dry)+.097*tooth+.14*bed;
    #ifdef SLOPE_WASH
     vec3 slope=texture2D(slopeInk,(soil-soilBounds.xy)*soilBounds.zw).rgb;
     float flecks=texture2D(brush,p*vec2(.027,.135)).g-.39;
     float bristles=texture2D(brush,p*vec2(.114,.72)).g-.39;
     float grain=.276*flecks+.262*bristles+.14*(turf.r-.4)+.091*tooth;
     if(harvest)base=slope+vec3(1.,.94,.68)*(grain+.062*bed);
     else base=mix(base,slope+grain,.27+.63*distant);
    #endif
    // The trail is a second coat on this same surface. Stamps from both
    // palettes break through the margin, never a strip with a hard seam.
    if(halfWidth>0.){
     vec2 uv=(soil-routeBounds.xy)*routeBounds.zw;
     vec4 route=texture2D(paintAtlas,uv);
     float d=route.r*${reach}-halfWidth;
     float density=mix(verge.x,verge.y,route.g);
     float seam=.27*(turf.g-.4)+.14*tone+.17*tooth;
     if(drawing){
      vec3 guide=trailColor+.41*(turf-.42);
      base=mix(base,guide,1.-smoothstep(-.075,.075,d+seam));
     }else{
      vec3 paint=texture2D(soilInk,uv).rgb;
      // Reserve a continuous worn centre on very narrow paths. Overlap
      // between the coats, not a hard strip, determines the visible edge.
      float core=(1.-smoothstep(-.9,-.34,d/halfWidth))*(1.-smoothstep(.18,.51,halfWidth));
      paint=mix(paint,trailColor+.27*(turf-.42),.92*core);
      float tooth2=texture2D(brush,p*vec2(1.51,3.95)).g-.398;
      float amount=1.-smoothstep(.012+.34*density,.29+.73*density,d+seam);
      base=mix(base,paint+.134*tooth+.091*tooth2,amount*(1.-smoothstep(.94,1.,route.r)));
     }
    }
    vec3 n=normalize(axis);
    float face=dot(n,beam);
    vec3 pigment=max(vec3(.025),base*(.83+.2*max(0.,face)));
    // A small clump on a miniature can be shorter than the shared shadow
    // filter radius. Recover the core from that same moving depth map.
    #ifdef SLOPE_WASH
     if(shadowScale>0.&&enabledForest>.5&&face>.22){
      vec3 q=(sunView*vec4(world,1.)).xyz*.5+.5;
      float bias=max(.004,.00083/(shadowScale*face)-.015);
      float core=smoothstep(bias,bias+.056,lightDepth(q,vec2(0.)));
      pigment*=1.-vec3(.32,.24,.12)*core;
     }
    #endif
    vec3 linear=sRGBTransferEOTF(vec4(pigment,1.)).rgb;
    gl_FragColor=vec4(illuminate(linear,world,0.,face,n),coverage);
    #include <colorspace_fragment>
    gl_FragColor.rgb=aerial(gl_FragColor.rgb);
   }`
 })
}
