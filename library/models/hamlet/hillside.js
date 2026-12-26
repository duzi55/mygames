import {mason,V,tint,TAU} from './mason.js'
import {daubs} from './marks.js'
import {smooth,laneDistance} from './terraces.js'
import {SOIL,GREEN,ROCK} from '../../../src/materials/house-paint.js'
const {abs,max,min,sin,cos,floor}=Math

function blend(a,b,f){
 const mix=s=>Math.round((a>>s&255)*(1-f)+(b>>s&255)*f)
 return mix(16)<<16|mix(8)<<8|mix(0)
}
function field(x,z,site,lane){
 const {y,edge}=site
 const stripe=.39*sin(z*1.096+.35*sin(x*.87)+x*.15)+.178*sin(x*.67+z*2.5)+.221*cos(x*.31-z*.58)
 const wheat=blend(0xb28b48,0xe0ae5d,smooth(.62+stripe))
 const olive=blend(0x5f6038,0xa89a4c,smooth(.6+stripe))
 const patch=smooth(.14+.78*smooth((y-1.2)*.38)+.45*stripe+.21*sin(x*.36+z*.45))
 let ground=blend(wheat,olive,patch)
 ground=blend(ground,0xb29469,smooth((y-10.6)*.82))
 ground=blend(ground,0xd2b57d,.94*smooth(1.6-lane+stripe*.56))
 const contact=smooth((1.21-edge)*.867)
 return blend(ground,0x615437,contact*.82)
}

