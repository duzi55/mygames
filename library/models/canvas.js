import {light,lightGLSL} from '../../src/lighting/light.js'
import * as T from 'three'
import {V,C,sin,cos,abs,min,max,exp,TAU,sat,palette,scene,tri,texture} from '../../src/materials/batches.js'
import {dab} from '../../src/environment/land.js'

// A separate seed keeps the same grass and fireflies as the tent gains detail.
function fabricRandom(){
 let seed=130391
 return (a=0,b=1)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296}
}
function sheet(nx,ny,point,tint){
 let last=[]
 for(let i=0;i<=ny;i++){
  const v=i/ny,row=[]
  for(let j=0;j<=nx;j++){
   const u=j/nx,p=point(u,v),c=tint(u,v)
   row.push({p,c})
   if(i&&j){
    const a=last[j-1],b=last[j],d=row[j-1]
    tri(a.p,b.p,d.p,a.c,b.c,d.c);tri(b.p,d.p,p,b.c,d.c,c)
   }
  }
  last=row
 }
}
function stripe(fn,w,c,n=24){
 let prev=fn(0)
 for(let j=1;j<=n;j++){
  const p=fn(j/n),s=w*(.86+.14*cos(j*2.8))
  const a=prev.clone().add(V(s,0,0)),b=p.clone().add(V(s,0,0))
  tri(prev,a,p,c);tri(p,a,b,c)
  prev=p
 }
}
const cloth=palette('68262a 923021 b9431d d8561f ee7426 f38f31 fbb047 ffc962 ffe397 fff3bd')
const inside=palette('291e2c 41202c 56252a 712a24 953822 b95426 f79439')
// Two sheets fan out under the cord and converge towards the ridge.
function drape(local,side,bar,r){
 const pinch=side<0?.276:.238
 const clothPoint=(u,t,offset=0)=>{
  const fall=max(0,1-t/pinch),rise=max(0,(t-pinch)/(1-pinch))
  const open=fall>0?.784-.236*fall**1.48:.784*max(0,1-rise*1.43)**1.43
  const outside=1.245*(1-t)
  const seam=min(open,outside*.91)
  const x=seam+(outside-seam)*u
  const fold=TAU*(2.66*u+.1*sin(t*6+u*3)+.034*side)
  const w=.053+.035*fall+.048*sin(rise*3.14)
  const z=1.047+(.061+.067*sin(t*3.48))*(1-u)+w*(.76*cos(fold)+.19*cos(2.11*fold))*(1-t)
  const y=1.865*t+fall*(.046*cos(3.3*u+side)-.037+.016*sin(fold))
  return local(side*x,y,z+offset)
 }
 function color(u,t){
  const f=TAU*(2.66*u+.1*sin(t*6+u*3)+.034*side)
  const light=.361+.141*t+.147*(1-u)+.167*cos(f-.77)+.056*cos(2.11*f)
  const shade=.15*exp(-35*t)+.153*exp(-550*(t-pinch)**2)+.23*u**6
  return cloth(Math.round((light-shade)*14)/14)
 }
 sheet(36,44,clothPoint,color)
 // Clustered dry paint picks out the ridges of the folds.
 for(let i=0;i<470;i++){
  const u=r(.032,.955),v=r(.012,.926),p=clothPoint(u,v,.004)
  const c=color(u,v).multiplyScalar(r(.82,1.145))
  const w=r(.023,.097)*(1-v*.39)
  dab(p,w,w*r(.17,.49),side*(v>pinch?-1.02:1.19)+r(-.35,.35),c,Math.floor(r(0,16)))
 }
 // Turned edge, golden piping, and a gathered tie with two loose ends.
 const lip=t=>clothPoint(0,t,.012)
 stripe(t=>lip(t*.775),side*.031,C(0x8d321e),42)
 stripe(t=>clothPoint(.043,t*.766,.022),side*.012,C(0xffcf6d),42)
 for(let i=0;i<25;i++){
  const t=i*.03
  bar(clothPoint(.112,t,.017),clothPoint(.112,t+.012,.017),.0047,0xffd483,4)
 }
 const cord=(u,t)=>clothPoint(u,pinch+.019*(t-.5)+.027*u,.042)
 sheet(24,3,cord,(u,v)=>C(v<.3?0x773422:0xbd6325))
 for(let k of [-1,1]){
  const a=cord(.41,.5),b=a.clone().add(V(.074*k,-.11,.034)),c=b.clone().add(V(.064*k,-.089,.012))
  bar(a,b,.015,0x8b361d);bar(b,c,.012,0xf19b3d)
 }
}
function woven(local,r){
 const tex=texture(512,(g,n)=>{
  g.fillStyle='#a4422d';g.fillRect(0,0,n,n)
  function band(v,h,c){g.fillStyle=c;g.fillRect(0,v,n,h)}
  for(let y of [0,256]){
   band(y,11,'#632d2a');band(y+11,7,'#e49447')
   band(y+19,22,'#274341');band(y+42,7,'#ffd58a')
   band(y+50,5,'#752e26');band(y+202,6,'#6c2b26')
   band(y+210,7,'#efb363');band(y+217,12,'#273f3b')
   band(y+229,8,'#dda152');band(y+237,19,'#853121')
   for(let j=0;j<5;j++){
    const cx=52+j*102
    const diamond=(rad,c)=>{
     g.fillStyle=c
     for(let k=-rad;k<=rad;k++){
      const w=(rad-abs(k))*5
      g.fillRect(cx-w,y+127+k*8-4,2*w,8)
     }
    }
    diamond(10,'#702925');diamond(9,'#ec8e40');diamond(7,'#ffdb88')
    diamond(5,'#344b40');diamond(3,'#202f32');diamond(2,'#f6b552')
    for(let x of [-50,50]){
     g.fillStyle='#fac16c';g.fillRect(cx+x-3,y+111,6,31);g.fillRect(cx+x-10,y+123,20,7)
    }
   }
   for(let i=0;i<40;i++){g.fillStyle='#f0b864';g.fillRect(i*13,y+25,6,8)}
  }
  for(let i of [0,504]){g.fillStyle='#612929';g.fillRect(i,0,8,n)}
  for(let i=0;i<15500;i++){
   g.fillStyle=i%2?'rgba(255,203,105,.18)':'rgba(62,26,23,.17)'
   g.fillRect(r(0,n),r(0,n),r(2,10),r(.8,2.8))
  }
 })
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const point=(u,v)=>{
  const x=(u-.5)*1.37+.012*sin(7*v+u*2)
  const z=.706+1.036*v+.009*sin(11*u)+.012*cos(5*u)
  return local(x,.028-.041*v+.008*sin(9*u+4*v)+.006*cos(22*u-3*v)+.011*cos(13*v)*abs(2*u-1)**6,z)
 }
 const g=new T.PlaneGeometry(1,1,36,24)
 const {position,uv}=g.attributes,colors=[]
 for(let i=0;i<position.count;i++){
  const u=uv.getX(i),v=1-uv.getY(i),p=point(u,v)
  position.setXYZ(i,...p)
  const shade=.31+.63*sat((v-.18)*2.6)+.04*cos(14*u+v)+.10*(1-u)
  colors.push(shade,shade*.91,shade*.82)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const rug=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{...light,brush:{value:tex}},
  vertexShader:`
   attribute vec3 color;
   varying vec3 world,ink;varying vec2 coord;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    ink=color;coord=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   uniform sampler2D brush;
   varying vec3 world,ink;varying vec2 coord;
   void main(){
    vec3 c=texture2D(brush,coord).rgb*ink;
    gl_FragColor=vec4(illuminate(c,world,0.,beam.y),1.);
    #include <colorspace_fragment>
   }`
 })
 scene.add(new T.Mesh(g,rug))
 sheet(36,1,(u,v)=>point(u,1).add(V(0,-.028*v,0)),()=>C(0x592d23))
 for(const side of [0,1])sheet(24,1,(v,t)=>point(side,v).add(V(0,-.043*t,0)),()=>C(0x5d3022))
 for(let j=0;j<52;j++){
  const u=(j+.5)/52,p=point(u,1)
  const tip=p.clone().add(local(r(-.016,.016),-.013,r(.046,.092)).sub(local(0,0,0)))
  const off=local(.009,0,0).sub(local(0,0,0))
  const color=C(j%5===0?0xb84d23:0xffcd82).multiplyScalar(r(.49,.94))
  tri(p.clone().sub(off),p.clone().add(off),tip,color,color,color.clone().multiplyScalar(.68))
 }
}
// A softly boxed quilt and two pillows sit behind the threshold.
function bedding(local,r){
 const teal=palette('201f2b 263038 344848 4d6156 818461 b7a36b')
 const honey=palette('602b2b 8e3923 bb5824 d88036 f1ae51 ffdb83')
 const ochre=palette('50212a 80312b aa4823 d76b2b ee963e')
 function cushion(cx,y,z,rx,h,rz,angle,pal,quilt=false){
  const signed=(a,p)=>Math.sign(a)*abs(a)**p
  const shape=(u,v)=>{
   const theta=u*TAU,phi=(v-.5)*Math.PI
   const u0=signed(cos(theta),.57)*signed(cos(phi),.47)
   const v0=signed(sin(theta),.57)*signed(cos(phi),.47)
   const x=rx*u0,d=rz*v0
   const crease=quilt?.016*sin(18*u0+v0*.66)+.007*sin(12*v0):.015*cos(5*u0+v0*3)
   const lift=quilt?0:-.088*v0
   return local(cx+x*cos(angle)-d*sin(angle),y+h*signed(sin(phi),.54)+lift+crease,z+d*cos(angle)+x*sin(angle))
  }
  function shade(u,v){
   const unit=max(0,cos((v-.5)*Math.PI))**.47
   const x=unit*signed(cos(u*TAU),.57),front=unit*signed(sin(u*TAU),.57)
   const f=.08+.32*v+.27*front-.055*x+(quilt?.071*sin(18*x+front*.66):.08*cos(3*x+front))
   return pal(Math.round(f*9)/9)
  }
  sheet(44,16,shape,shade)
  for(let j=0;j<165;j++){
   const u=r(.07,.462),v=r(.61,.97)
   const p=shape(u,v).add(V(-.001,.003,.004))
   dab(p,r(.025,.071),r(.009,.029),r(-.39,.13),shade(u,v).multiplyScalar(r(.78,1.16)),Math.floor(r(0,16)))
  }
  if(quilt){
   for(const v of [.47,.56,.61]){
    sheet(22,1,(u,t)=>shape(u*.5,v+.015*t).add(V(-.002,.005,.011)),()=>C(v===.56?0xd6a158:0x9a7644))
   }
  }
 }
 cushion(-.03,.084,-.19,.96,.106,.793,.017,teal,true)
 cushion(-.53,.296,.174,.299,.126,.225,-.25,honey)
 cushion(.037,.297,-.126,.329,.103,.234,.17,ochre)
}

export function entrance(local,bar){
 const r=fabricRandom()
 // Lined cavity. The sloped walls occlude the bedding when orbiting.
 for(const side of [-1,1]){
  sheet(16,21,(u,t)=>local(side*(1.127*(1-t)-.063*sin(t*3.14)),t*1.804-.015,1.066-2.12*u),
   (u,t)=>inside(.094+.39*t+.114*cos(12*t+u*1.3)+.17*(1-u)**4))
  drape(local,side,bar,r)
 }
 sheet(16,12,(u,t)=>local(2.38*(u-.5)*(1-t),1.81*t,-1.03),(u,t)=>inside(.09+.34*t))
 sheet(12,8,(u,t)=>local(2.43*(u-.5),.001,-1.064+2.097*t),(u,t)=>inside(.12+.44*t**4-.111*abs(2*u-1)))
 bedding(local,r)
 woven(local,r)
}
