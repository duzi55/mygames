// Unlit orthographic capture. Rasterize the source buffers directly so
// builds need only Canvas 2D, and neither the clock nor a shadow map can
// influence the atlas. Pixel coordinates run from bottom left, like UVs.
import {Matrix3,Vector3} from 'three'

const byte=x=>Math.round(255*Math.max(0,Math.min(1,x)))
const dot=(p,v)=>p.x*v[0]+p.y*v[1]+p.z*v[2]
const unitY=new Vector3(0,1,0)
const V=()=>new Vector3()

// Octahedral encoding retains both hemispheres, including downward leaves.
function oct(p){
 const d=Math.abs(p.x)+Math.abs(p.y)+Math.abs(p.z)||1
 let x=p.x/d,y=p.y/d
 if(p.z<0)[x,y]=[(1-Math.abs(y))*(x<0?-1:1),(1-Math.abs(x))*(y<0?-1:1)]
 return [byte(x*.5+.5),byte(y*.5+.5)]
}

export function surface(root,center,row){
 root.updateMatrixWorld(true)
 const branches=[],sprays=[],images=new Map()
 let radius=0
 root.traverse(mesh=>{
  const part=mesh.userData.treePart
  if(!part)return
  const g=mesh.geometry.attributes,m=mesh.matrixWorld
  const normal=new Matrix3().getNormalMatrix(m)
  const point=(a,i)=>V().fromBufferAttribute(a,i).applyMatrix4(m).sub(center)
  const axis=(a,i)=>V().fromBufferAttribute(a,i).applyNormalMatrix(normal)
  if(part==='wood'){
   for(let i=0;i<g.position.count;i+=3){
    const tri=[]
    for(let j=i;j<i+3;j++){
     const p=point(g.position,j)
     radius=Math.max(radius,p.length())
     tri.push({p,n:axis(g.normal,j),tone:g.color.getY(j),gain:g.color.getZ(j)})
    }
    branches.push({tri,id:row(g.color.getX(i))+64})
   }
   return
  }
  const tex=mesh.material.uniforms.brush.value
  if(!images.has(tex)){
   const c=tex.image
   images.set(tex,c.getContext('2d').getImageData(0,0,c.width,c.height))
  }
  const image=images.get(tex),layered=mesh.userData.layered
  const rooted=mesh.material.defines.ROOTED_SPRAYS
  const scale=V().setFromMatrixScale(m)
  for(let i=0;i<g.anchor.count;i++){
   const p=point(g.anchor,i),a=g.shape.getZ(i),tile=g.shape.getW(i)
   const dir=V().fromBufferAttribute(g.direction,i)
   let w=g.shape.getX(i),h=g.shape.getY(i),along,across
   if(rooted){
    // Match the banked, rigid needle fans in renderMarks.
    dir.normalize()
    const width=V().crossVectors(unitY,dir)
    if(width.lengthSq()<.001)width.crossVectors(V().set(1,0,0),dir)
    width.normalize().applyAxisAngle(dir,g.leafNormal.getY(i)*2.45)
    const basis=new Matrix3().setFromMatrix4(m)
    along=dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(width,Math.sin(a)).applyMatrix3(basis).multiplyScalar(w*1.24)
    across=width.clone().multiplyScalar(Math.cos(a)).addScaledVector(dir,-Math.sin(a)).applyMatrix3(basis).multiplyScalar(h*1.62)
   }else{
    w*=scale.x;h*=scale.y
    dir.applyMatrix3(new Matrix3().setFromMatrix4(m)).divideScalar(scale.x)
   }
   const coverage=along?Math.hypot(along.length(),across.length()):Math.hypot(w,h)
   radius=Math.max(radius,p.length()+.48*coverage)
   sprays.push({p,w,h,dir,along,across,roll:a,needle:g.direction.getW(i)>.5,
    u:tile%4,v:Math.floor(tile/4),image,layered,id:row(g.ink.getX(i)),
    tone:g.ink.getY(i)+g.ink.getZ(i),normal:oct(axis(g.leafNormal,i)),
    rx:g.radial.getX(i),rz:g.radial.getY(i)})
  }
 })
 if(!sprays.length||!branches.length)throw Error('缺少可采集的枝干或叶簇')
 return {branches,sprays,radius:radius*1.04}
}

