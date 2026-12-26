import * as T from 'three'
import {light,lightGLSL} from '../lighting/light.js'

// x follows the shore. s measures the distance out to sea, in local units.
// The swell refracts as it approaches the sand. A second, slower wave
// train modulates the breaks, so adjacent crests don't all turn white.
const shoreline=`
 uniform float tideTime,swell;
 uniform vec3 eyeLocal;
 varying vec3 world,local;
 varying float coastDistance;
 float phaseAt(vec2 p,float s){
  float along=.69*(-p.y-.33*p.x)+.31*s;
  return 1.66*along+1.74*min(s,2.4)+1.43*tideTime
    +.41*sin(.98*p.x+.57*s-.46*tideTime)+.19*cos(2.61*p.x+.61*s+.53*tideTime)
    +.397*sin(1.27*p.x+1.13*p.y-.67*tideTime);
 }
 float setPower(vec2 p){
  return .65+.216*sin(1.27*p.y+.57*p.x-.84*tideTime)+.134*cos(1.76*p.x-.33*p.y+.53*tideTime);
 }
 float runUp(vec2 beach,float lag){
  float a=phaseAt(beach,0.)-.79-1.43*lag;
  return .009+swell*(.024*(.59+.55*setPower(beach))*(cos(a)+.22*sin(2.*a))
    +.0067*sin(.74*tideTime+.43*beach.x)+.0037*sin(4.3*beach.x+.98*tideTime));
 }
`

const coastalLight=`
 ${lightGLSL}
 uniform sampler2D brush,paintAtlas;
 // Leave the centre of each painted mass quiet. Soften sub-pixel cuts
 // only as they approach the horizon.
 float stroke(float edge,float value,float bleed){
  float w=clamp(.48*fwidth(value),bleed,2.6*bleed);
  return smoothstep(edge-w,edge+w,value);
 }
 float border(vec2 p,float d){
  #ifdef SPECIMEN
   vec2 site=vec2(p.x,d+.68)/vec2(2.97,3.04);
   float fringe=texture2D(brush,p*.179).a-.5;
   float wisps=texture2D(brush,p*.44).a-.5;
   float pigment=length(site)+.19*fringe+.092*wisps;
   if(pigment>1.)discard;
   return 1.-smoothstep(.69,1.,pigment);
  #else
   return 1.;
  #endif
 }
 // Colour choices are in display space, like the shared wash palette.
 vec3 pigment(vec3 ink,vec3 p,vec3 n){
  float face=dot(n,beam);
  float shade=shadowAt(p+.028*n);
  float sun=smoothstep(-.54,.85,face)*(1.-shade);
  vec3 tone=mix(vec3(.55,.62,.74),vec3(1.074,1.054,1.015),sun);
  return wash(ink,sun,0.)*mix(vec3(1.),tone,.93);
 }
 vec3 mist(vec3 c,float distanceToEye){
  vec3 haze=mix(vec3(.09,.156,.238),mix(vec3(.414,.583,.67),vec3(.91,.612,.42),sky.y),sky.x);
  return mix(c,haze,.18*smoothstep(4.,30.,distanceToEye)+.55*smoothstep(20.,103.,distanceToEye)+.27*smoothstep(90.,320.,distanceToEye));
 }
`

