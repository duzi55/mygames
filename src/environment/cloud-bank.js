import * as T from 'three'
import {V,r,resetSeed,TAU,scene} from '../materials/batches.js'
import {cloudWeather} from './cloud-weather.js'
import {cloudPaint} from '../materials/cloud-paint.js'

// Updrafts rise from the same condensation level. In a deep bank their
// crowns remain distinct above overlapping shoulders and a lower roll.
function thermals(cells,billow,shallow){
 const side=r()<.5?-1:1,lean=side*r(-.21,.16)
 const summit=side*r(-1.58,-.62)
 const height=(shallow?r(1.05,1.73):r(2.91,3.65))*(.38+.62*billow)
 function tower(x,z,radius,h,roll){
  const rise=Math.max(h,.29)
  const n=Math.max(2,Math.ceil(rise/(radius*.63)))
  for(let k=0;k<=n;k++){
   const v=k/n
   const scale=radius*(.94-.22*v+.27*Math.sin(v*5+roll))*r(.84,1.08)
   const ry=Math.min(.55*h,scale*r(.79,1.2))
   const y=.16+v*(rise-.16-ry)
   const px=x+lean*y+Math.sin(roll+v*5)*radius*.27+r(-.14,.14)
   const pz=z+r(-.27,.27)*scale
   cells.push([px,y,pz,scale,ry,scale*r(.88,1.23)])
   const t=r(0,TAU),w=scale*r(.27,.68)
   cells.push([px+scale*.85*Math.cos(t),y+.35*ry,pz+scale*.85*Math.sin(t),w,Math.min(w,ry),w])
  }
 }
 const width=r(.91,1.09)
 cells.push([summit,.19,0,1.49,.258,.69])
 tower(summit,r(-.29,.14),width,height,r(-1.3,2.3))
 const crest=cells[cells.length-2]
 tower(summit+side*1.04,r(-.63,.32),r(.52,.82),height*r(.41,.84),r(-2,3))
 tower(summit-side*.93,r(-.21,.55),r(.41,.73),height*r(.22,.66),r(0,TAU))
 // Separate peaks. The shallower fair-weather variant keeps open gaps.
 const next=side*(shallow?Math.max(r(2.24,3.15),3.34-Math.abs(summit)):r(2.02,2.84))
 const h=height*(shallow?r(.26,.75):r(.56,.94))
 tower(next,r(-.81,.26),shallow?r(.42,.79):r(.65,.95),h,r(0,TAU))
 if(r()<.62)tower(next+side*.82,r(-.45,.28),r(.31,.66),h*r(.25,.89),r(0,TAU))
 // Short, torn filaments lead or trail different towers.
 for(let i=0,n=r(3,8);i<n;i++){
  const x=r()<.47?r(-4.27,-3.05):r(2.17,4.28)
  const d=r(.05,.17)
  cells.push([side*x,r(-.05,.46),r(-.52,.96),r(.12,.64),d,d*1.42])
 }
 for(let i=0;i<7;i++){
  const x=r(-1.58,1.48),a=r(.16,.61)
  cells.push([summit+side*x,r(.03,.48),r(.45,1.04),a*r(.57,1.76),a*r(.34,.87),a])
 }
 // Stretch low, wind-torn tails out from the foot of each riser.
 for(const [x,z] of [[next,.19],[summit,-.27]]){
  const along=Math.sign(x)
  for(let j=0;j<4;j++){
   const a=r(.31,.87),b=r(.077,.22),t=r(.36,1.26)
   cells.push([x+along*t,r(.016,.27),z+r(-.41,.53),a,b,b*1.6])
  }
 }
 if(!shallow){
  const [x,y,z,a,b]=crest
  cells.push([x+side*.39*a,y+.67*b,z+.21*a,.51*a,.64*b,.52*a])
  // Where the head spreads it rolls over a new flank.
  if(a>.68){
   cells.push([x-side*.58*a,y-b*.7,z-.11*a,.87*a,1.12*b,.72*a])
   cells.push([x+side*.07*a,y+.85*b,z-.27*a,.56*a,.47*b,.61*a])
  }
 }
 // Distant shoulders show through the opening between the heads. A second
 // staggered row rolls across them on the near side. Both occupy the same
 // density field as the rising columns, including in the sunward trace.
 if(shallow)return
 const reach=Math.abs(next-summit),saddle=height*r(.28,.46)
 const n=Math.ceil(reach/.68)
 for(let i=0;i<=n;i++){
  const u=i/n,x=summit+(next-summit)*u
  const ridge=saddle*(.72+.30*Math.cos(6*u))*r(.87,1.28)
  const a=r(.54,.99)
  cells.push([x,ridge*.32,r(-1.08,-.54),a,ridge*.68,a*r(.71,1.13)])
  const b=r(.29,.7)
  cells.push([x+side*r(-.21,.35),r(.14,.45),r(.49,1.09),r(.56,1.13),b,b*1.15])
 }
 const x=summit+(next-summit)*r(.33,.61)
 tower(x,r(.16,.64),r(.37,.59),height*r(.28,.54),r(0,TAU))
}