// Two-by-two coverage samples. Keep the foremost material at silhouettes,
// average the paint only inside that material, never across sky or bark.
export function raster(surface,view,side){
 const {branches,sprays,radius}=surface
 const {right,up,out}=view
 const n=side*2,k=side/radius
 const z=new Float32Array(n*n).fill(-Infinity)
 const normals=new Uint8Array(n*n*4),tones=new Uint8Array(n*n*3)
 const write=(index,d,id,nx,ny,tone,rx,rz)=>{
  z[index]=d
  const q=index*4
  normals[q]=nx;normals[q+1]=ny
  normals[q+2]=byte(.5+d*.5/radius)
  normals[q+3]=id
  tones[index*3]=byte((tone+.25)/1.25)
  tones[index*3+1]=byte(.5+rx*.24)
  tones[index*3+2]=byte(.5+rz*.24)
 }
 const project=v=>{
  v.x=dot(v.p,right)*k+side-.5
  v.y=dot(v.p,up)*k+side-.5
  v.z=dot(v.p,out)
 }
 const normal=V()
 for(const {tri,id} of branches){
  const [a,b,c]=tri
  project(a);project(b);project(c)
  const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y
  const det=bx*cy-cx*by
  if(Math.abs(det)<1e-7)continue
  const x0=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))),x1=Math.min(n-1,Math.max(a.x,b.x,c.x))
  const y0=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))),y1=Math.min(n-1,Math.max(a.y,b.y,c.y))
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const u=((x-a.x)*cy-(y-a.y)*cx)/det,v=(bx*(y-a.y)-by*(x-a.x))/det,w=1-u-v
   if(u<0||v<0||w<0)continue
   const d=a.z*w+b.z*u+c.z*v,index=y*n+x
   if(d<=z[index])continue
   normal.copy(a.n).multiplyScalar(w).addScaledVector(b.n,u).addScaledVector(c.n,v)
   const [nx,ny]=oct(normal)
   write(index,d,id,nx,ny,a.tone*w+b.tone*u+c.tone*v,a.gain,0)
  }
 }
 for(const s of sprays){
  const dx=dot(s.dir,right),dy=dot(s.dir,up)
  const angle=s.roll+(s.needle?Math.atan2(dy,dx):0)
  const c=Math.cos(angle),t=Math.sin(angle),w=s.w*(s.needle?.65+.35*Math.hypot(dx,dy):1)
  const ax=k*(s.along?dot(s.along,right):w*c),ay=k*(s.along?dot(s.along,up):w*t)
  const bx=k*(s.across?dot(s.across,right):-s.h*t),by=k*(s.across?dot(s.across,up):s.h*c)
  const az=s.along?dot(s.along,out):0,bz=s.across?dot(s.across,out):0
  const det=ax*by-bx*ay
  if(Math.abs(det)<1e-7)continue
  const mx=dot(s.p,right)*k+side-.5,my=dot(s.p,up)*k+side-.5,mz=dot(s.p,out)
  const ex=.5*(Math.abs(ax)+Math.abs(bx)),ey=.5*(Math.abs(ay)+Math.abs(by))
  const x0=Math.max(0,Math.ceil(mx-ex)),x1=Math.min(n-1,mx+ex)
  const y0=Math.max(0,Math.ceil(my-ey)),y1=Math.min(n-1,my+ey)
  const {data,width}=s.image,cell=width/4
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const i=y*n+x
   if(!s.along&&mz<=z[i])continue
   const u=((x-mx)*by-(y-my)*bx)/det,v=(ax*(y-my)-ay*(x-mx))/det
   if(Math.abs(u)>=.5||Math.abs(v)>=.5)continue
   const d=mz+az*u+bz*v
   if(d<=z[i])continue
   const p=4*(Math.floor((s.u+.5+u)*cell)+width*Math.floor((3.5-s.v-v)*cell))
   if(data[p+3]<107)continue
   const grain=s.layered?(data[p]/255-.53)*.09:0
   write(i,d,s.id,s.normal[0],s.normal[1],s.tone+grain,s.rx,s.rz)
  }
 }
 return resolve(side,normals,tones)
}