const waveVertex=`
 ${shoreline}
 attribute float inland,bed;
 varying float column;
 varying vec3 axis;
 float lift(vec2 p,float s){
  float a=phaseAt(p,s);
  // A narrow, forward-leaning crest and a long back. The two open
  // water trains cross the breakers at different angles.
  float breaking=cos(a)+.31*cos(2.*a-.65)+.116*cos(3.*a-.86);
  float offshore=.041*sin(1.66*p.y+.58*p.x-tideTime*1.38)+.019*cos(2.23*p.y-.55*p.x-1.82*tideTime);
  float wave=mix((.016+.032*setPower(p))*breaking,offshore,smoothstep(1.7,5.1,s));
  return mix(runUp(p+vec2(0.,s),0.),swell*wave,smoothstep(.02,1.03,s));
 }
 void main(){
  local=position;
  float s=-inland;
  coastDistance=inland;
  float d=distance(local,eyeLocal);
  #ifdef SPECIMEN
   d=0.;
  #endif
  float detail=1.-smoothstep(3.,7.,d);
  float relief=(1.-smoothstep(9.,15.,d))*(1.-smoothstep(14.,18.,s))
   *(1.-smoothstep(24.,30.,abs(local.x)));
  float h=0.;
  vec3 normalWave=vec3(0.,1.,0.);
  if(relief>0.){
   vec2 p=local.xz;
   h=lift(p,s);
   #ifndef SPECIMEN
    // Extra rows lie on the coarser wave until both sides of the
    // boundary are inside the detailed region.
    if(s<6.&&detail<1.){
     float scale=s>2.?4./24.:3.2/24.;
     float base=2.+floor((s-2.)/scale+.0001)*scale;
     float a=lift(p+vec2(0.,s-base),base);
     float b=lift(p+vec2(0.,s-base-scale),base+scale);
     h=mix(mix(a,b,clamp((s-base)/scale,0.,1.)),h,detail);
    }
   #endif
   h*=relief;
   float a=phaseAt(p,s);
   float lean=(.016+.032*setPower(p))*(sin(a)+.62*sin(2.*a-.65)+.348*sin(3.*a-.86));
   vec2 slope=vec2(.55+.39*cos(.98*p.x+.57*s-.46*tideTime),3.4)*lean;
   float b=1.66*p.y+.58*p.x-1.38*tideTime;
   float c=2.23*p.y-.55*p.x-1.82*tideTime;
   slope=mix(slope,vec2(.024,.068)*cos(b)+vec2(.01,-.042)*sin(c),smoothstep(1.7,5.1,s));
   slope*=swell*relief*smoothstep(-.34,.86,s);
   normalWave=vec3(-slope.x,.64,-slope.y);
  }
  axis=normalize((vec4(normalMatrix*normalWave,0.)*viewMatrix).xyz);
  // Drape the film over the upper beach so depth testing doesn't
  // cut a straight polygon across frayed paint at the waterline.
  column=h-bed;
  local.y=max(h,bed+.004);
  world=(modelMatrix*vec4(local,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }
`