// A broad, wind-leaning bank. The higher, receding heads overlap a nearer
// row of lower curls. Their direction is independent of the solar azimuth.
function broadBank(cells,billow){
 const crest=r(-1.21,1.21),lean=r(.08,.21),count=Math.floor(r(5,8))
 const height=(.38+.62*billow)*r(2.93,3.44)
 const dome=x=>height*(.45+.55*Math.exp(-(((x-crest)/2.23)**2)))
 for(let i=0;i<count;i++){
  const x=-3.22+6.44*i/(count-1)+r(-.23,.23)
  const top=dome(x)*r(.86,1.1),z=r(-.82,.04),a=r(.75,1.12)
  for(let j=0;j<3;j++){
   const b=r(.67,.96)*a,y=.19+j*.5*Math.max(.15,top-b-.19)
   cells.push([x+lean*y+r(-.14,.14),y,z+r(-.18,.18),a*r(.91,1.23),b,a*r(.8,1.29)])
  }
 }
 for(let i=0;i<10;i++){
  const x=-3.57+.77*i+r(-.36,.36),z=r(.32,1.09)
  const top=dome(x)*r(.325,.87),a=r(.413,1.08)
  cells.push([x,.18+.17*a,z,a*1.26,r(.32,.72),a])
  const b=Math.min(top*.5,a*r(.52,.92))
  cells.push([x+r(-.15,.52),top-b,z+r(-.33,.19),a*1.16,b,a*r(.64,1.21)])
 }
 for(let i=0;i<9;i++){
  const x=r(-3.95,3.86),a=r(.12,.448)
  cells.push([x,dome(x)*r(.51,1.03),r(.14,.91),a*1.3,a,a])
 }
}

function formation(form,billow){
 const cells=[]
 if(form==='cirrus'){
  // Long filaments bend together, but have separate hooks and torn tips.
  const count=Math.floor(r(4,8)),curl=r(.42,.95)*billow
  for(let i=0;i<count;i++){
   const tail=r(-3.92,-.48),tip=r(.57,3.66)
   const y=.19*i+r(-.06,.07),z=r(-.73,.71),h=curl*r(.48,1.51)
   for(let j=0;j<18;j++){
    const u=j/17,t=.025+Math.sin(u*2.78)*.045
    cells.push([tail+(tip-tail)*u,y+h*u**2.6,z+.28*u,.26+.09*u,t*r(.54,1.23),t*2.2])
   }
  }
  return cells
 }else if(form==='fractus'){
  // Disjoint moisture pockets pulled into small scudding ribbons.
  const count=Math.floor(r(7,12))
  for(let i=0;i<count;i++){
   const x=(i/(count-1)-.5)*6.85+r(-.24,.24)
   const y=r(-.24,1.05)*billow,z=r(-.69,.72),rad=r(.12,.42)
   for(let j=0;j<4;j++){
    cells.push([x+r(-.23,.23),y+r(-.1,.1),z+r(-.2,.2),rad*r(.57,1.92),rad*r(.34,.83),rad])
   }
  }
 }else if(form==='stratus'){
  const count=Math.floor(r(11,18))
  for(let i=0;i<count;i++){
   const u=2*i/(count-1)-1,x=u*3.59+r(-.16,.16)
   const h=.12+(.78-.4*u*u)*r(.1,.6)*billow
   cells.push([x,.16+.68*h+r(-.06,.035),r(-.4,.07),r(.34,.81),h,r(.28,.56)])
  }
  for(let i=0;i<6;i++)cells.push([r(-2.8,2.8),r(-.08,.12),r(.23,.51),r(.68,1.9),r(.045,.122),r(.12,.36)])
 }else if(form==='swept')broadBank(cells,billow)
 else thermals(cells,billow,form==='fair')
 // Nested tufts break the profile at different scales and create hollows.
 const count=cells.length
 for(let i=0;i<count;i++){
  const [x,y,z,a,b,c]=cells[i]
  if(b<.14)continue
  for(let j=0;j<(form==='cumulus'?7:4);j++){
   const t=r(0,TAU),s=r(-.32,.97),k=Math.sqrt(1-s*s)*r(.81,1.07)
   const radius=Math.min(a,b,c)*r(.25,.57)
   cells.push([x+Math.cos(t)*a*k,y+b*s,z+Math.sin(t)*c*k,
    radius*r(.75,1.36),radius*r(.8,1.24),radius*r(.81,1.25)])
  }
 }
 return cells
}