export function hillside(parent,paint,seed,terrain,depthOnly=false,planted=false){
 const {sample,lots}=terrain
 const m=mason(parent,paint,seed+271,'坡地'),marks=daubs(parent)
 const {r,pick,face}=m
 const step=.419,N=200
 const node=(x,z)=>{
  const site=sample(x,z),lane=laneDistance(x,z)
  if(terrain.heightAt)site.y=terrain.heightAt(x,z)
  return {p:V(x,site.y,z),ink:field(x,z,site,lane),lane,...site}
 }
 const grid=Array.from({length:N+1},(_,j)=>Array.from({length:N+1},(_,i)=>node((i-N/2)*step,(j-N/2)*step+8)))
 function triangle(a,b,c){
  const limit=(a.limit+b.limit+c.limit)/3
  if(limit>.91+r(-.016,.015))return
  face([a.p,b.p,c.p],0,SOIL,{ink:[a.ink,b.ink,c.ink]})
 }
 if(!planted)for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i]
  triangle(a,b,c);triangle(c,d,a)
 }
 if(depthOnly){
  m.finish().renderOrder=-5
  return
 }
 const floorCount=m.surfaceCount()
 function patch(x,z){
  const i=x/step+N/2,j=(z-8)/step+N/2
  const l=min(N-1,max(0,floor(i))),k=min(N-1,max(0,floor(j)))
  const a=grid[k][l],b=grid[k][l+1],c=grid[k+1][l+1],d=grid[k+1][l]
  const u=i-l,v=j-k
  const X=v>u?c.y-d.y:b.y-a.y,Z=v>u?d.y-a.y:c.y-b.y
  return {y:a.y+X*u+Z*v,dx:max(-.89,min(.89,X/step)),dz:max(-.89,min(.89,Z/step)),edge:a.edge,ink:a.ink,lane:a.lane,limit:a.limit}
 }
 // Unpainted paper becomes visible between the last dry brush strokes.
 if(!terrain.rootedCover)for(let i=0;i<17900;i++){
  const x=r(-38,39),z=r(-28,46),s=patch(x,z)
  if(s.limit>1.16||s.edge<-.45)continue
  if(planted&&(s.limit>.79||s.lane<1.72))continue
  const rim=s.limit>.845
  if(!rim&&r()<.34&&s.edge>1.5)continue
  const groups=rim?6:2
  for(let j=0;j<groups;j++){
   const a=r(-.24,.24)+.17*sin(z*.297),w=r(.37,1.79),d=w*r(.076,.314)
   const tx=x+r(-.64,.64),tz=z+r(-.57,.57),g=patch(tx,tz)
   const fade=smooth((g.limit-.866)/.265)
   if(g.limit>1.12||r()<fade*.946||abs(g.dx)+abs(g.dz)>1.36)continue
   const col=blend(tint(g.ink,r(.688,1.23)),0xfffaed,fade*.92)
   const U=V(cos(a)*w,0,sin(a)*w),B=V(-sin(a)*d,0,cos(a)*d)
   U.y=g.dx*U.x+g.dz*U.z;B.y=g.dx*B.x+g.dz*B.z
   if(planted&&(g.lane<1.62||Math.abs(g.dx)+Math.abs(g.dz)>.72))continue
   marks.dab(V(tx,g.y+r(.01,.048),tz),U,B,V(-g.dx,1,-g.dz).normalize(),col,floor(r(0,16)))
  }
 }
 // The shrub mass is solid. Individual green dabs only break its perimeter.
 function clump(x,y,z,w,h,d,base,leaves=true){
  const levels=leaves?[[-.25,.615],[.26,1],[.799,.729],[1,.194]]:[[-.33,.871],[.48,1],[.92,.72]]
  const count=leaves?7:5
  const angle=r(0,TAU),jitter=r(-.27,.27)
  let prev
  for(const [height,rad] of levels){
   const ring=[]
   for(let i=0;i<count;i++){
    const a=angle+TAU*(i+r(-.11,.11))/count
    ring.push(V(x+w*(cos(a)*rad*r(.84,1.14)+height*jitter),y+h*(height+r(-.064,.063)),z+d*sin(a)*rad*r(.84,1.14)))
   }
   if(prev)for(let i=0;i<count;i++){
    const j=(i+1)%count
    face([prev[i],prev[j],ring[j],ring[i]],tint(base,r(.91,1.086)),leaves?GREEN:ROCK)
   }
   prev=ring
  }
  face(prev,base,leaves?GREEN:ROCK)
  if(!leaves)return
  const dots=Math.min(258,Math.round(27+66*w*h))
  for(let j=0;j<dots;j++){
   const a=r(0,TAU),t=r(.06,1.032),rad=Math.sqrt(max(.04,1-((t-.297)*1.43)**2))*r(.879,1.182)
   const n=V(rad*cos(a),t*1.4-.236,rad*sin(a)).normalize()
   const p=V(x+w*(rad*cos(a)+jitter*t),y+t*h,z+d*rad*sin(a))
   const span=r(.105,.452)*min(1.68,w*.467+.69)
   const across=V(-sin(a),r(-.598,.545),cos(a)).normalize().multiplyScalar(span)
   const up=n.clone().cross(across).normalize().multiplyScalar(r(.34,.92)*span)
   const col=tint(pick([base,base,0x535c33,0x767643,0x36412c]),r(.74,1.147))
   marks.dab(p,across,up,n,col,floor(r(0,16)))
  }
 }
 function thicket(x,z,radius,height,count){
  // An explorable landscape supplies its own rooted vegetation at these
  // sites. Never bury the detailed plants in the specimen’s solid masses.
  if(terrain.plantThicket)return terrain.plantThicket(x,z,radius,height,count)
  for(let j=0;j<count;j++){
   const a=r(0,TAU),d=j?Math.sqrt(r())*radius:0
   const X=x+cos(a)*d,Z=z+sin(a)*d*.675,p=patch(X,Z)
   if(p.lane<1.23||p.edge<-.13||p.limit>.895)continue
   const w=max(.27,radius*r(.215,.567)),h=height*r(.55,1.08)*(1-.436*d/radius)
   const col=pick([0x393f29,0x37452f,0x515537,0x464a2b,0x344130,0x525331])
   clump(X,p.y-h*.21,Z,w,h,w*r(.75,1.13),col)
  }
 }
 for(const args of [
  [-9.31,9.58,4.835,3.761,19],[-5.06,10.66,4.31,3.382,21],[-12.97,12.388,3.791,2.875,15],
  [-1.215,11.374,3.073,3.682,11],[-7.38,14.792,3.255,2.894,15],[-12.948,16.772,2.49,1.617,8],
  [-18.84,17.15,2.211,1.602,7],[-26.461,15.582,2.223,1.557,6],[-23.82,17.541,2.753,1.262,8],
  [-21.163,1.585,3.148,2.966,10],[-16.552,-6.963,2.583,2.362,9],[.849,-11.875,3.5,3.656,9],
  [16.84,-6.49,3.445,2.776,11],[23.97,5.38,2.864,2.968,8],[12.637,7.257,1.984,1.956,6],
  [19.496,11.89,2.013,2.308,8],[24.615,17.957,2.12,2.75,7],[10.888,16.408,2.39,1.724,8],
  [10.714,25.019,2.112,1.618,6],[1.371,27.937,1.728,1.571,7],[24.913,33.015,2.299,1.556,6],
  [.727,30.638,1.396,1.135,7],[10.043,35.05,1.517,.936,8],[14.544,37.641,1.279,.909,4],
  [.811,18.368,1.463,1.593,6],[6.381,16.991,.742,1.276,6],[11.166,15.921,1.722,1.643,6],
  [5.961,24.869,1.876,1.452,7],[12.495,26.334,1.272,1.133,9],[23.819,18.863,1.658,1.652,7],
  [-4.816,34.681,1.143,.87,5],[-13.894,24.31,1.918,.874,5],[-25.091,25.67,2.798,.967,7]
 ])thicket(...args)
 for(const lot of lots){
  for(const s of [-1,1]){
   const u=s*(lot.a+.177),v=lot.b*r(.571,1.179)
   thicket(lot.x+u*lot.c+v*lot.s,lot.z+v*lot.c-u*lot.s,r(.68,1.319),r(.758,1.49),4)
  }
 }
 // Stone outcrops and small broken grasses tie foundations to the slope.
 for(let i=0;i<2080;i++){
  const x=r(-32,34),z=r(-18,42),q=patch(x,z)
  if(q.limit>.915||q.edge<0||q.lane<1.27)continue
  if((q.edge<1.41||r()<.145)&&r()<.363){
   const w=r(.123,.622)
   clump(x,q.y-.034,z,w,r(.28,.96)*w,w*r(.55,.99),pick([0x786854,0xa38b69,0x9d8e72]),false)
  }
  if(terrain.rootedCover)continue
  const color=pick([0x958443,0x7c7339,0xb18f3f,0xa99058,0xb09855,0x5a5c32])
  for(let j=0;j<r(4,14);j++){
   const a=x+r(-.515,.58),b=z+r(-.26,.26),p=patch(a,b)
   if(planted&&p.lane<1.4)continue
   const span=r(.096,.294)*max(1,1.65-p.edge)
   const axis=r(-1.04,1.04),u=V(cos(axis),0,sin(axis)).multiplyScalar(span*.407)
   const v=V(r(-.67,.295),1,r(-.56,.351)).multiplyScalar(span)
   marks.dab(V(a,p.y+span*.322,b),u,v,V(cos(axis),1,-sin(axis)).normalize(),tint(color,r(.78,1.32)),floor(r(0,16)))
  }
 }
 const terrainMesh=m.finish()
 Object.assign(terrainMesh.userData,{floorCount,noMarks:true})
 if(terrain.rootedCover)return
 const strokes=marks.finish()
 strokes.userData.groundStrokes=true
 if(planted)strokes.material.defines.DISTANT_MEADOW=1
}