const waveFragment=`
 ${shoreline}
 ${coastalLight}
 varying float column;
 varying vec3 axis;

 // Horizontal colour masses break into shorter marks towards the bay.
 // Pigments start in the blue-green shadow family of the giant pines.
 vec3 seaBands(vec2 p,float s,float dist,float sun){
  float tide=tideTime;
  float air=smoothstep(9.,28.,dist);
  float openSea=smoothstep(2.,14.,s);
  vec2 place=vec2((.013+.003*openSea)*p.x/(1.+.013*abs(p.y)),.309*asinh(.115*p.y));
  vec4 base=texture2D(brush,p*vec2(.0072,.014));
  place.y+=openSea*.019*(base.a-.5);
  vec4 lay=texture2D(brush,place+.012*base.gg+vec2(.0004,-.0011)*tide);
  vec4 edge=texture2D(brush,place*vec2(2.81,2.84)+.021*lay.gg+vec2(.0006,-.0036)*tide);
  float broad=base.g*.52+lay.g*.248+lay.r*.232;
  float drag=.154*(lay.r-.5)+.122*(edge.r-.5)+.068*(edge.a-.5);
  float value=broad+.86*drag+.147*(sun-.81);
  float depth=s+5.9*(broad-.5)+4.5*drag;
  vec3 blue=mix(vec3(.087,.205,.298),vec3(.112,.256,.357),stroke(.417,value,.032));
  blue=mix(blue,vec3(.143,.309,.406),stroke(.608,value,.028));
  vec3 green=mix(vec3(.128,.269,.331),vec3(.176,.363,.403),stroke(.444,value,.032));
  green=mix(green,vec3(.251,.443,.457),stroke(.612,value,.024));
  vec3 sea=mix(green,blue,smoothstep(3.2,17.,depth));
  sea=mix(vec3(.388,.536,.49),sea,smoothstep(.1,4.1,depth));
  sea+=drag*.59;
  // Let the sky colour reach the shadowed strokes beyond the shallows.
  // Shorter runs of pigment keep the distant water from reading as a bar.
  float scumble=.57*(base.a-.5)+.43*(lay.g-.5);
  float veilAmount=air*smoothstep(.65,5.6,s)*(.228+.12*scumble);
  sea=mix(sea,vec3(.426,.623,.716),veilAmount);
  float washMark=stroke(.609,.57*edge.g+.28*base.g+.15*lay.r,.058);
  float gap=stroke(.605,edge.a+.35*(lay.g-.5),.061);
  sea=mix(sea,vec3(.31,.535,.573),air*washMark*(.18+.29*gap));
  // A few broken horizontal marks, grouped and separated by still water.
  float tick=stroke(.74,edge.b+.34*(lay.g-.53),.072)*stroke(.576,value,.04);
  sea=mix(sea,vec3(.548,.672,.658),tick*(.36+.14*air));
  if(s<5.){
   float lip=cos(phaseAt(p,s))+.38*(setPower(p)-.655)+.731*drag;
   float line=stroke(.956,lip,.073)*smoothstep(.16,.72,s);
   float foam=max(line,1.-stroke(.138,s+.81*drag,.089))*(1.-smoothstep(1.22,4.6,s));
   float bristles=.27*(edge.a-.5)+.22*(lay.r-.5);
   sea=mix(sea,vec3(.677,.743,.694),foam*(.512+.47*drag+air*bristles));
  }
  vec3 haze=mix(vec3(.208,.362,.464),vec3(.352,.5,.583),smoothstep(77.,442.,dist));
  float veil=.41*(lay.r-.5)+.34*(lay.g-.5)+.25*(edge.r-.5);
  haze+=.074*veil+.042*(stroke(.068,veil,.059)-.38);
  haze-=.027*smoothstep(520.,1280.,dist);
  return mix(sea,haze,.29*smoothstep(27.,83.,dist)+.71*smoothstep(72.,396.,dist));
 }

 // Paint whole shapes in distinct values. The position of the sun can
 // move a shape to its neighbour in the palette without a specular lobe.
 vec3 pool(float v){
  vec3 col=mix(vec3(.096,.174,.242),vec3(.122,.235,.303),stroke(.165,v,.024));
  col=mix(col,vec3(.151,.287,.361),stroke(.298,v,.021));
  col=mix(col,vec3(.188,.348,.401),stroke(.404,v,.019));
  col=mix(col,vec3(.236,.409,.446),stroke(.522,v,.019));
  col=mix(col,vec3(.293,.475,.497),stroke(.63,v,.021));
  col=mix(col,vec3(.372,.548,.539),stroke(.737,v,.021));
  return mix(col,vec3(.509,.639,.569),stroke(.853,v,.023));
 }

 void main(){
  vec2 p=local.xz;
  float s=-coastDistance;
  float t=tideTime;
  float dist=distance(local,eyeLocal);
  #ifdef SPECIMEN
   dist=0.;
  #endif
  vec3 n=normalize(axis);
  float lit=clamp(.55+.42*dot(n,beam),.0,1.);
  float near=(1.-smoothstep(10.,28.,dist))*(1.-smoothstep(4.2,11.,s))
   *(1.-smoothstep(24.,30.,abs(local.x)));
  float shade=near>0.?shadowAt(world):0.;
  float sun=lit*(1.-shade);
  vec3 sea=vec3(0.);
  if(near<1.)sea=seaBands(p,s,dist,sun);
  float mask=smoothstep(-.004,.004,column);
  if(near>0.){
   float phase=phaseAt(p,s);
   // Brushes travel in families. The wide shapes turn gently with the
   // swell. Thin sweeps follow the curling edge, leaving open intervals.
   vec2 path=vec2(p.x,.69*p.y-.31*s+.192*p.x);
   vec4 load=texture2D(brush,path*vec2(.15,.174)+vec2(.002,-.017)*t);
   vec2 lean=.017*load.gg+.014*vec2(sin(.83*phase),cos(2.*p.x-.49*t));
   vec4 slab=texture2D(brush,path*vec2(.326,.473)+lean+vec2(.027,-.083)*t);
   vec4 nick=texture2D(brush,path*vec2(.933,1.231)+lean+.021*slab.gg+vec2(.044,-.207)*t);
   // The vertical coordinate is crest phase. Re-evaluate it at the
   // centre of a loaded brush, using smaller marks under the camera.
   vec2 underUV=vec2(.383*p.x+.018*t,.207*phase-.124*t);
   vec4 large=texture2D(paintAtlas,underUV);
   vec4 fine=texture2D(paintAtlas,underUV*vec2(2.39,2.25)+vec2(.38,.34-.061*t));
   float small=1.-smoothstep(1.07,3.52,dist);
   vec4 site=mix(large,fine,small);
   float strokePhase=phase+mix(1.57*(large.g-.502),.697*(fine.g-.502),small);
   float dx=mix(.853*(large.r-.502),.357*(fine.r-.502),small);
   vec2 pivot=p+vec2(dx,-.23*dx-.294*(strokePhase-phase));
   float power=setPower(pivot);
   float density=smoothstep(.285,.698,.64*slab.g+.36*power);
   float grain=(.374*(site.b-.5)+.257*(slab.r-.5)+.151*(slab.a-.5)
    +.111*(nick.r-.5)+.112*(fine.b-.5))*(.563+.52*density);
   float bank=1.-smoothstep(.48,6.9,s);
   float curl=cos(strokePhase+.47*grain+.57*(slab.g-.5));
   float shoulder=sin(strokePhase);
   float pressure=clamp(.78*power+.61*(slab.g-.5)+.42*(load.g-.5),.11,1.);
   float planes=(.154*curl-.087*shoulder)*(.28+.94*pressure)*(.29+.71*bank)
    +.263*(load.g-.5)+.16*(load.r-.5)+.067*(slab.g-.5);
   float v=.286+.172*bank+planes+.607*grain+.269*(sun-.772);
   vec3 face=pool(v);
   float jade=stroke(.733,curl-.41*shoulder+.884*grain+.23*(slab.g-.5),.063)
    *(1.-smoothstep(.95,4.98,s));
   face=mix(face,vec3(.434,.598,.534),jade*(.14+.49*pressure));
   float blue=stroke(.28,shoulder-curl*.36+grain,.072)*stroke(.505,slab.r+.47*(load.g-.5),.026);
   face=mix(face,vec3(.228,.355,.447),blue*.62);
   float glint=stroke(.72,slab.b+.24*(nick.r-.5),.038)*stroke(.651,load.g+.43*grain,.051);
   face=mix(face,vec3(.578,.716,.647),glint*sun*.56);
   face+=.062*grain+.029*(load.a-.5);
   sea=mix(sea,face,near);

   if(s<5.){
    vec2 roll=vec2(.35*p.x,.153*phase);
    vec4 crest=texture2D(brush,roll+.02*slab.gg+.006*t);
    vec4 tip=texture2D(brush,roll*2.47+.034*crest.gg+vec2(-.026,.01)*t);
    float tooth=.344*(crest.r-.5)+.21*(crest.a-.5)+.27*(fine.b-.5)+.184*(site.b-.5);
    float clump=.56*(crest.g-.5)+.6*(slab.g-.5)+.45*(power-.737);
    float surge=curl-.14*shoulder+clump+.47*tooth;
    float limit=smoothstep(.15,.88,s)*(1.-smoothstep(1.41,4.18,s));
    float lip=stroke(.971,surge,.039)*limit;
    float under=stroke(.766,surge,.044)*limit;
    float torn=stroke(.631,surge+.16*shoulder,.033)*limit*crest.b;
    // Thin brush at the contact. This one reaches up the shore with the
    // water. Leave quiet intervals between the short white marks.
    float edge=column+.012*tooth+.013*grain+.009*(slab.g-.5);
    float hem=1.-stroke(.0042+.006*crest.b+.0028*tooth,edge,.0016);
    float tail=1.-smoothstep(.005,.033,edge);
    float washEdge=1.-stroke(.013+.017*tooth,edge,.0024);
    vec3 shoal=mix(vec3(.258,.415,.433),vec3(.48,.589,.522),stroke(.516,v+.44*tooth,.062));
    sea=mix(sea,shoal,.697*near*(1.-smoothstep(.012,.069,column)));
    float lower=max(under,washEdge);
    float chalk=max(max(lip,hem),max(torn,tail*crest.b));
    float cuts=stroke(.683,.815*chalk+1.1*tooth+.29*(tip.b-.35)+.325*(slab.r-.5),.076);
    vec3 green=mix(vec3(.307,.473,.474),vec3(.479,.601,.559),stroke(.44,v+.298*tooth,.061));
    vec3 paper=mix(vec3(.553,.673,.644),vec3(.759,.796,.722),stroke(.817,sun+.56*tooth+.194*tip.b,.091));
    vec3 foam=mix(green,paper,clamp(.228*chalk+.733*cuts+.29*tip.b,0.,1.));
    sea=mix(sea,foam,near*clamp(.59*lower+.426*chalk+.62*torn+.41*(under+tail)*tip.b,0.,1.));
    float edgeInk=stroke(.76,tip.b+.33*(site.b-.5)+.234*tooth,.043);
    sea=mix(sea,vec3(.88,.868,.759),near*edgeInk*max(under,tail)*sun);
    mask=mix(mask,stroke(-.001,edge,.0017),near);
   }
  }
  if(mask<.001)discard;
  gl_FragColor=vec4(wash(sea,sun,0.)*(1.-.38*shade),mask*border(p,coastDistance));
 }
`