function noiseField(){
 const samples=Float32Array.from({length:32768},()=>r(-1,1))
 const fade=t=>t*t*(3-2*t)
 function row(i,x){
  return samples[i&32767]*(1-x)+samples[(i+1)&32767]*x
 }
 return (x,y,z)=>{
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),i=a+149*b+2017*c
  const u=fade(x-a),v=fade(y-b),w=fade(z-c)
  return (row(i,u)*(1-v)+row(i+149,u)*v)*(1-w)+(row(i+2017,u)*(1-v)+row(i+2166,u)*v)*w
 }
}

// Signed distances in object space. Only the density volume and the surface
// marks survive construction. Neither knows anything about the current sun.
function volume(cells,flat,feather,broad){
 const pitch=flat?.041:.052,lo=V(Infinity,Infinity,Infinity),hi=lo.clone().negate()
 for(const [x,y,z,a,b,c] of cells){
  lo.min(V(x-a,y-b,z-c));hi.max(V(x+a,y+b,z+c))
 }
 lo.addScalar(-6*pitch)
 const dims=hi.sub(lo).divideScalar(pitch).ceil().addScalar(7)
 const {x:w,y:h,z:d}=dims,plane=w*h
 const field=new Float32Array(plane*d).fill(-.55)
 for(const [x,y,z,a,b,c] of cells){
  const blend=Math.min(.125,.27*b),rad=Math.min(a,b,c)*.5
  const range=(u,m,n,size)=>[Math.max(0,Math.floor((u-m-n-.18)/pitch)),Math.min(size-1,Math.ceil((u-m+n+.18)/pitch))]
  const [x0,x1]=range(x,lo.x,a,w),[y0,y1]=range(y,lo.y,b,h),[z0,z1]=range(z,lo.z,c,d)
  for(let k=z0;k<=z1;k++)for(let j=y0;j<=y1;j++){
   const slice=1-((lo.z+k*pitch-z)/c)**2-((lo.y+j*pitch-y)/b)**2
   let slot=k*plane+j*w+x0
   for(let i=x0;i<=x1;i++,slot++){
    const value=rad*(slice-((lo.x+i*pitch-x)/a)**2)
    const old=field[slot],weight=Math.max(0,blend-Math.abs(old-value))
    field[slot]=Math.max(old,value)+.25*weight*weight/blend
   }
  }
 }
 const noise=noiseField()
 const fog=new Uint8Array(field.length*2)
 const size=feather?.33:flat?.58:1
 for(let k=1;k<d-1;k++)for(let j=1;j<h-1;j++){
  for(let i=1,index=k*plane+j*w+1;i<w-1;i++,index++){
   if(field[index]<-.23)continue
   const x=i*pitch/size,y=j*pitch/size,z=k*pitch/size
   const twist=noise(x*1.5,y*1.5,z*1.5)
   field[index]+=size*(.096*twist+.066*noise(3.6*x+twist,3.6*y,3.6*z)+.036*noise(8*x,8*y-twist,8*z))
   // The lifting condensation level truncates the otherwise round underside.
   if(!flat){
    const ripple=broad?.085+.27*noise(1.18*x,4.5,.83*z)+.083*twist:.064*twist
    field[index]=Math.min(field[index],lo.y+j*pitch+.091+ripple)
   }
   fog[index*2]=255*T.MathUtils.smoothstep(field[index],-.065*size,.13*size)
   // A moisture threshold, shared by the visible paint and the shadow ray.
   // With a broad brush, let whole shoulders dry together. Stronger
   // turbulence in the other styles breaks the rim into finer tufts.
   const dry=broad?.244+.35*j/h+.259*noise(x*.41,y*.16,z*.203)+.014*twist:
     .26+.28*j/h+.3*noise(x*.49,y*.42,z*.47)+.078*twist
   fog[index*2+1]=255*T.MathUtils.clamp(dry,.09,.86)
  }
 }
 const density=new T.Data3DTexture(fog,w,h,d)
 density.format=T.RGFormat
 density.magFilter=density.minFilter=T.LinearFilter
 density.needsUpdate=true
 const invSize=V(1,1,1).divide(dims.multiplyScalar(pitch))
 return {field,w,h,d,pitch,lo,density,invSize,noise,fog}
}

