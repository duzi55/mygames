import {dryBrush} from '../materials/fringe.js'
import {V,C,sin,cos,pow,sqrt,abs,exp,min,max,TAU,r,choose,sat,palette,tri,retain,sun,stem,heightAt,mineral} from '../materials/batches.js'
import {renderMarks,pigment,fir} from '../materials/brush.js'
let isolated=false
const moss=palette('203335 2d4738 42603a 56723d 738843 93a44f b5b764 d2c774 ebd686')
const jade=palette('193832 254737 365c3b 4c7142 64834c 88a355 9cb557 b4bd5a d3d977')
const soil=palette('403422 655133 816837 947842 b89854 d4b570')
const stone=palette('252d32 30373a 394343 4f554e 6e7060 8c8873 b2a388 cdb795 dfcba2')
const leaf=palette('8b2f18 b9471a dc6818 e98524 f7b435')

// A shallow channel meanders down a continuous slope. Its terminal strokes run onto bare paper.
export const mid=z=>-.27-.74*sin(1.3*z-.46)-.119*z-.18*sin(2.15*z-.3)
export const span=z=>.715+.065*z+.14*cos(z*1.32)+.064*sin(5*z)
export const waterY=z=>.026-.103*z-.251*Math.tanh((z+1.82)*2.8)-.12*Math.tanh((z-.56)*3.2)-.056*Math.tanh((z-2.82)*5)
const bank=(x,z)=>abs(x-mid(z))-span(z)
function reach(z,side){
 const q=(z+side*.14)/4.53
 const l=5.71*sqrt(max(0,1-q*q))+.158*sin(3.1*z+side*4)+.103*cos(5*z+side)+.037*cos(z*11)
 return max(0,l+side*.21*sin(1.6*z)+.23*side*z)
}
const campClearing=(x,z)=>isolated?0:exp(-.94*((x-.81)**2+(z-2.11)**2))+.57*exp(-.73*((x-2.3)**2+(z-1.12)**2))
function floor(x,z){
 const k=sat(bank(x,z)/.55)
 const hill=.31*exp(-.54*((x+3.3)**2+(z+.79)**2))+.24*exp(-.51*((x-3.47)**2+(z+1.66)**2))
 const ripple=.041*sin(3*x+z)+.031*cos(3*z-2*x)+.032*sin(6*x+z*3)
 const meadow=waterY(z)+.192+ripple+hill+.034*abs(x)
 const camp=isolated?0:sat((x-.10)*1.43)*sat((4.86-x)*1.53)*sat((z+1.36)*1.55)*sat(3.33-z)
 const level=meadow*(1-camp)+camp*(.215+ripple*.28)
 return (waterY(z)-.074)*(1-k)+level*k
}
// This sampler is evaluated during the camp build, while its stones and
// stream outline still belong to this scene. Keep the painted fringe clear.
export function campGrass(open){
 const mask=(x,z)=>{
  if(abs(z)>4.13||bank(x,z)<.44||sheltered({x,z}))return 0
  const [start,width]=edge(z,x>mid(z)?1:-1)
  const rim=width-abs(x-start)
  if(rim<.26||campClearing(x,z)>.26)return 0
  const dx=x-2.55,dz=z-.55
  const u=dx*.78999+dz*.61312,v=dz*.78999-dx*.61312
  if(abs(u)<1.55&&abs(v)<1.49||abs(u)<1.02&&v>1&&v<2.15)return 0
  if(stones.some(q=>((x-q.x)/(q.w+.14))**2+((z-q.z)/(q.d+.14))**2<1))return 0
  return sat((bank(x,z)-.44)*2.65)*sat((rim-.26)*2.7)*sat((.26-campClearing(x,z))*7)*open(x,z)
 }
 return {floorY:floor,mask,bounds:[-6,-4.2,6,4.2]}
}
function light(x,z){
 // Static pigment is confined to the roots. Shadows come from the moving sun.
 const shade=isolated?0:.33*exp(-1.64*((x+3.02)**2+(z+.61)**2))+.33*exp(-1.4*((x-2.95)**2+(z+1.76)**2))
 const t=.118*sin(1.76*x+sin(z*2.1))+.066*cos(2.54*z-.99*x)+.037*sin(5.23*x+4.1*z)
 return .636-shade+t-.016*x-.23*exp(-2.8*abs(bank(x,z)))
}
export const meadowGreen=l=>fir(l).lerp(moss(l),.49)
function grassColor(x,z,l){
 const soilMix=campClearing(x,z)
 return meadowGreen(l).lerp(soil(.53+.23*l),sat(soilMix*1.9))
}
function edge(z,side){
 const start=mid(z)+side*(span(z)-.103)
 const q=sat((4.31-abs(z))/.58)
 const w=max(0,reach(z,side)-side*start)*sqrt(q*(2-q))
 return [start,w]
}
function floorMesh(){
 for(const side of [-1,1]){
  let prev=[]
  for(let i=0;i<=146;i++){
   const z=-4.31+8.62*i/146
   const [inner,width]=edge(z,side)
   const line=[]
   for(let j=0;j<=44;j++){
    const x=inner+side*width*j/44
    const p=V(x,floor(x,z),z)
    const shade=light(x,z)+r(-.033,.033)
    const col=j<2?fir(.117):grassColor(x,z,shade-.056-.127*exp(-4.5*abs(bank(x,z))))
    if(!isolated){
     const u=.78999*(x-2.55)+.61312*(z-.55),v=.78999*(z-.55)-.61312*(x-2.55)
     const tent=sat((1.48-abs(u))/.33)*sat((1.42-abs(v))/.32)
     const rug=sat((.841-abs(u))/.217)*sat((1.93-v)/.21)*sat(v+.44)
     const pit=sat((.627-sqrt((x-.81)**2+(z-2.11)**2))/.216)
     col.lerp(C(0x422332),.68*max(tent,rug,pit))
    }
    line.push([p,col])
    if(i&&j){
     const [a,A]=line[j-1],[b,B]=prev[j-1],[d,D]=prev[j]
     tri(a,b,p,A,B,col);tri(b,d,p,B,D,col)
    }
   }
   prev=line
  }
 }
}
const stones=[]
export const streamStones=[]
const strokes=[[],[],[],[]]
export function dab(p,w,h,angle,col,tile=Math.floor(r(0,16))){
 if(heightAt(p)>0&&sheltered(p))return
 strokes[0].push(p.x,p.y,p.z)
 strokes[1].push(col.r,col.g,col.b)
 strokes[2].push(1,heightAt(p),0,0)
 strokes[3].push(w,h,angle,tile)
}
// The small river stones are broken slabs, with an offset crown, a chipped
// shoulder and a dark waterline. Keep the original seed allocation per stone
// so changing the detail here doesn't move the meadow, camp or large boulders.
function shard(x,y,z,w,h,d,cap,fire,relight){
 const large=w>.24
 const count=19+(large?190:54)+(fire?0:8*(large?112:13))
 const noise=Array.from({length:count},()=>r())
 let n=0
 const pick=(a=0,b=1)=>a+(b-a)*noise[(n++)%count]
 const outlines=[
  [[-1,-.28],[-.54,-.83],[.38,-.91],[.98,-.38],[.84,.44],[.25,.86],[-.73,.61]],
  [[-.93,-.55],[-.47,-.72],[.74,-.51],[1,.01],[.56,.65],[-.23,.81],[-1,.26]],
  [[-.96,.04],[-.6,-.87],[.21,-.9],[.94,-.38],[.75,.56],[.53,.82],[-.72,.66]],
  [[-.99,-.16],[-.77,-.52],[.13,-.86],[.66,-.47],[1,.41],[.62,.7],[-.49,.55]]
 ]
 const outline=outlines[Math.floor(pick(0,4))]
 const rot=pick(-.83,.84),cs=cos(rot),sn=sin(rot)
 const dx=pick(-.29,.19),dz=pick(-.29,.18)
 const incline=pick(-.23,.24),tilt=pick(-.15,.17),tone=pick(-.125,.065)
 const height=h*(fire?.78:pick(.72,.99))
 const wet=!fire&&bank(x,z)<.02
 const point=(u,v,t)=>{
  const p=V(x+w*(u*cs-v*sn),y+t*height,z+d*(u*sn+v*cs))
  if(wet)p.y+=(waterY(p.z)-waterY(z))*sat(.93-t)-h*.063
  return p
 }
 const base=[],rim=[],top=[],foot=[]
 const high=pick(.67,.86),bevel=pick(.54,.79)
 for(const [a,b] of outline){
  const u=a*pick(.9,1.09),v=b*pick(.88,1.1)
  const edge=pick(.15,.39)+u*incline*.54+v*tilt
  const k=bevel+pick(-.16,.11)
  const sx=u*k+dx,sz=v*k+dz
  foot.push(point(u*.78,v*.78,-.92))
  base.push(point(u,v,-.12+v*.066))
  rim.push(point(u*.97+dx*.28,v*.96+dz*.33,edge))
  top.push(point(sx,sz,high+sx*incline+sz*tilt+pick(-.04,.06)))
 }
 if(wet)streamStones.at(-1).edges=base.map((p,i)=>{
  const q=rim[i],f=sat((waterY(p.z)-p.y)/max(.005,q.y-p.y))
  return p.clone().lerp(q,f)
 })
 const heart=point(dx,dz,high+.078+incline*dx+tilt*dz)
 const cinder=palette('362331 442834 58322e 764139 98553d c67a4a e8a061')
 const tint=l=>fire?cinder(l):stone(l)
 const chips=[]
 function plane(a,b,c,level,variation){
  const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
  const light=level+(relight||fire?0:.255*normal.dot(sun))+tone+variation
  chips.push({a,b,c,normal,light,level})
 }
 for(let i=0;i<top.length;i++){
  const j=(i+1)%top.length
  const f=pick(-.055,.065)
  for(const [p,q,l] of [[foot,base,.081],[base,rim,.205],[rim,top,.385]]){
   plane(p[i],q[i],p[j],l,f)
   plane(p[j],q[i],q[j],l,f)
  }
  plane(top[i],heart,top[j],.566,f*.52)
 }
 // Share some light across adjacent faces, leaving only the dominant cuts crisp.
 const values=new Map()
 for(const {a,b,c,light} of chips)for(const v of [a,b,c]){
  if(!values.has(v))values.set(v,[])
  values.get(v).push(light)
 }
 for(const [v,samples] of values)values.set(v,samples.reduce((a,b)=>a+b)/samples.length)
 for(const {a,b,c,light} of chips){
  const paint=v=>tint(.42*light+.58*values.get(v))
  tri(a,b,c,paint(a),paint(b),paint(c))
 }
 const visible=chips.filter(f=>f.level>.30)
 // Lay families of short, broken marks directly on the facets. Their position
 // and brush direction follow the stone even when the camera moves.
 const mossy=!fire&&(cap||bank(x,z)>-.02)
 for(let group=0;group<(fire?5:13);group++){
  const {a,b,c,normal,light}=visible[Math.floor(pick(0,visible.length))]
  const q=pick(.16,.78)
  const pigment=mossy&&group<4&&normal.y>.48?fir(light-.095):tint(light+pick(-.14,.155))
  const spot=a.clone().lerp(c,.42).lerp(b,.42)
  if(!fire){
   const patch=(mossy||w>.18)&&normal.y>.49&&group<6
   const width=w*pick(.24,.61)
   for(let k=0;k<4;k++){
    const p=spot.clone().lerp(k%2?b:c,pick(.02,.46)).addScaledVector(normal,.003)
    dab(p,width*pick(.69,1.19),width*pick(.28,.54),pick(-.31,.35),
     patch?fir(light+pick(-.14,.003)):tint(light+pick(-.085,.116)),Math.floor(pick(0,16)))
   }
  }
  const edge=c.clone().sub(a)
  const across=b.clone().sub(a)
  for(let k=0;k<4;k++){
   const u=pick(.11,.74)*(1-q*.74),v=q*pick(.4,.84)
   const point=(du,dv)=>a.clone().addScaledVector(edge,u+du).addScaledVector(across,v+dv).addScaledVector(normal,.0018+k*.00035)
   const len=min(pick(.055,.23),u,.99-u-v)
   if(len<.024)continue
   const A=point(-len,0),B=point(-len*.52,-.054),D=point(len,-.019),E=point(len*.34,.04)
   tri(A,B,D,pigment);tri(D,E,A,pigment)
  }
 }
}

