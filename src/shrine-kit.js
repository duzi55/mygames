// Hand-built joinery, roof courses and stonework. +Z faces the approach.
// All four specimens use the shared two-sided pigment batch.
import {V,C,tri as face,r,sin,cos,TAU,solids,scene,choose,retain} from '../presets/风格化的树/common.js'
const dark=0x39242a,oak=0x73422f,red=0x9c4729,trim=0xc4894e,brass=0xe7ad50
const indigo=0x2b4165,slate=0x456491,grey=0x969887,paper=0xffe5a6
const shade=(c,k)=>C(c).multiplyScalar(k)
// Preserve continuous sculpted normals on the fox. Flat joinery uses
// the transformed face normal. Small trim stays out of the depth pass.
let smooth
function tri(a,b,c,...ink){
 if(smooth)for(const p of [a,b,c]){
  if(p.axis)smooth.push(...p.axis)
  else smooth.push(0,0,0)
 }
 face(a,b,c,...ink)
}
function quad(a,b,c,d,col,end=col){
 tri(a,b,c,col,col,end);tri(a,c,d,col,end,end)
}
function box(x,y,z,w,h,d,c,taper=1){
 const ring=(Y,s)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>V(x+i*w*s/2,Y,z+j*d*s/2))
 const low=ring(y-h/2,1),top=ring(y+h/2,taper)
 for(let j=0;j<4;j++){
  const k=(j+1)%4
  quad(low[j],low[k],top[k],top[j],shade(c,.88),C(c))
 }
 quad(...top,C(c));quad(...low,C(c))
}
function rod(a,b,w,col,end=w,n=7){
 if(w<.04)retain(false)
 const t=b.clone().sub(a).normalize()
 const u=t.clone().cross(Math.abs(t.z)>.96?V(0,1,0):V(0,0,1)).normalize()
 const v=t.clone().cross(u)
 const axis=i=>u.clone().multiplyScalar(cos(i*TAU/n)).addScaledVector(v,sin(i*TAU/n))
 for(let i=0;i<n;i++){
  const l=axis(i),q=axis(i+1)
  const A=a.clone().addScaledVector(l,w),B=a.clone().addScaledVector(q,w)
  const D=b.clone().addScaledVector(l,end),E=b.clone().addScaledVector(q,end)
  const tint=C(col)
  quad(A,B,E,D,tint);tri(A,B,a,tint);tri(E,D,b,tint)
 }
 if(w<.04)retain(true)
}
function arc(f,count,w,col){
 let p=f(0)
 for(let j=1;j<=count;j++){
  const q=f(j/count)
  rod(p,q,w,col,w,6);p=q
 }
}
function oval(x,y,z,w,h,d,c){
 if(w<.04)retain(false)
 const point=(i,j)=>{
  const a=i*TAU/16,b=(j/9-.5)*Math.PI
  return V(x+w*cos(a)*cos(b),y+h*sin(b),z+d*sin(a)*cos(b))
 }
 for(let j=0;j<9;j++)for(let i=0;i<16;i++){
  const a=point(i,j),b=point(i+1,j),e=point(i,j+1),f=point(i+1,j+1)
  quad(a,b,f,e,C(c))
 }
 if(w<.04)retain(true)
}
// Each pitched roof has a shallow concave slope and a swept ridge. A second
// raised bell over the central bay pulls the front eave into a karahafu.
function roof(x,y,z,w,d,h,main=false){
 const lift=t=>Math.abs(t)**5*(main?.31:.12*w)
 for(const sign of [-1,1]){
  const point=(t,s,off=0)=>{
   const bell=main&&sign===1?.69*Math.max(0,cos(Math.min(1,Math.abs(t)*1.95)*Math.PI)*.5+.5)**1.16:0
   return V(x+w*t,y+lift(t)+h*(1-s)**1.74+bell*s**2.6+off,z+sign*d*s)
  }
  const segments=main?48:Math.ceil(w*9),rows=main?17:6
  for(let i=0;i<segments;i++){
   const a=i*2/segments-1,b=(i+1)*2/segments-1
   const band=(s,p,q,color)=>quad(point(a,s,p),point(b,s,p),point(b,s,q),point(a,s,q),C(color))
   for(let j=0;j<rows;j++){
    const u=j/rows,v=(j+1)/rows
    const c=shade(slate,r(.76,1.1))
    quad(point(a,u),point(b,u),point(b,v,.018),point(a,v,.018),c,shade(c,.75))
    band(v,0,.018,indigo)
    if(main&&j>9&&r()<.16){
     const p=point(a,u,.033),q=p.clone().add(V(r(.036,.12),.007,r(.02,.065)))
     tri(p,q,p.clone().add(V(.04,0,-.014)),C(choose([0xe69737,0xc98d43,0x9e6129])))
    }
   }
   band(1,-.055,0,indigo);band(1,main?-.197:-.11,-.055,oak)
   const p=point(a,1,-.047),q=point(b,1,-.047)
   rod(p,q,main?.024:.014,trim)
   const underside=main?-.195:-.105
   for(let j=0;j<5;j++){
    const u=j/5,v=(j+1)/5
    quad(point(a,u,underside),point(b,u,underside),point(b,v,underside),point(a,v,underside),C(i%2?0x462623:dark))
   }
   if(main&&i%2===0){
    arc(s=>point(a,s,.024),12,.014,slate)
    arc(s=>point(a,s*.94,underside-.028),9,.037,oak)
   }
  }
  for(const side of [-1,1]){
   arc(s=>point(side,s,-.106),14,main?.116:.061,oak)
   arc(s=>point(side,s,.014),14,main?.066:.031,indigo)
  }
  if(main&&sign===1){
   for(const [off,radius,col] of [[-.17,.075,oak],[-.24,.031,trim],[-.31,.045,dark]]){
    arc(t=>point((t-.5)*.99,1,off),32,radius,col)
   }
   oval(x,y+.69,z+d,.109,.117,.074,brass)
   oval(x,y+.39,z+d,.119,.088,.062,trim)
  }
 }
 const k=main?.117:.048
 for(let i=0;i<24;i++){
  const a=i/12-1,b=a+1/12
  const p=t=>V(x+w*t,y+h+k+lift(t),z)
  rod(p(a),p(b),k,main?(i%2?0x93919c:0x9f9fa3):slate,k,8)
 }
 for(const s of [-1,1]){
  const p=V(x+s*w,y+h+k+lift(1),z)
  rod(p,p.clone().add(V(s*k*1.74,k*.77,0)),k,indigo,k*.8)
 }
}
function chochin(x,y,z,s){
 const drum=(h,w,d,c)=>rod(V(x,y+h*s,z),V(x,y+(h+d)*s,z),w*s,c,w*s,16)
 drum(-.24,.135,.48,paper)
 for(let i=-5;i<=5;i++)drum(i*.042,.164,.036,i%2?0xffebba:0xfbe2ac)
 for(const side of [-1,1])drum(side*.246-.022,.123,.044,dark)
 arc(t=>V(x+.092*s*cos(t*TAU),y+.092*s*sin(t*TAU),z+.166*s),16,.012*s,oak)
 for(let j=0;j<5;j++)oval(x+.032*s*sin(j*TAU/5),y+.032*s*cos(j*TAU/5),z+.168*s,.02*s,.022*s,.009*s,oak)
}
function gate(){
 for(const side of [-1,1]){
  const x=side*1.48
  // Side walls, plaster bays, dado planks and exposed rafters
  box(side*3.12,1.03,0,3.18,2.06,.36,0xb5a073)
  for(let i=0;i<22;i++){
   const a=side*(1.65+.141*i)
   box(a,.496,.21,.137,.992,.097,shade(dark,r(.94,1.76)))
   box(a,1.99,.38,.077,.085,.72,oak)
  }
  for(let j=0;j<4;j++)box(side*(1.635+j*1.01),1.04,.21,.105,2.08,.12,oak)
  for(const h of [.1,1,1.92])box(side*3.12,h,.266,3.11,.107,.117,dark)
  roof(side*3.13,2.1,0,1.63,.79,.47)
  for(const z of [-.58,.58]){
   box(x,.12,z,.45,.24,.47,grey,.84)
   box(x,1.95,z,.31,3.56,.33,oak,.89)
   for(let i=0;i<7;i++)box(x+r(-.12,.12),1.84,z+.157,r(.009,.03),r(.98,3),.011,choose([0x512b27,0x68382b,0x84543a]))
   for(const h of [.32,2.57,3.26,3.49]){
    box(x,h,z,.37,.119,.38,dark)
    box(x,h+.067,z,.376,.02,.388,trim)
   }
   for(let k=0;k<3;k++){
    box(x,3.52+.13*k,z,.48+.24*k,.12,.51+.18*k,oak)
    for(const a of [-1,1])box(x+a*(.16+.086*k),3.58+.137*k,z,.116,.16,.65+.21*k,red)
   }
  }
  box(x,3.46,0,.25,.22,2.49,oak)
  box(x,3.85,0,.31,.17,2.8,dark)
  for(let j=0;j<5;j++)box(x,.36+.469*j,0,.116,.085,1.16,oak)
  // Twin leaves opened inward. Each door has stiles, rails and brass pins.
  const door=(u,y)=>V(side*(1.345-u*.942),y,.49-.335*u)
  for(let j=0;j<10;j++){
   const p=door(.064+j*.125,1.34)
   box(p.x,p.y,p.z,.122,2.62,.096,shade(oak,r(.55,1.01)))
  }
  for(const a of [0,1.237]){
   const p=door(a,1.34)
   box(p.x,p.y,p.z,.112,2.66,.168,dark)
   for(let j=0;j<8;j++)oval(p.x,.19+.326*j,p.z+.094,.021,.021,.013,brass)
  }
  for(const y of [.09,.48,1.79,2.26,2.6]){
   const a=door(0,y),b=door(1.24,y)
   a.z+=.075;b.z+=.075
   rod(a,b,.064,0x4e302a,.064,4)
  }
  chochin(side*1.61,2.29,.98,.94)
  rod(V(x,2.72,.67),V(side*1.61,2.63,.98),.038,trim)
 }
 for(const h of [2.71,3.45,3.83]){
  box(0,h,.59,3.95,.19,.353,dark)
  box(0,h+.052,.786,3.97,.039,.055,trim)
 }
 for(let i=-7;i<=7;i++)box(i*.18,3.07,.537,.051,.598,.085,oak)
 for(const y of [2.91,3.25])box(0,y,.57,2.7,.051,.12,red)
 box(0,4.12,0,4.29,.58,1.54,dark)
 box(0,4.29,.892,2.1,.55,.63,dark,.56)
 for(let j=-9;j<=9;j++)box(.219*j,3.89,.933,.135,.176,.67,oak)
 roof(0,4.09,0,2.68,1.52,1.36,true)
 const rope=t=>V(-1.63+t*3.26,3.53-.208*sin(Math.PI*t),1.06)
 arc(rope,40,.034,0xb48644)
 for(const k of [.18,.35,.65,.82]){
  const p=rope(k)
  for(let j=0;j<5;j++){
   const x=p.x+(j%2?.025:-.025)
   quad(V(x-.041,p.y-.062*j,p.z),V(x+.041,p.y-.062*j,p.z),
    V(2*p.x-x+.041,p.y-.062*(j+1),p.z),V(2*p.x-x-.041,p.y-.062*(j+1),p.z),C(0xffebbd))
  }
 }
 rod(V(0,3.51,1.44),V(0,4.24,1.44),.017,oak)
 chochin(0,3.28,1.44,1.32)
 // Short return wall on the visible left. The unseen compound stays open.
 box(-4.52,1.15,1.35,.32,2.3,2.83,0x958265)
 for(let i=0;i<19;i++)box(-4.33,.65,.07+i*.146,.11,1.3,.14,shade(dark,r(.8,1.57)))
 for(const y of [.09,1.27,2.21])box(-4.321,y,1.36,.13,.105,2.88,oak)
 for(const z of [.29,1.47,2.71])box(-4.32,1.12,z,.12,2.24,.126,dark)
 for(let j=0;j<19;j++){
  const z=.02+j*.158
  for(const a of [-1,1]){
   const p=V(-4.52,2.87,z),q=V(-4.52+a*.652,2.31,z)
   quad(p,q,q.clone().add(V(0,0,.16)),p.clone().add(V(0,0,.16)),shade(indigo,r(.8,1.42)))
   rod(p,q,.021,slate)
  }
 }
 rod(V(-4.52,2.87,-.07),V(-4.52,2.87,3.07),.061,0x797780)
 // Linen banner with a five-petal crest
 box(-3.71,.93,.69,.048,1.86,.046,oak)
 box(-3.47,1.79,.69,.67,.035,.04,oak)
 box(-3.44,1.08,.689,.441,1.404,.022,0xffe8be)
 for(const x of [-3.64,-3.24])box(x,1.08,.706,.017,1.398,.012,indigo)
 arc(t=>V(-3.44+.135*cos(t*TAU),1.53+.135*sin(t*TAU),.712),20,.015,indigo)
 for(let j=0;j<5;j++)oval(-3.44+.065*sin(j*TAU/5),1.53+.065*cos(j*TAU/5),.716,.033,.032,.012,indigo)
 for(let j=0;j<4;j++)rod(V(-3.44,.58+.192*j,.71),V(-3.44,.58+.192*j,.72),.075,indigo,.075,4)
}
function lantern(){
 box(0,.048,0,.73,.096,.73,0x504842,.88)
 box(0,.406,0,.527,.62,.527,oak,.77)
 for(let j=0;j<7;j++)box(0,.158+j*.074,0,.543-j*.017,.042,.543-j*.017,dark)
 box(0,.728,0,.574,.09,.574,dark)
 box(0,.987,0,.428,.476,.428,0xffdd92,1.11)
 for(const a of [-1,1])for(const b of [-1,1]){
  rod(V(a*.216,.76,b*.216),V(a*.25,1.239,b*.25),.029,oak)
  box(0,.99,a*.231,.026,.46,.043,oak)
  box(a*.231,.99,0,.043,.46,.026,oak)
 }
 box(0,.978,0,.51,.035,.51,oak)
 roof(0,1.283,0,.371,.391,.232)
}
// Ring profiles follow the anatomy from the haunches through the narrow
// waist and ruff. Shared section normals keep the carved stone rounded.
function fox(){
 const jade=0x77888a,light=0xabbab3
 function sculpt(rings,col,forward=false){
  const n=24
  const rows=rings.map(([x,y,z,w,d])=>Array.from({length:n},(_,i)=>{
   const a=i*TAU/n
   return forward?V(x+w*cos(a),y+d*sin(a),z):V(x+w*cos(a),y,z+d*sin(a))
  }))
  const ink=rows.map((row,j)=>row.map((p,i)=>{
   const tangent=row[(i+1)%n].clone().sub(row[(i+n-1)%n])
   const axis=rows[Math.min(j+1,rows.length-1)][i].clone().sub(rows[Math.max(j-1,0)][i])
   const normal=axis.cross(tangent).normalize().multiplyScalar(forward?-1:1)
   p.axis=normal
   return shade(col,.81+.19*p.y)
  }))
  for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){
   const k=(i+1)%n,a=rows[j-1],b=rows[j],A=ink[j-1],B=ink[j]
   tri(a[i],a[k],b[k],A[i],A[k],B[k])
   tri(a[i],b[k],b[i],A[i],B[k],B[i])
  }
 }
 box(0,.023,-.02,.58,.046,.615,0x566665,.93)
 sculpt([[0,.056,-.06,.1,.18],[0,.12,-.097,.19,.197],[0,.23,-.087,.192,.206],
  [0,.34,-.058,.14,.184],[0,.45,-.021,.132,.183],[0,.516,.043,.141,.153],
  [0,.584,.081,.119,.123],[0,.652,.111,.085,.09],[0,.755,.115,.084,.083]],jade)
 for(const s of [-1,1]){
  sculpt([[s*.136,.053,-.065,.049,.063],[s*.14,.084,-.088,.08,.144],
   [s*.15,.181,-.085,.077,.145],[s*.148,.266,-.051,.069,.124],
   [s*.121,.337,-.023,.052,.084],[s*.09,.384,-.016,.01,.04]],jade)
  const x=s*.07
  sculpt([[x,.044,.168,.051,.08],[x,.075,.169,.052,.082],[x,.104,.139,.04,.049],
   [x,.164,.128,.03,.034],[x,.309,.119,.033,.04],[x,.416,.091,.051,.062],
   [x,.49,.071,.056,.076],[x,.537,.044,.035,.051]],jade)
  for(let j=-1;j<=1;j++)oval(x+j*.026,.065,.223,.015,.015,.026,light)
 }
 // The tail is a continuous rising curve tucked behind the right haunch.
 sculpt([[.104,.088,-.204,.032,.039],[.206,.113,-.214,.06,.067],[.252,.194,-.219,.074,.081],
  [.265,.285,-.228,.078,.096],[.231,.382,-.235,.067,.077],[.171,.476,-.23,.046,.046],
  [.134,.552,-.207,.022,.025],[.129,.616,-.189,.001,.001]],jade)
 sculpt([[0,.66,.13,.056,.091],[0,.713,.136,.1,.115],[0,.77,.111,.137,.134],
  [0,.829,.106,.119,.109],[0,.878,.108,.088,.082],[0,.898,.096,.004,.006]],light)
 sculpt([[0,.77,.175,.092,.077],[0,.758,.217,.067,.054],[0,.742,.275,.045,.033],
  [0,.746,.287,.026,.019]],light,true)
 oval(0,.755,.288,.025,.016,.012,0x3c4246)
 for(const s of [-1,1]){
  sculpt([[s*.069,.815,.081,.051,.061],[s*.08,.87,.086,.052,.047],
   [s*.102,.943,.081,.027,.027],[s*.117,1.018,.063,.002,.002]],light)
  tri(V(s*.058,.865,.138),V(s*.119,.87,.123),V(s*.113,.982,.086),C(0x75817e))
  rod(V(s*.089,.802,.209),V(s*.051,.785,.231),.004,0x2e3436,.009)
  rod(V(s*.04,.801,.221),V(s*.092,.827,.181),.012,0xe0d9bd,.004)
 }
 const necklace=t=>V(.129*cos(TAU*t),.618-.075*sin(TAU*t),.094+.136*sin(TAU*t))
 arc(necklace,36,.012,0xb13722)
 for(let i=0;i<20;i++)oval(...necklace(i/20),.018,.019,.019,i%3?0xc13b21:0xedbf82)
 oval(0,.507,.23,.024,.034,.018,brass)
}
const masonry=()=>choose([0x717e78,0x7c8176,0x8d8b7c,0x656e6b,0x778579,0x999684])
// The stair origin is the centre line. Back z=-2.35, front z=4.35 before paving.
function stairs(){
 function wall(a,b,y,z,h,d){
  const count=Math.ceil((b-a)/.56),rows=Math.ceil(h/.32)
  for(let j=0;j<rows;j++){
   let last=a
   for(let i=1;i<=count;i++){
    const x=i===count?b:a+(b-a)*(i+r(-.29,.29))/count
    box((last+x)/2,y+(j+.5)*h/rows,z+r(-.025,.025),x-last-.007,h/rows-.009,d,masonry(),.983)
    last=x
   }
  }
 }
 wall(-4.69,4.69,0,-.86,1.43,2.98)
 function cap(a,b,z,d,y){
  const n=Math.ceil((b-a)/.813),w=(b-a)/n
  for(let i=0;i<n;i++)box(a+w*(i+.5),y-.063,z,w-.007,.126,d,shade(masonry(),1.08))
 }
 cap(-4.73,4.73,-.854,3.05,1.55)
 wall(-4.75,-4.23,0,1.58,1.55,1.91)
 for(const s of [-1,1]){
  wall(s<0?-4.33:2.29,s<0?-2.29:4.33,0,1.09,1.428,.96)
  cap(s<0?-4.39:2.29,s<0?-2.29:4.39,1.09,1.01,1.55)
 }
 for(const [a,b] of [[-3.86,-1.48],[1.31,3.96]]){
  wall(a,b,0,2.436,.394,1.99);cap(a,b,2.46,2.07,.51)
 }
 cap(-2.25,1.39,2.955,1.02,.51)
 function flight(x,w,top,z,n,step,rise,spines){
  for(let j=0;j<n;j++){
   const y=top-j*rise,v=z+(j+.5)*step
   box(x,y*.5-.029,v,w,y-.058,step+.013,shade(masonry(),.78))
   const m=Math.ceil(w/1.19),d=w/m
   for(let k=0;k<m;k++){
    const u=x-w/2+(k+.5)*d
    box(u,y-.033,v,d-.005,.066,step+.023,shade(masonry(),r(1,1.25)))
    for(let l=0;l<5;l++){
     const u0=u+r(-.47,.47)*d
     rod(V(u0,y-.018,v+step/2+.013),V(u0+r(.018,.077),y-.017,v+step/2+.014),r(.007,.018),choose([0x777d45,0x6b7945,0x898f58]),.003,5)
    }
   }
  }
  for(const u of spines){
   const a=V(x+u,top+.051,z),b=V(x+u,top+.051-n*rise,z+n*step)
   const dx=V(.097,0,0),dy=V(0,-.145,0)
   const A=a.clone().sub(dx),B=a.clone().add(dx),D=b.clone().sub(dx),E=b.clone().add(dx)
   quad(A,B,E,D,C(0x929889),C(0x708584))
   for(const [u,v] of [[A,D],[B,E]])quad(u,v,v.clone().add(dy),u.clone().add(dy),C(0x52625e))
  }
 }
 flight(0,4.66,1.55,.659,8,.232,.13,[-2.27,-.986,.986,2.27])
 flight(-.09,2.85,.51,3.45,4,.225,.1275,[-1.39,1.39])
 // Broken paving follows the path as it turns out of the composition.
 // Finish with low, isolated stones that dissolve into the fringe.
 for(let j=0;j<6;j++){
  const z=4.45+.267*j
  for(let k=-2;k<=2;k++){
   if(j>3&&r()<.24)continue
   const x=-.09-.68*(z-4.32)**1.45+k*.506
   const top=.107-.009*j+r(-.014,.009)
   box(x,top-.051,z,.496,.102,.267,masonry(),.97)
  }
 }
}
const pieces={'shrine.gate':gate,'shrine.lantern':lantern,'shrine.fox':fox,'shrine.stairs':stairs}
export function shrinePiece(id){
 smooth=id==='shrine.fox'?[]:null
 pieces[id]()
 solids()
 const mesh=scene.children.at(-1),mat=mesh.material
 mesh.userData.solidOccluder=true
 mesh.geometry.computeVertexNormals()
 const normals=mesh.geometry.attributes.normal
 if(smooth){
  for(let i=0;i<smooth.length;i+=3){
   if(smooth[i]||smooth[i+1]||smooth[i+2])normals.setXYZ(i/3,smooth[i],smooth[i+1],smooth[i+2])
  }
  smooth=null
 }
 mesh.userData.draft.setAttribute('normal',normals)
 mat.vertexShader='varying vec3 surfaceAxis;\n'+mat.vertexShader.replace('void main(){',`
  void main(){
   surfaceAxis=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;`)
 mat.uniforms.frostLevel={value:0}
 // World-space patches cross the joins between stairs, framing and tiles.
 // The edges stay in place as the camera orbits.
 mat.fragmentShader=mat.fragmentShader.replace('void main(){',`
 varying vec3 surfaceAxis;
 uniform float frostLevel;
 float mottling(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 k=dot(i,vec2(13.53,47.31))+vec4(0.,13.53,47.31,60.84);
  vec4 a=fract(sin(k)*1457.14);
  return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
 }
 void main(){`).replace('gl_FragColor=vec4(illuminate(ink,world,0.,.68),1.);',`
 // Double-sided roof strips and boxes use both winding orders. Orient
 // their normals toward the visible side, including perspective views.
 vec3 axis=normalize(surfaceAxis);
 vec3 faceAxis=cross(dFdx(world),dFdy(world));
 if(dot(axis,faceAxis)<0.)axis=-axis;
 float facing=dot(axis,beam);
 vec2 fibre=vec2(world.x+world.z+.009*sin(world.y*11.+world.x),world.y+world.z*.37);
 float brush=mottling(fibre*vec2(48.,7.))+.5*mottling(fibre*vec2(52.,78.));
 float grain=.83+.066*floor(brush*4.);
 vec3 pigment=ink*grain;
 // Mottling controls snow coverage only. Light and occlusion are live.
 if(frostLevel>0.){
  vec2 p=vec2(world.x+world.y*.84,world.z-world.y*.39);
  float a=mottling(p*1.55)+.5*mottling(p*4.6)+.27*mottling(p*11.);
  float tile=smoothstep(.018,.056,ink.b-ink.r);
  float coverage=smoothstep(.27,.84,axis.y)*(.32+.68*smoothstep(.62,1.16,a));
  coverage*=${id==='shrine.stairs'?'1.':id==='shrine.fox'?'0.':'tile'};
  pigment=mix(pigment,vec3(.78,.87,.96)*grain,coverage*frostLevel);
 }
 vec3 tone=mix(vec3(.55,.66,.83),vec3(.96),smoothstep(-.42,.05,facing));
 tone=mix(tone,vec3(1.58,1.45,1.26),smoothstep(.25,.68,facing));
 vec3 lit=illuminate(pigment*tone,world+.032*axis,0.,facing);
 // Luminous paper retains its colour in shadow without lighting other objects.
 float paper=smoothstep(.89,.98,ink.r)*smoothstep(.59,.72,ink.g);
 gl_FragColor=vec4(mix(lit,ink,paper*.82),1.);`)
}