function paintSurface({field,w,h,d,pitch,lo,noise,fog},flat,form){
 const feather=form==='cirrus',rounded=form==='fair',broad=form==='swept'
 const plane=w*h,anchor=[],axes=[],shape=[],pigment=[]
 const axis=V(),point=V(),fine=V()
 function gradient(n,i,out){
  const diff=s=>field[i-n*s]-field[i+n*s]
  return out.set(diff(1),diff(w),diff(plane)).normalize()
 }
 for(let k=4;k<d-4;k++)for(let j=4;j<h-4;j++)for(let i=4;i<w-4;i++){
  const q=k*plane+j*w+i,offset=field[q]
  if(Math.abs(offset)>.68*pitch||r()>(flat?.22:broad?.30:.41))continue
  gradient(1,q,fine)
  // A perturbed rim may reach the fourth voxel. Keep the full symmetric
  // stencil inside all three axes, including at the front and back edges.
  const radius=broad?Math.min(6,i,j,k,w-1-i,h-1-j,d-1-k):4
  gradient(radius,q,axis).lerp(fine,broad?.22:.4).normalize()
  point.set(i+r(-.56,.56),j+r(-.56,.56),k+r(-.56,.56)).multiplyScalar(pitch).add(lo)
  const fringe=r()<(broad?.012:.12)
  const scatter=fringe?r(.045,rounded||broad?.094:flat?.113:.182):0
  point.addScaledVector(fine,offset+r(-.018,.019)+scatter)
  const {x,y,z}=point
  const flow=noise(2.8*x,2.8*y,2.8*z)
  if(broad){
   // A local patch shares a sweep, adjacent rolls may cut across it.
   const bend=noise(.84*x,1.18*y,.91*z)
   const stroke=r()
   const long=flow+.8*stroke>.581
   const angle=(long?.412:.32)+.657*bend+.22*flow+r(-.238,.238)
   const length=(long?r(.55,1.14):r(.24,.686))*(fringe?.66:1)
   const width=long?r(.085,.203):length*r(.27,.645)
   anchor.push(x,y,z);axes.push(...axis)
   shape.push(length,width,angle,Math.floor(r(0,16)))
   pigment.push(r(-.024,.024)+.037*flow,fog[q*2+1]/255,scatter)
   continue
  }
  const length=pitch*(fringe?r(1.2,4.4):(rounded?3.04:2.64)+3.9*r()**1.36)
  const sweep=feather||(flat?y<.15||r()<.43:y<.18)
  const angle=feather?.059+.047*x+.186*Math.max(0,x-.35)+flow*.09:sweep?.14*flow+r(-.19,.19):flow*2.5+r(-.85,.85)
  anchor.push(x,y,z)
  axes.push(...axis)
  const width=feather?r(.038,.134):sweep?r(.22,.46):r(.43,.86)
  shape.push(length*(feather?2.26:sweep?1.46:1),length*width,angle,Math.floor(r(0,16)))
  pigment.push(r(-.058,.058)+.081*flow,fog[q*2+1]/255,scatter)
 }
 return {anchor,axes,shape,pigment}
}

export function cloudBank(params,form,root){
 const {seed,billow,cloudSpan}=params
 const feather=form==='cirrus',flat=feather||form==='stratus'||form==='fractus'
 const broad=form==='swept'
 resetSeed(seed)
 const field=volume(formation(form,billow),flat,feather,broad)
 const strokes=paintSurface(field,flat,form)
 const body=cloudPaint(strokes,field,params,flat,broad)
 body.name=form
 body.scale.setScalar(1000*cloudSpan/body.geometry.boundingBox.getSize(V()).x)
 scene.add(body)
 return cloudWeather(body,params,form,root)
}