// Work on a rounded shape, then take broad cuts from selected sides.
// Keep river contact positions for the current and foam.
function rock(x,y,z,w,h,d,cap=false,fire=false,relight=false,exposeSurface=false){
 if(w>.176&&!fire)stones.push({x,z,w,d})
 if(!fire&&bank(x,z)<w)streamStones.push({x,z,w,d})
 if(w<.30&&!exposeSurface)return shard(x,y,z,w,h,d,cap,fire,relight)
 mineral(true)
 const lon=19,lat=9
 const a=r(0,TAU),lean=r(-.19,.27),skew=r(-.14,.14),sunny=r(-.09,.07)
 const planes=[]
 for(let i=0;i<5;i++){
  const t=a+i*TAU/5+r(-.25,.25)
  planes.push([V(cos(t),r(.04,.78),sin(t)).normalize(),r(.66,.94)])
 }
 planes.push([V(lean,1,skew).normalize(),r(.61,.85)])
 const origin=V(x,y-h*.82,z)
 function sample(theta,el){
  const original=V(cos(theta)*cos(el),sin(el),sin(theta)*cos(el))
  const n=original.clone()
  const v=n.clone().multiplyScalar(1+.07*sin(theta*3+a)*cos(el)+.043*cos(el*4+theta*2)*cos(el))
  for(const [normal,level] of planes){
   const over=v.dot(normal)-level
   if(over>0)v.addScaledVector(normal,-over)
   n.lerp(normal,sat(.64+over*5.2))
  }
  const p=V(x+w*(v.x+.17*v.y),y+h*v.y,z+d*(v.z-.08*v.y))
  const normal=n.normalize()
  const incidence=relight?.15:normal.dot(sun)
  const value=.28+.39*incidence+.261*v.y+sunny
  const mossy=cap&&v.y>.49+.175*cos(5*theta)+.17*sin(8*v.x-3*v.z)-.15*v.x
  const col=mossy?pigment(fir,value-.14):pigment(stone,value)
  if(fire)col.lerp(C(0xe37725),.41)
  return {p,col,normal,mossy}
 }
 let last=[]
 for(let i=0;i<=lat;i++){
  const line=[]
  for(let j=0;j<lon;j++)line.push(sample(TAU*j/lon,-.14+1.711*i/lat))
  if(i>0)for(let j=0;j<lon;j++){
   const k=(j+1)%lon,A=last[j],B=last[k],D=line[j],E=line[k]
   // Shared vertex colors prevent the columns of latitude cells from showing.
   if(i===1)tri(A.p,B.p,origin,A.col,B.col,stone(.12))
   tri(A.p,B.p,D.p,A.col,B.col,D.col)
   tri(D.p,E.p,B.p,D.col,E.col,B.col)
  }
  last=line
 }
 mineral(false)
 for(let i=0;i<(exposeSurface?0:112);i++){
  const {p,col,normal,mossy}=sample(r(0,TAU),r(.045,1.51))
  const width=w*r(.084,.34)
  const brushColor=col.multiplyScalar(r(.87,1.10))
  dab(p.addScaledVector(normal,.005),width,width*r(.26,mossy?.89:.59),r(-.26,.27),brushColor)
 }
 if(exposeSurface)return sample
}
export function stonesForFire(){
 for(let j=0;j<10;j++){
  const a=j*TAU/10
  rock(.81+.397*cos(a),.201,2.11+.35*sin(a),r(.119,.18),r(.105,.192),.147,false,true)
 }
}
function geology(){
 // Leave the inner bank clear on long bends and collect stones at the outside.
 const outcrops=[[-4.16,.23,.68,.46],[-3.52,.49,.37,.245],[-2.84,2.38,.42,.27],
  [-1.72,-1.78,.63,.63],[-1.27,-2.04,.42,.4],[.82,-2.41,.67,.51],
  [4.15,1.53,.52,.42],[4.59,1.36,.32,.25],[3.87,1.76,.32,.16],
  [-2.44,.83,.41,.22],[.31,3.48,.32,.15],[1.34,-1.38,.39,.26]]
 for(const [x,z,w,h] of outcrops){
  if(bank(x,z)<.06)continue
  rock(x,floor(x,z)-.045,z,w,h,w*r(.6,.94),true)
  for(let i=0;i<3;i++){
   const u=x+r(-1,1)*w,v=z+r(.34,.95)*w
   const scale=r(.12,.37)*w
   rock(u,floor(u,v)-.027,v,scale,scale*.53,scale*.75)
  }
 }
 for(let [z,f,k] of [[-3.24,-.86,.20],[-2.61,-.92,.32],[-2.12,.90,.33],[-1.80,.89,.153],[-1.81,-.75,.27],[-1.61,-.53,.13],[-1.3,-.88,.20],[-.72,.87,.34],[-.63,.52,.17],[-.42,.9,.14],[.14,-.94,.32],[.51,-.9,.23],[.64,-.61,.12],[.82,.97,.245],[1.57,-.52,.24],[1.66,-.28,.092],[2.44,.86,.36],[2.33,.53,.118],[2.91,.96,.17],[3.5,-.88,.18],[3.58,-.74,.12]]){
  rock(mid(z)+f*span(z),waterY(z)-k*.055,z,k,k*r(.45,.98),k*r(.65,.92),abs(f)>.9)
 }
}
// Match the rotated canvas and the narrow patch of ground covered by the rug.
function sheltered(p){
 if(isolated||p.x<.18||p.x>4.8)return false
 const dx=p.x-2.55,dz=p.z-.55
 const u=dx*.78999+dz*.61312,v=dz*.78999-dx*.61312
 return (abs(u)<1.34&&abs(v)<1.285)||(abs(u)<.851&&v>1&&v<1.94)
}
function openGround(p,gap){
 const side=p.x>mid(p.z)?1:-1,[start,width]=edge(p.z,side)
 return abs(p.z)<4.25&&abs(p.x-start)+gap<width&&!sheltered(p)
}
function tuft(p,l,h,dense=false){
 if(!openGround(p,.142))return
 stem(p.y)
 const phase=1.06+.59*sin(p.x*1.71+p.z*.77)+.43*cos(p.z*2.1)
 const count=dense?11:6
 const base=grassColor(p.x,p.z,l-.055)
 const t=V(cos(phase),0,sin(phase))
 const acrossBlade=V(-t.z,0,t.x)
 const tilt=.29+.22*sin(p.x*2.45-p.z)
 for(let i=0;i<count;i++){
  const f=i/count-.5
  const root=p.clone().addScaledVector(acrossBlade,h*f*1.04).addScaledVector(t,r(-.26,.27)*h)
  if(sheltered(root))continue
  const height=h*r(.63,1.15)*(1-.77*abs(f))
  const blade=root.clone().addScaledVector(t,tilt*height).addScaledVector(acrossBlade,f*h*.59)
  blade.y+=height
  if(sheltered(blade))continue
  const glow=l+r(.056,.172)-f*.066
  const c=pigment(fir,glow)
  if(i%3===0){
   const center=root.clone().lerp(blade,.51)
   dab(center,h*.57,height*.38,r(.36,1.2),pigment(fir,glow-.063))
  }
  retain(i<3)
  const joint=root.clone().lerp(blade,.56).addScaledVector(t,-.12*h)
  const d=acrossBlade.clone().multiplyScalar(h*r(.053,.102))
  const A=joint.clone().add(d),B=joint.clone().sub(d)
  const color=base.clone().lerp(c,.55)
  tri(root,A,B,base,color,color)
  tri(A,B,blade,color,color,c)
 }
 retain(true)
 stem()
}
const gold=[0xff9f18,0xffcf36,0xffad26],purple=[0x9275ba,0xb29bc9,0xe6d4ed,0x7261a2]
function flower(p,l,h,theme,solo=false){
 if(!solo&&!openGround(p,.268))return
 stem(p.y)
 const d=V(r(-.14,.14),h,r(-.13,.14)),top=p.clone().add(d)
 if(sheltered(top)){stem();return}
 tri(p,p.clone().add(V(.019,0,.015)),top,moss(l-.14),moss(l-.13),moss(l+.28))
 const tint=C(choose(theme))
 const count=theme.length===4?6:1
 for(let i=0;i<count;i++){
  const s=h*(count>1?.117*(1-i*.092):.204)*r(.78,1.17)
  const point=top.clone().addScaledVector(d,-.071*i)
  if(count===1)dab(point,s*1.75,s*1.07,r(-.32,.32),tint)
  for(let j=0;j<5;j++){
   const a=j*TAU/5+i*3
   const tip=point.clone().add(V(cos(a)*s,s*r(.31,.88),sin(a)*s))
   const v=V(-sin(a)*s*.48,0,cos(a)*s*.48)
   tri(point,tip.clone().add(v),tip.clone().sub(v),C(0xffad28),tint,tint.clone().multiplyScalar(r(.64,1.14)))
  }
  if(count===1)tri(point.clone().sub(V(s*.33,0,0)),point.clone().add(V(.01,s*.62,.01)),point.clone().add(V(s*.33,0,s*.12)),C(0xffba30))
 }
 stem()
}
// Root each clump inside the meadow. Overlapping rounded leaves soften the
// silhouette without sending detached brush quads out into the blank paper.
function border(){
 for(const side of [-1,1]){
  for(let i=0;i<420;i++){
   const z=-4.26+(i+.5)*8.52/420
   const [start,width]=edge(z,side)
   if(width<.12)continue
   const x=start+side*(width-r(.026,.146))
   const y=floor(x,z)
   const value=light(x,z)+.052*cos(16*z)+r(-.056,.06)
   const size=(.091+.026*sin(8*z+side)+.024*sin(17*z))*sat(width*2.7)
   const root=V(x,y-.026,z)
   const base=grassColor(x,z,value-.056)
   stem(root.y)
   for(let j=0;j<5;j++){
    const a=j*.66-1.28+r(-.2,.2),len=size*r(.63,1.26)
    const dir=V(side*cos(a),0,sin(a)),normal=V(-dir.z,0,dir.x)
    const tip=root.clone().addScaledVector(dir,len)
    tip.y+=len*r(.36,.78)+.018
    const col=fir(value+r(-.024,.13))
    const broad=len*r(.39,.64)
    let A=root,B=root
    for(let k=1;k<=4;k++){
     const f=[0,.33,.68,.918,1][k],mid=root.clone().lerp(tip,f)
     mid.y+=len*.145*sin(f*Math.PI)
     const span=k===4?0:broad*sqrt(1-(2*f-1)**2)
     const D=mid.clone().addScaledVector(normal,span),E=mid.clone().addScaledVector(normal,-span)
     if(k>1)tri(A,B,D,base.clone().lerp(col,f-.25),col,col)
     if(k<4)tri(B,D,E,base.clone().lerp(col,f-.25),col,col)
     A=D;B=E
    }
   }
   stem()
  }
 }
}
function reeds(p,h,l){
 if(!openGround(p,.27))return
 stem(p.y-.017)
 const count=6+Math.floor(r(0,5)),slant=.26+.31*sin(p.z*2.07+p.x*.65)
 const rootColor=fir(l-.12)
 const golden=r()<.26
 for(let j=0;j<count;j++){
  const u=j/count-.5
  const v=r(-.55,.55)
  const H=h*(1-abs(u)*.54)*r(.58,1.18)
  const start=p.clone().add(V(h*.51*u,-.017,h*v*.25))
  const tip=start.clone().add(V(H*(slant+u*.82),H,v*H))
  const center=start.clone().lerp(tip,.49).add(V(-u*h*.11,H*.135,-v*H*.16))
  const across=V(v,.02,.44+u*.27).normalize().multiplyScalar(r(.011,.026))
  const shoulders=V(.84,.05,-v*.44).normalize().multiplyScalar(r(.009,.022))
  const mid=fir(l+.043),tint=golden?moss(l+.23):fir(l+.197)
  for(const wing of [across,shoulders]){
   const A=center.clone().add(wing),B=center.clone().sub(wing)
   tri(start,A,B,rootColor,mid,mid)
   tri(A,B,tip,mid,mid,tint)
  }
  if(golden&&j%4===0)dab(tip,.108,.037,1.14-u*.69,moss(l+.236))
 }
 stem()
}
function meadow(){
 for(let i=0;i<3610;i++){
  const x=r(-6.2,6.2),z=r(-4.27,4.27)
  const side=x>mid(z)?1:-1,[start,width]=edge(z,side)
  if(bank(x,z)<.13||abs(x-start)>width-.166||campClearing(x,z)>.61)continue
  if(sheltered({x,z}))continue
  if(stones.some(q=>((x-q.x)/q.w)**2+((z-q.z)/q.d)**2<.72))continue
  const p=V(x,floor(x,z)-.043,z),l=light(x,z)+r(-.035,.026)
  if(i%13===1&&x<.2&&!isolated&&abs(x-start)<width-.54){
   const u=V(r(-.13,.13),.032,r(-.11,.11)),v=V(-u.z*.51,0,u.x*.51),c=leaf(r())
   p.y+=.14;tri(p.clone().add(u),p.clone().sub(u),p.clone().add(v),c)
   tri(p.clone().add(u),p.clone().sub(u),p.clone().sub(v),c.clone().multiplyScalar(.74))
  }
  const patch=sin(2.47*x+sin(z*4.62))*.44+cos(z*3.87+x)*.34+.16*sin(8*x+z*5)
  if(patch<-.42&&r()<.31)continue
  const h=(.175+.077*patch)*r(.76,1.38)
  const level=Math.round(l*9)/9
  if(!openGround(p,.16))continue
  stem(p.y)
  dab(p.clone().add(V(0,.077,0)),r(.144,.285),r(.059,.112),r(-.35,.16),fir(level+r(-.033,.036)))
  tuft(p,level,h*(patch>.44?1.45:1),patch>.44)
 }
 // Silhouette accents in small wind-aligned groups. Open ground stays quiet.
 for(let [x,z] of [[-4.66,-.11],[-4.26,.89],[-2.2,1.66],[-3.85,1.54],[-1.49,2.97],[-1.88,-1.26],[-.62,-2.54],[.38,-1.17],[.91,-.38],[3.25,2.52],[4.52,1.38],[4.98,.42],[.43,3.59],[-2.73,-2.73],[3.51,-2.19],[1.17,-3.4],[-3.64,-1.71]]){
  for(let i=0;i<9;i++){
   const u=x+r(-.36,.36),v=z+r(-.25,.25)
   if(bank(u,v)<.18||stones.some(q=>((u-q.x)/q.w)**2+((v-q.z)/q.d)**2<.77))continue
   reeds(V(u,floor(u,v),v),r(.22,.51),light(u,v))
  }
 }
 const white=[0xfff5c6,0xfffbdf,0xffdd96],red=[0xff693b,0xf94f2f,0xff9f65]
 for(const [x,z,pal] of [[-4.93,1.25,gold],[-4,1.66,white],[-3.4,1.43,purple],[-2.83,2.64,gold],[-2.15,2.91,white],[-3.18,.36,red],[-2.01,1,white],[-1.82,3.6,purple],[.63,3.39,white],[1.75,3.28,gold],[3.15,2.47,purple],[3.88,1.52,gold],[4.63,.92,white],[.76,.37,red],[-4.85,-.37,purple],[-2.1,-1,gold],[4.93,-1.5,gold],[-3.31,-2.08,white],[2.55,-2.89,purple],[.86,-3.64,white],[-.86,-3.52,red]]){
  for(let k=0;k<15;k++){
   const a=r(0,TAU),s=r(0,.59),u=x+cos(a)*s,v=z+sin(a)*s
   const [a0,b0]=edge(v,u>mid(v)?1:-1)
   if(abs(u-a0)>b0-.22||bank(u,v)<.14)continue
   flower(V(u,floor(u,v)-.02,v),light(u,v),r(.218,.45)*(pal===purple?1.46:1),pal)
  }
 }
}
export function land(study){
 isolated=study;stones.length=streamStones.length=0
 floorMesh();geology();meadow();border()
}
// Short fans follow the slope. Narrow leaf tips overlap the broken waterline.
function bankGrass(){
 for(const side of [-1,1])for(let i=0;i<232;i++){
  const z0=-4.09+8.18*(i+r())/232
  const [,width]=edge(z0,side)
  const band=r(.044,.94)
  if(band>width-.1)continue
  const x0=mid(z0)+side*(span(z0)+band)
  const patch=.5+.24*sin(5.3*z0+side*1.6)+.19*cos(8*x0-3*z0)+.12*sin(z0*16)
  const shade=light(x0,z0)-.08+.092*sin(z0*13+side*3)+r(-.052,.052)
  const H=r(.071,.164)+.135*patch
  const lean=-side*r(.25,.69)
  if(stones.some(a=>((x0-a.x)/a.w)**2+((z0-a.z)/a.d)**2<.57))continue
  for(let j=0;j<10;j++){
   const z=z0+r(-.086,.086)
   const x=x0+r(-.098,.098)
   if(bank(x,z)<.014||!openGround({x,z},.152))continue
   const y=floor(x,z)-.025
   const h=H*r(.46,1.14)
   const fan=j/9-.5
   const dx=(lean+fan*1.12+r(-.14,.14))*h,dz=h*r(-.62,.58)
   const w=r(.008,.025)
   const a=r(-1,1)
   const across=V(w*cos(a),.002,w*sin(a))
   const root=V(x,y,z)
   const tip=V(x+dx,y+h,z+dz)
   const bend=V(x+dx*.29,y+h*.57,z+dz*.32)
   const l=shade+r(-.09,.115)
   const dark=fir(l-.18),body=fir(l+.015)
   const bright=j===8&&patch>.41?moss(l+.30):fir(l+.157)
   const A=bend.clone().add(across),B=bend.clone().sub(across)
   if(sheltered(tip)||sheltered(bend))continue
   stem(y)
   retain(j%2===0)
   tri(root,A,B,dark,body,body)
   tri(A,B,tip,body,body,bright)
  }
 }
 retain(true);stem()
 // Stagger shorter fans between the taller clumps, following the bank.
 for(const side of [-1,1])for(let j=0;j<165;j++){
  for(let row=0;row<5;row++){
   const z=-4.04+(j+r())*.049
   const x=mid(z)+side*(span(z)+[.066,.33,.80,1.09,1.36][row]+r(-.06,.08))
   if(bank(x,z)>edge(z,side)[1]-.25||campClearing(x,z)>.53)continue
   if(stones.some(a=>((x-a.x)/a.w)**2+((z-a.z)/a.d)**2<.78))continue
   const h=r(.09,.19)*(.83+.21*cos(7.1*x+z*8.4))
   tuft(V(x,floor(x,z)-.017,z),light(x,z)+r(-.12,.045),h,false)
  }
 }
 for(const {x,z,w,d} of stones){
  if(w<.27||bank(x,z)<-.09)continue
  for(let j=0;j<27;j++){
   const t=TAU*j/27
   const u=x+cos(t)*w*r(.79,1.18),v=z+sin(t)*d*r(.86,1.19)
   if(bank(u,v)<.03)continue
   const y=floor(u,v)-.029
   tuft(V(u,y,v),light(u,v)-.095,r(.119,.241),false)
  }
 }
}
export function finishStrokes(brush){
 bankGrass()
 const fade=dryBrush(brush,.74)
 for(const side of [-1,1]){
  fade.rim(f=>{
   const z=side*4.31*sin(Math.PI*(f-.5))
   const [start,width]=edge(z,side),x=start+side*width
   return V(x,floor(x,z),z)
  },(x,z)=>bank(x,z)<.046?null:grassColor(x,z,light(x,z)+.013))
 }
 fade.finish()

 flush(brush)
}
function flush(brush){
 if(strokes[0].length)renderMarks(...strokes,brush)
 for(const channel of strokes)channel.length=0
}
// A specimen can be generated between complete batches without modifying
// the list of stream stones used for foam in the full campsite.
export function sampleLand(brush,draw){
 const old=isolated,ns=stones.length,nr=streamStones.length
 isolated=true
 try{
  draw({rock,flower:(p,l,h,spike)=>flower(p,l,h,spike?purple:gold,true)})
  flush(brush)
 }finally{
  isolated=old;stones.length=ns;streamStones.length=nr
  for(const channel of strokes)channel.length=0
 }
}