function resolve(side,normals,tones){
 const n=side*2,depth=new Uint8Array(side*side*4),ink=new Uint8Array(depth.length)
 for(let y=0;y<side;y++)for(let x=0;x<side;x++){
  const j=4*(y*side+x),base=(y*n+x)*2
  let best=-1,count=0,leaf=-1,leaves=0
  const pixels=[base,base+1,base+n,base+n+1]
  for(const i of pixels){
   if(!normals[4*i+3])continue
   count++
   if(best<0||normals[4*i+2]>normals[4*best+2])best=i
   if(normals[4*i+3]<=64){
    leaves++
    if(leaf<0||normals[4*i+2]>normals[4*leaf+2])leaf=i
   }
  }
  if(!count)continue
  // A subpixel twig over several leaves should not turn an entire
  // mipmapped dab into a spot of bark. Open sky never votes against it.
  if(2*leaves>=count)best=leaf
  const id=normals[best*4+3]
  depth.set(normals.subarray(4*best,4*best+4),j)
  let r=0,g=0,b=0,m=0
  for(const i of pixels)if(normals[i*4+3]===id){
   r+=tones[i*3];g+=tones[i*3+1];b+=tones[i*3+2];m++
  }
  const scale=count/(m*4)
  ink[j]=Math.round(r*scale);ink[j+1]=Math.round(g*scale);ink[j+2]=Math.round(b*scale)
  ink[j+3]=Math.round(count*255/4)
 }
 // A twig that projects to a single dot inside the crown is smaller
 // than a brush mark. Keep visible forks and all silhouette openings.
 const original=depth.slice()
 for(let y=1;y<side-1;y++)for(let x=1;x<side-1;x++){
  const j=4*(y*side+x)
  if(original[j+3]<=64)continue
  let foliage=0,nearest=-1
  for(let k=y-1;k<=y+1;k++)for(let m=x-1;m<=x+1;m++){
   const q=4*(k*side+m)
   if(!original[q+3]||original[q+3]>64)continue
   foliage++
   if(nearest<0||original[q+2]>original[nearest+2])nearest=q
  }
  if(foliage<6)continue
  depth.set(original.subarray(nearest,nearest+4),j)
  for(let k=0;k<3;k++)ink[j+k]=Math.round(ink[nearest+k]*ink[j+3]/ink[nearest+3])
 }
 // Extrapolate the nearest depth into the empty margin. A view ray
 // beside a slender branch can then step *onto* it, not just off it.
 // The pigment mask is never expanded. Only the first ring needs colour
 // metadata for bilinear filtering.
 const queue=new Int32Array(side*side)
 let head=0,tail=0
 for(let i=0;i<side*side;i++)if(ink[i*4+3])queue[tail++]=i
 for(let step=0;step<Math.ceil(side*.065);step++){
  const end=tail
  while(head<end){
   const i=queue[head++]
   if(i<side||i>=side*(side-1)||i%side===0||i%side===side-1)continue
   for(const j of [i-1,i+1,i-side,i+side]){
    if(depth[j*4+2])continue
    if(!step)depth.copyWithin(j*4,i*4,i*4+4)
    else depth[j*4+2]=depth[i*4+2]
    queue[tail++]=j
   }
  }
 }
 return {ink,depth}
}
