import * as T from 'three'
import {V,air,TAU,cos,sin} from '../presets/风格化的树/common.js'
import {light,lightGLSL} from '../presets/风格化的树/light.js'
import {floorY} from './grove.js'

// Lengthwise profiles run from rump to muzzle along local +X. The painter's
// palette is in display space: snow in sun, pale blue in shadow, slate tips.
export function whiteWolf({tail:tailLength=1,ears:earScale=1}={},surface=floorY){
 const root=new T.Group()
 root.name='白狼'
 const fur=new T.ShaderMaterial({
  uniforms:{...light,air},
  side:T.DoubleSide,
  vertexShader:`
   attribute vec3 tint;
   varying vec3 dye,axis,world;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    axis=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    dye=tint;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   varying vec3 dye,axis,world;
   void main(){
    vec3 n=normalize(axis);
    float sun=dot(n,beam),light=clamp(.48+.36*sun+.21*n.y,0.,1.);
    float bands=.23*smoothstep(.18,.23,light)+.45*smoothstep(.41,.46,light)+.32*smoothstep(.77,.82,light);
    light=mix(light,bands,.65);
    float shade=shadowAt(world);
    float edge=pow(clamp(1.-abs(dot(n,normalize(cameraPosition-world))),0.,1.),3.);
    vec3 day=mix(vec3(.563,.659,.762),vec3(1.06,1.021,.932),light);
    day=mix(day,mix(vec3(.63,.54,.605),vec3(1.23,.9,.621),light),sky.y);
    day*=1.-.136*shade;
    vec3 moon=mix(vec3(.314,.41,.58),vec3(.77,.872,1.07),light);
    vec3 color=dye*mix(moon,day,sky.x)+edge*.1*dye;

    gl_FragColor=sRGBTransferEOTF(vec4(color,1.));
    #include <colorspace_fragment>
   }`
 })
 function pivot(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z);parent.add(g)
  return g
 }
 const chalk=[1,.998,.972],pearl=[.927,.952,.973],slate=[.728,.783,.848],mist=[.842,.891,.934]
 const coal=[.119,.134,.174],ink=[.059,.073,.096]
 function model(parent,g,colors){
  g.setAttribute('tint',new T.Float32BufferAttribute(colors,3))
  const mesh=new T.Mesh(g,fur)
  parent.add(mesh)
  return mesh
 }
 function oval(parent,center,radii,dye,slant=0){
  const g=new T.SphereGeometry(1,14,10)
  g.scale(...radii);g.rotateZ(slant);g.translate(...center)
  return model(parent,g,Array(g.attributes.position.count).fill(dye).flat())
 }
 // Each ring supplies its own centre, two radii and dorsal colour.
 function loft(parent,rings,vertical=false,base=chalk,segments=20){
  const pos=[],idx=[],colors=[]
  for(let i=0;i<rings.length;i++){
   const [x,y,z,h,w,top=base]=rings[i]
   for(let j=0;j<segments;j++){
    const a=TAU*j/segments,u=cos(a),v=sin(a)
    const k=i*segments+j,l=i*segments+(j+1)%segments
    const f=T.MathUtils.smoothstep(u,-.19,.98)
    for(let c=0;c<3;c++)colors.push(base[c]+f*(top[c]-base[c]))
    pos.push(x+(vertical?-h*u:0),y+(vertical?0:h*u),z+w*v)
    if(i)idx.push(k-segments,l-segments,k,k,l-segments,l)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx)
  g.computeVertexNormals()
  return model(parent,g,colors)
 }
 const body=pivot(root)
 const neck=pivot(body,.315,.695,0),ruff=pivot(neck,-.315,-.695,0)
 loft(body,[
  [-.556,.69,0,.006,.005],[-.522,.716,0,.127,.125,mist],[-.42,.712,0,.204,.163,slate],
  [-.29,.719,0,.204,.162,slate],[-.155,.713,0,.189,.153,slate],
  [.036,.697,0,.227,.18,slate],[.184,.695,0,.262,.206,mist],
  [.331,.71,0,.285,.215,pearl],[.446,.744,0,.247,.191],[.531,.78,0,.163,.135],[.568,.815,0,.01,.01]
 ])
 // Swept neck and bib. The ruff breaks the smooth surface in little locks.
 loft(ruff,[
  [.34,.496,0,.031,.035],[.379,.579,0,.149,.121],[.373,.738,0,.234,.193],
  [.369,.895,0,.25,.211,mist],[.425,1.018,0,.205,.192,pearl],
  [.527,1.131,0,.157,.156],[.609,1.211,0,.104,.119],[.635,1.233,0,.01,.01]
 ],true)
 function tuft(parent,start,end,width,color){
  const a=V(...start),b=V(...end)
  const dir=b.clone().sub(a).normalize()
  const cross=V(0,0,1).cross(dir).normalize(),out=dir.clone().cross(cross)
  const pos=[],colors=[],idx=[]
  for(let i=0;i<4;i++){
   const k=[0,.31,.68,1][i],w=width*[.54,1,.53,.013][i]
   const p=a.clone().lerp(b,k);p.y+=.095*sin(k*Math.PI)*a.distanceTo(b)
   for(let j=0;j<7;j++){
    const t=j*TAU/7
    const q=p.clone().addScaledVector(cross,w*cos(t)).addScaledVector(out,w*.59*sin(t))
    pos.push(...q);colors.push(...color)
    const u=i*7+j,v=i*7+(j+1)%7
    if(i)idx.push(u-7,v-7,u,u,v-7,v)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
  model(parent,g,colors)
 }
 for(let s of [-1,1]){
  for(let j=0;j<9;j++){
   const x=.39-.026*j,y=1.11-.047*j,z=s*(.11+.056*sin(.43*j))
   tuft(ruff,[x,y,z],[x-.196-.039*cos(j*4),y-.145-.034*sin(4*j),z*1.31],.06+(j%3)*.011,[pearl,chalk,mist][j%3])
  }
  for(let j=0;j<4;j++){
   tuft(ruff,[.495,.842-.054*j,.06*s],[.568-.03*j,.629-.044*j,.08*s],.067,chalk)
  }
 }
 const head=pivot(ruff,.503,1.064,0)
 const face=loft(head,[
  [-.094,.04,0,.01,.01],[-.04,.061,0,.139,.147],[.054,.086,0,.173,.19,mist],
  [.143,.081,0,.178,.184,slate],[.213,.061,0,.149,.15,pearl],[.249,.029,0,.109,.127],
  [.285,.012,0,.083,.099],[.375,.006,0,.06,.077],[.437,.01,0,.043,.056],[.46,.02,0,.004,.006]
 ],false,chalk,28)
 loft(head,[[.19,-.052,0,.03,.047],[.272,-.06,0,.046,.084],[.385,-.048,0,.026,.058],[.428,-.038,0,.005,.013]])
 oval(head,[.432,.027,0],[.048,.039,.055],coal,-.24)
 oval(head,[.457,.049,0],[.019,.01,.035],[.44,.49,.54],-.23)
 // Paint a cool cap and two sweeps around the eyes on the actual head.
 // Vertex tints follow the skull as the ears and muzzle turn.
 const {position,tint}=face.geometry.attributes
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=Math.abs(position.getZ(i))
  const brow=T.MathUtils.smoothstep(y,.106+z*.53,.15+z*.56)
  const wing=T.MathUtils.smoothstep(z,.066,.14)*(1-T.MathUtils.smoothstep(Math.abs(y-.11+.33*(x-.206)),.01,.055))
  const weight=Math.max(brow,.92*wing)
  tint.setXYZ(i,1-.29*weight,1-.195*weight,.985-.094*weight)
 }
 const ears=[],eyes=[]
 for(const s of [-1,1]){
  for(let j=0;j<4;j++){
   tuft(head,[.159,.1-.036*j,.124*s],[-.006-.036*(j%2),.059-.055*j,(.214-.008*j)*s],.061,j===0?mist:chalk)
  }
  const ear=pivot(head,.037,.176,.102*s)
  ear.scale.setScalar(earScale);ears.push(ear)
  loft(ear,[[0,-.041,0,.067,.081],[0,.039,.013*s,.061,.077],
    [-.014,.109,.037*s,.036,.054,mist],[-.033,.17,.061*s,.016,.022,slate],
    [-.036,.192,.067*s,.001,.001,slate]],true,pearl,14)
  loft(ear,[[.047,.023,.016*s,.013,.028],[.047,.052,.022*s,.014,.054],
   [.023,.103,.039*s,.011,.036],[-.012,.155,.054*s,.003,.003]],true,[.547,.423,.427],12)
  tuft(ear,[.05,.023,.012*s],[.067,.08,.057*s],.017,chalk)
  const socket=pivot(head,.226,.083,.131*s)
  socket.rotation.y=s*.705
  eyes.push(socket)
  oval(socket,[0,0,0],[.044,.022,.014],ink,-.31)
  oval(socket,[.004,0,.009*s],[.022,.017,.01],[1,.623,.135],-.21)
  oval(socket,[.008,.001,.017*s],[.011,.014,.005],ink)
  oval(socket,[.01,.008,.022*s],[.005,.005,.004],chalk)
  oval(socket,[-.012,.031,-.007*s],[.048,.012,.017],slate,-.27)
  oval(head,[.463,.023,.029*s],[.014,.012,.012],ink)
  const lip=new T.CatmullRomCurve3([[.241,-.045,.108],[.286,-.046,.084],[.341,-.042,.067],[.398,-.035,.05],[.437,-.022,.031]].map(([x,y,z])=>V(x,y,s*z)))
  const stroke=new T.TubeGeometry(lip,12,.0052,5)
  model(head,stroke,Array(stroke.attributes.position.count).fill(coal).flat())
 }
 const tail=pivot(body,-.448,.78,0)
 tail.scale.set(.94*tailLength,1,.97)
 loft(tail,[[-.859,-.477,0,.002,.002],[-.768,-.505,0,.052,.058],[-.65,-.498,0,.102,.104,pearl],
  [-.536,-.441,0,.151,.128,mist],[-.405,-.331,0,.162,.139,slate],[-.277,-.203,0,.148,.118,slate],
  [-.152,-.082,0,.136,.099,mist],[-.067,-.032,0,.094,.089], [.051,-.019,0,.056,.051]])
 for(let s of [-1,1])for(let j=0;j<6;j++){
  const k=j*.082
  tuft(tail,[-.185-k,-.138-k*.8,s*.089],[-.42-k*.91,-.426-k*.411+.041*sin(j*4),s*.116],.076,j<3?mist:chalk)
 }
 const feet=[]
 // Upper legs, shins and pasterns have independent pivots. Feet stay
 // horizontal, including during the planted part of the stride.
 for(const s of [-1,1])for(const front of [true,false]){
  const limb=(w,shade)=>{
   const part=pivot(root)
   loft(part,[[.0,-1.09,0,.006,.005],[0,-.96,0,w*.63,w*.59],[0,-.74,0,w*.66,w*.57],
    [0,-.41,0,w*.94,w*.72],[0,-.12,0,w,w*.72],[0,.13,0,w*.9,w*.68],[0,.31,0,.003,.003]],true,shade,13)
   return part
  }
  const upper=limb(front?.126:.152,pearl),shin=limb(front?.067:.074,pearl)
  const ankle=limb(.049,chalk),paw=pivot(root)
  oval(paw,[.026,.051,0],[.081,.052,.061],pearl,-.081)
  for(let i=-1;i<=1;i++)oval(paw,[.078-.011*Math.abs(i),.032,i*.033],[.046,.034,.027],chalk)
  feet.push({s,front,upper,shin,ankle,paw})
 }
 function pose(t,cycle,stride,run,turn,{sniff,scan}){
  const heading=light.wolfAxis.value
  const height=(x,z)=>surface(root.position.x+heading.x*x-heading.y*z,root.position.z+heading.y*x+heading.x*z)-root.position.y
  const dip=sniff*(1-stride)
  const breath=.008*sin(t*2.53)-.065*dip
  const bounce=stride*(.019+.021*run)*cos(2*cycle)
  body.position.y=breath+bounce
  neck.rotation.z=dip*(-1.25+.044*sin(t*6.7)+T.MathUtils.clamp(height(.92,0)*1.86,-.18,.63))-.19*stride+.067*scan
  neck.rotation.y=-turn*.23+dip*.16*sin(t*3.7)
  head.rotation.y=(.13+.49*scan)*sin(t*1.46)*(1-stride)-turn*.17
  head.rotation.z=-.081+.036*sin(1.63*t)+stride*(.049*sin(2*cycle)+.04)-.33*dip+.18*scan
  ears.forEach((e,i)=>{
   e.rotation.x=(i?1:-1)*(.05+.195*Math.pow(Math.max(0,cos(t*2.05+i*3)),16)+.2*scan)
   e.rotation.z=.29*stride+.16*dip
  })
  const blink=1-.94*Math.pow(Math.max(0,cos(t*1.71+.3*sin(t*1.05))),320)
  eyes.forEach(eye=>eye.scale.y=blink)
  tail.rotation.y=.162*sin(t*2.26)+.136*stride*sin(cycle)+.33*turn+.088*dip*sin(t*5)
  tail.rotation.z=.052*sin(t*1.39)-stride*(.17+.14*run)-.108*scan
  function segment(o,a,b,z){
   const dx=b.x-a.x,dy=b.y-a.y
   o.position.set(a.x,a.y,z);o.scale.y=Math.hypot(dx,dy);o.rotation.z=Math.atan2(dx,-dy)
  }
  for(const [i,{s,front,upper,shin,ankle,paw}] of feet.entries()){
   const phase=cycle+(s>0?0:Math.PI)+(front?0:Math.PI-.17-.76*(1-stride+.62*(1-run)))
   const z=(front?.125:.119)*s
   const x=(front?.335:-.386)+.039*s*(1-stride)+stride*(.218+.105*run)*cos(phase)
   const lift=Math.max(0,-sin(phase))*(.119+.065*run)*stride
   const ground=height(x,z)+lift
   light.paws.value[i].set(x+.048,z,1-T.MathUtils.smoothstep(lift,0,.13))
   paw.position.set(x,ground-.009,z)
   paw.rotation.z=-.19*stride*Math.max(0,-sin(phase))*cos(phase)
   const hip=V(front?.318:-.349,.735+bounce+breath,0)
   const foot=V(x,ground+.051,0)
   const wrist=V(x-(front?.034:.105)-.057*stride*Math.max(0,-sin(phase)),ground+(front?.153:.246),0)
   const dx=wrist.x-hip.x,dy=wrist.y-hip.y
   const bend=(front?-.078:.128)+(front?-1:1)*(.35*lift)
   const knee=V(hip.x+dx*.495+bend,hip.y+dy*.495-bend*dx/Math.min(-.25,dy),0)
   segment(upper,hip,knee,z);segment(shin,knee,wrist,z);segment(ankle,wrist,foot,z)
  }
 }
 return {root,pose}
}
