// Flatten individual doorsteps, leaving the ground between the plots free
// to fall away. The same height samples drive soil, ground strokes and shrubs.
const {sin,cos,max,min,abs,hypot}=Math
export const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function grade(x,z){
 const dx=max(0,abs(x)-11)/(x>0?22:23)
 const dz=max(0,abs(z)-6.6)/(z>0?24:19)
 const t=hypot(dx,dz)
 const foot=1.113+.184*cos(x*.196+z*.164)+.223*sin(z*.281)
 return foot+(12.19-foot)*(1-smooth(t))+.185*sin(x*.755-z*.27)*sin(t*3.1)
}

const path=[[-7.5,48],[-5.8,40],[-.52,35.9],[-.4,30],[-2.94,25.5],[-3.024,21.849],
 [-1.775,20.96],[3.95,19.646],[7.91,17.896],[8.334,14.154],[7.076,10.449],[7.829,5.287],[5.52,3.428]]
export const elevations=[0,.79,1.013,1.38,2.39,4.588,5.171,6.45,7.932,9.808,11.751]
export const ascent=path
const trails=[path,[[.124,34.417],[3.979,35.431],[5.035,33.127]],
 [[7.886,13.17],[12.656,10.871],[16.73,7.856],[17.273,4.454]],
 [[8.228,5.745],[5.447,5.375],[1.228,3.474],[-2.815,6.67],[-6.157,6.021],[-11.763,6.321]]]
const segments=trails.flatMap((points,k)=>points.slice(1).map(([x,z],i)=>{
 const [a,b]=points[i],u=x-a,v=z-b
 return {a,b,u,v,l:1/(u*u+v*v),w:k?.586:1.054}
}))
export function laneDistance(x,z){
 let dist=Infinity
 for(const {a,b,u,v,l,w} of segments){
  const dx=x-a,dz=z-b,t=max(0,min(1,(dx*u+dz*v)*l))
  dist=min(dist,((dx-u*t)**2+(dz-v*t)**2)/(w*w))
 }
 return Math.sqrt(dist)
}

export function terraces(houses){
 const sizes={hero:[9.543,5.608],farm:[10,6.2],barn:[5.71,6.42],gate:[6.04,3.23],chapel:[4.76,7.35],belfry:[4.14,4.14],turret:[2.27,2.27]}
 const lots=houses.map(([kind,x,z,yaw,k,shape={}])=>{
  const [w,d]=sizes[kind],a=(shape.w??w)*k/2,b=(shape.d??d)*k/2
  const extra=(kind==='hero'||kind==='farm'&&shape.porch!==false?1.65:.27)*k
  const y=grade(x,z+.21*b)+(shape.grade??0)
  return {kind,x,y,z,a,b,s:sin(yaw),c:cos(yaw),extra}
 })
 function sample(x,z){
  let floor=grade(x,z),nearest=1e3,edge=1e3,weighted=0,total=0
  for(const q of lots){
   const u=x-q.x,v=z-q.z
   if(abs(u)>q.a+q.b+8||abs(v)>q.a+q.b+8)continue
   const X=abs(u*q.c-v*q.s)-q.a,Z=u*q.s+v*q.c
   const dz=abs(Z)-q.b
   const dist=max(X,dz)
   edge=min(edge,dist)
   const porch=Z>0?q.extra*smooth((.138-X)/.339):0
   const boundary=max(X,dz-porch)
   nearest=min(nearest,boundary)
   const w=smooth((2.495-boundary)/2.495)*Math.exp(-2.35*max(-1,boundary))
   weighted+=q.y*w;total+=w
  }
  const f=smooth((nearest-.12)/2.529)
  if(total>0)floor=floor*f+weighted/total*(1-f)
  // Shape the switchback before building its stone flights. The grade
  // between flights remains continuous even when adjoining lots differ.
  if(z>10&&z<25&&x>-6&&x<11){
   let closest=Infinity,target=floor
   for(let i=3;i<=9;i++){
    const {a,b,u,v,l}=segments[i],t=max(0,min(1,((x-a)*u+(z-b)*v)*l))
    const dist=hypot(x-a-u*t,z-b-v*t)
    if(dist<closest){closest=dist;target=elevations[i]*(1-t)+elevations[i+1]*t}
   }
   const amount=smooth((2.015-closest)*.85)*smooth((nearest+.061)*2.87)*smooth((z-10)*1.47)*smooth((25-z)*.44)
   floor+=(target-floor)*amount
   if(z>10.47&&z<18.16&&x>5.94)floor-=.137*amount
  }
  const outside=hypot(max(0,abs(x-1)-11)/26,max(0,abs(z-8)-10)/25)
  const fringe=outside+.063*cos(x*.436+z*.16)+.027*sin(z*.95)+.021*sin(z*1.48+x*.785)
  const limit=min(fringe,(edge+6.65)*.087)
  const y=max(0,floor*(1-smooth((limit-.66)/.36)))
  return {y,edge,limit}
 }
 return {lots,sample}
}
