// Parts are drawn in their own local coordinates. Front is +Z, Y is up.
// Each block becomes a single indexed mesh with a stable outline for shadows.
import * as T from 'three'
import {light} from '../../../src/lighting/light.js'
import {roller,ROCK,OAK} from '../../../src/materials/house-paint.js'
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const mix=(a,b,t)=>a.clone().lerp(b,t)
export const TAU=Math.PI*2
export function tint(c,k){
 const channel=s=>Math.min(255,Math.max(0,Math.round((c>>s&255)*k)))
 return channel(16)<<16|channel(8)<<8|channel(0)
}
export {roller}
export const timber=[0x58372d,0x6b4032,0x724737,0x4d302d,0x764d39,0x6e4534]
export const fired=[0xa34b33,0xa04b38,0xae5032,0x8d3c2c,0x9a4535,0xb65b3d,0x904435,0x984437]
export const chalk=[0xd9c398,0xd1b88d,0xe0cda5,0xc9ae83,0xd4b68d,0xd9c8a9]
export const rubble=[0x94785d,0xa88868,0xbe9e77,0x8e806f,0x998366,0xc6a780,0xac9174,0xb69676]
export const nearBlack=0x32242a,iron=0x453a3b,brass=0xc88b38
export const triad=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).getHex()
export function mason(parent,material,seed,name='',street=false){
 const r=roller(seed),pick=arr=>arr[Math.floor(r(0,arr.length))]
 const pos=[],norm=[],uv=[],color=[],chalk=[],shadow=[],indices=[[],[],[]]
 const openings=[]
 function aperture(x,y,w,h){
  const q=world(V(x,y+.5*h,0)),side=Math.abs(s)>.7
  openings.push({side,fixed:side?q.x:q.z,u:side?q.z:q.x,v:q.y,w:.5*w,h:.5*h})
 }
 let detail=0
 let origin=V(),s=0,c=1,bias=1,cast=true
 function local(x,y,z,yaw,draw){
  const old=[origin,s,c]
  origin=world(V(x,y,z))
  const a=Math.sin(yaw),b=Math.cos(yaw)
  ;[c,s]=[c*b-s*a,s*b+c*a]
  draw()
  ;[origin,s,c]=old
 }
 function world(p){return V(origin.x+p.x*c+p.z*s,origin.y+p.y,origin.z+p.z*c-p.x*s)}
 function contact(f,draw){
  const old=bias;bias*=f;draw();bias=old
 }
 function level(index,draw){
  const saved=detail
  detail=Math.max(detail,index)
  draw()
  detail=saved
 }
 function fine(draw){const old=cast;cast=false;draw();cast=old}
 const u=V(),v=V(),normal=V()
 const scale=[[4.7,4.7],[2.86,3.87],[1.43,4.01],[3.45,3.39],[1.52,1.52],[2.4,2.4],[1.43,1.67],[4.4,2.41],[1,1],[2.86,3.87],[3.6,4.35]]
 function face(verts,ink,kind=ROCK,opts={}){
  const a=pos.length/3
  u.subVectors(verts[1],verts[0]);v.subVectors(verts[2],verts[0])
  normal.crossVectors(u,v)
  if(normal.lengthSq()<1e-13)return
  normal.normalize()
  const N=normal,X=c*N.x+s*N.z,Z=c*N.z-s*N.x
  const flat=Math.abs(N.y)>.754,side=Math.abs(N.z)<Math.abs(N.x)
  const [w,h]=scale[kind]
  for(let i=0;i<verts.length;i++){
   const p=verts[i],q=world(p)
   pos.push(q.x,q.y,q.z);norm.push(X,N.y,Z)
   const [tx,ty]=opts.uv?.[i]||[flat||!side?p.x:p.z,flat?-p.z:p.y]
   uv.push(tx/w+origin.x*.22+origin.z*.143,ty/h+origin.y*.101)
   const col=opts.ink?.[i]??ink
   color.push(col>>16&255,col>>8&255,col&255,kind)
   chalk.push(bias*(opts.ao?.[i]??1))
   if(i>1){
    indices[detail].push(a,a+i-1,a+i)
    if(cast&&detail===0)shadow.push(a,a+i-1,a+i)
   }
  }
 }
 function strip(A,B,ink,kind=ROCK){
  for(let i=0;i<A.length;i++){
   const j=(i+1)%A.length
   face([A[i],A[j],B[j],B[i]],ink,kind)
  }
 }
 function block(x,y,z,w,h,d,ink,kind=ROCK,topScale=1){
  const ring=(Y,m)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>V(x+a*w*m/2,Y,z+b*d*m/2))
  const b=ring(y-h/2,1),t=ring(y+h/2,topScale)
  for(let i=0;i<4;i++){
   const j=(i+1)%4
   face([b[i],b[j],t[j],t[i]],ink,kind)
  }
  face(b,ink,kind);face(t,ink,kind)
 }
 function rod(a,b,radius,ink,end=radius,count=5,kind=ROCK){
  const axis=b.clone().sub(a).normalize()
  const first=axis.clone().cross(Math.abs(axis.y)>.97?V(0,0,1):V(0,1,0)).normalize()
  const second=axis.clone().cross(first)
  const ring=(p,rad)=>Array.from({length:count},(_,i)=>{
   const t=TAU*(i+.5)/count
   return p.clone().addScaledVector(first,rad*Math.cos(t)).addScaledVector(second,rad*Math.sin(t))
  })
  const A=ring(a,radius),B=ring(b,end)
  for(let j=0;j<count;j++){
   const k=(j+1)%count
   face([A[j],B[j],B[k],A[k]],ink,kind)
  }
  face(A,ink,kind);face(B,ink,kind)
 }
 function brick(x,y,z,w,h,d,ink,kind=ROCK,rough=.074){
  if(street)return block(x,y,z,w,h,d,ink,kind,r(.935,1.035))
  const f=rough*Math.min(w,h,d),g=Math.min(h*.22,w*.17,d*.24)*Math.min(rough*6,1)
  const ring=(height,scale)=>[[-w/2+g,-d/2],[w/2-g,-d/2],[w/2,-d/2+g],[w/2,d/2-g],[w/2-g,d/2],[-w/2+g,d/2],[-w/2,d/2-g],[-w/2,-d/2+g]]
   .map(([a,b])=>V(x+a*scale+r(-f,f),y+height+r(-f,f),z+b*scale+r(-f,f)))
  const A=ring(-h*.5,1),B=ring(h*.5,1)
  strip(A,B,ink,kind);face(A,ink,kind);face(B,ink,kind)
 }
 function bar(a,b,w,d,ink,kind=OAK,k=1,rough=.041){
  const axis=b.clone().sub(a).normalize()
  const side=axis.clone().cross(Math.abs(axis.z)<.967?V(0,0,1):V(1,0,0)).normalize()
  const depth=axis.clone().cross(side)
  const ring=(center,p)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>center.clone()
   .addScaledVector(side,(.5*i+r(-rough,rough))*w*p).addScaledVector(depth,(.5*j+r(-rough,rough))*d*p))
  const A=ring(a,1),B=ring(b,k)
  strip(A,B,ink,kind);face(A,ink,kind);face(B,ink,kind)
 }
 function cyl(a,b,w,v,ink,kind=OAK,count=7){
  const axis=b.clone().sub(a).normalize()
  const u=axis.clone().cross(Math.abs(axis.y)<.978?V(0,1,0):V(1,0,0)).normalize(),q=u.clone().cross(axis)
  const ring=(p,width)=>Array.from({length:count},(_,i)=>p.clone().addScaledVector(u,width*Math.cos(TAU*i/count)).addScaledVector(q,width*Math.sin(TAU*i/count)))
  const A=ring(a,w),B=ring(b,v)
  strip(A,B,ink,kind);face(A,ink,kind);face(B,ink,kind)
 }
 function box(x,y,z,w,h,d,ink,kind=OAK,k=.023){
  bar(V(x,y-h*.5,z),V(x,y+h*.5,z),w,d,ink,kind,1,k)
 }
 function finish(label=name){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('paint',new T.Uint8BufferAttribute(color,4,true))
  g.setAttribute('chalk',new T.Float32BufferAttribute(chalk,1))
  g.setIndex(indices.flat())
  g.computeBoundingSphere()
  const draft=new T.BufferGeometry()
  draft.setAttribute('position',g.attributes.position);draft.setIndex(shadow)
  const mesh=new T.Mesh(g,material)
  mesh.name=label
  const a=indices[0].length,b=a+indices[1].length
  Object.assign(mesh.userData,{openings,solidOccluder:shadow.length>0,draft,lod:[a,b,g.index.count],fixed:true})
  parent.add(mesh)
  return mesh
 }
 return {surfaceCount:()=>indices[0].length,parent,r,pick,local,at:local,world,aperture,contact,fine,level,bar,box,block,cyl,rod,brick,strip,face,finish,street}
}

// Detail is a function of the projected metre, never pointer/idle state.
// The depth pass keeps its own silhouette even during a change of detail.
export function houseDetail(parent,detailScale=1){
 const eye=V(),center=V(),objects=[]
 parent.traverse(o=>{if(o.userData.lod)objects.push(o)})
 return (_seconds,camera)=>{
  if(!camera||!camera.isPerspectiveCamera&&!camera.isOrthographicCamera)return
  parent.updateWorldMatrix(true,true);camera.getWorldPosition(eye)
  const focal=light.canvasHeight.value*.5*camera.projectionMatrix.elements[5]
  for(const obj of objects){
   const {geometry:g,matrixWorld:m,userData:d}=obj
   const volume=g.boundingSphere,k=m.getMaxScaleOnAxis()
   center.copy(volume.center).applyMatrix4(m)
   const depth=camera.isPerspectiveCamera?Math.max(.1,eye.distanceTo(center)-volume.radius*k*.68):1
   const px=focal*k/(depth*detailScale),last=d.detail??2
   const index=px<(last===0?3.6:3)?0:px<(last===2?10:12)?1:2
   d.detail=index
   g.setDrawRange(0,d.lod[index])
  }
 }
}