export function seaMaterial(uniforms,preview){
 return new T.ShaderMaterial({
  transparent:true,depthWrite:true,
  defines:preview?{SPECIMEN:1}:{},
  uniforms:{...light,...uniforms},
  vertexShader:waveVertex,fragmentShader:waveFragment
 })
}

export function sandMaterial(uniforms,preview){
 return new T.ShaderMaterial({
  defines:preview?{SPECIMEN:1}:{},
  transparent:preview,
  uniforms:{...light,...uniforms},
  vertexShader:`
   ${shoreline}
   attribute float inland;
   varying vec3 axis;
   void main(){
    local=position;
    world=(modelMatrix*vec4(local,1.)).xyz;
    axis=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    coastDistance=inland;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${shoreline}
   ${coastalLight}
   varying vec3 axis;
   void main(){
    vec2 p=local.xz;
    float d=coastDistance;
    float dist=distance(local,eyeLocal);
    vec3 n=normalize(axis);
    vec4 large=texture2D(brush,p*vec2(.022,.015));
    vec4 mid=texture2D(brush,p*vec2(.109,.158)+.067*large.gr);
    vec2 bank=vec2(p.x,.62*p.y+.38*d)+.079*mid.gg;
    vec4 cut=texture2D(brush,bank*vec2(.354,.515));
    vec4 grain=texture2D(brush,mat2(.951,-.309,.309,.951)*bank*vec2(1.145,1.516));
    vec4 washInk=texture2D(paintAtlas,p*.547+mid.gg*.038);
    float bar=.474*mid.g+.144*mid.a+.16*cut.a+.118*cut.g+.104*washInk.b;
    float patina=.048*(cut.r-.5)+.071*(grain.r-.5)+.072*(grain.a-.5);
    vec3 sand=mix(vec3(.467,.337,.245),vec3(.606,.466,.329),stroke(.394,bar,.038));
    sand=mix(sand,vec3(.696,.559,.394),stroke(.55,bar+patina,.044));
    sand+=patina+.057*(cut.a-.5)+.084*(washInk.b-.5);
    // At the largest swell the wet band ends before d=1.19 and even
    // the run-up plus its feathered tip stays below y=.11.
    if(d<1.25||local.y<.12){
     // The last two washes leave cooler pigment behind as the edge
     // recedes. Evaluate the history analytically, including after a seek.
     float reach=.33+.28*swell+.071*sin(2.8*p.x)+.52*(cut.g-.5)+.061*(grain.r-.5);
     float wet=1.-smoothstep(reach-.064,reach+.071,d);
     vec2 beach=vec2(p.x,p.y-d);
     float front=runUp(beach,0.);
     float high=max(front,max(runUp(beach,.68)-.004,runUp(beach,1.43)-.011));
     float fresh=1.-stroke(.008,local.y-high+.028*patina+.023*(cut.r-.5),.0046);
     vec3 ochre=mix(vec3(.373,.285,.24),vec3(.524,.397,.296),stroke(.448,bar,.041));
     vec3 salt=mix(vec3(.237,.329,.36),vec3(.436,.488,.448),stroke(.432,bar+.113*(cut.a-.5),.039));
     vec3 damp=mix(ochre,salt,.139+.674*fresh);
     sand=mix(sand,damp+patina+.086*(cut.r-.5),wet);
     float trace=(1.-smoothstep(.004,.031,abs(local.y-front)))*grain.b;
     sand=mix(sand,vec3(.653,.682,.581),trace*.689);
    }
    vec3 color=pigment(sand,world,n);
    #ifndef SPECIMEN
     color=mist(color,dist);
    #endif
    gl_FragColor=vec4(color,border(p,d));
   }`
 })
}
