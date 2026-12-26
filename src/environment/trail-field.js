import * as T from 'three'

export const cellsPerBin=10,cellSize=.24
export const reach=2.6 // maximum half width and the full painted shoulder

// A stroke is an ordered polyline. Pack all strokes into one distance field.
// Intersections use the nearest segment, so no seams or grass across a fork.
export function imprint({bounds,metresPerUnit:m},paths,previous){
 const [xmin,zmin,xmax,zmax]=bounds
 const [lo,hi]=[new T.Vector2(Infinity,Infinity),new T.Vector2(-Infinity,-Infinity)]
 const spans=[],ends=[]
 let total=0
 for(const path of paths){
  let last
  for(const [x,z] of path){
   if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('路线坐标无效')
   const pt=new T.Vector2(x,z)
   if(last){
    const dx=x-last.x,dz=z-last.y,len=Math.hypot(dx,dz)
    if(len*m<.001)continue
    spans.push([last.x,last.y,dx/len,dz/len,len])
    lo.min(last).min(pt);hi.max(last).max(pt)
   }
   last=pt
  }
 }
 if(!spans.length)return null
 const pad=reach/m,bins=new Map(),binSize=cellSize*cellsPerBin/m
 let x0=Math.max(xmin,lo.x-pad),z0=Math.max(zmin,lo.y-pad)
 let x1=Math.min(xmax,hi.x+pad),z1=Math.min(zmax,hi.y+pad)
 if(x1<=x0||z1<=z0)return null
 // Keep the atlas grid fixed on a small tile. While drawing, append only
 // new segments; edits to earlier points still rebuild the complete stroke.
 if(Math.max(xmax-xmin,zmax-zmin)*m<=32){
  if(previous?.extend(spans))return previous
  x0=xmin;z0=zmin;x1=xmax;z1=zmax
 }
 const width=Math.min(1024,Math.max(2,Math.ceil((x1-x0)*m*32)))
 const height=Math.min(1024,Math.max(2,Math.ceil((z1-z0)*m*32)))
 const sx=width/(x1-x0),sz=height/(z1-z0)
 const pixels=new Uint8Array(width*height*2).fill(255)
 // Keep a small spatial index for exact root locations. Reading a texel
 // centre here could plant on the wrong side of a short or rounded end.
 function stamp(span){
  total+=span[4]
  ends.push(total)
  const [x,z,u,v,length]=span
  const minX=Math.max(x0,x+Math.min(0,u*length)-pad),maxX=Math.min(x1,x+Math.max(0,u*length)+pad)
  const minZ=Math.max(z0,z+Math.min(0,v*length)-pad),maxZ=Math.min(z1,z+Math.max(0,v*length)+pad)
  if(minX>=maxX||minZ>=maxZ)return
  for(let ix=Math.floor(minX/binSize);ix*binSize<maxX;ix++){
   for(let iz=Math.floor(minZ/binSize);iz*binSize<maxZ;iz++){
    const key=ix+','+iz
    if(!bins.has(key))bins.set(key,{ix,iz,lines:[]})
    bins.get(key).lines.push(span)
   }
  }
  const i0=Math.floor((minX-x0)*sx),i1=Math.min(width,Math.ceil((maxX-x0)*sx))
  const j0=Math.floor((minZ-z0)*sz),j1=Math.min(height,Math.ceil((maxZ-z0)*sz))
  for(let j=j0;j<j1;j++){
   const dz=z0+(j+.5)/sz-z
   for(let i=i0;i<i1;i++){
    const dx=x0+(i+.5)/sx-x
    const t=Math.max(0,Math.min(length,dx*u+dz*v))
    const a=dx-u*t,b=dz-v*t
    const d=Math.round(Math.sqrt(a*a+b*b)*255/pad),index=2*(i+j*width)
    if(d>=pixels[index])continue
    pixels[index]=d
    pixels[index+1]=u*dz>v*dx?255:0
   }
  }
 }
 for(const span of spans)stamp(span)
 const map=new T.DataTexture(pixels,width,height,T.RGFormat)
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 function extend(next){
  if(next.length<spans.length||spans.some((s,i)=>s.some((v,k)=>v!==next[i][k])))return false
  for(let i=spans.length;i<next.length;i++){
   stamp(next[i])
   spans.push(next[i])
  }
  map.needsUpdate=true
  return true
 }
 function sample(x,z){
  if(x<x0||x>=x1||z<z0||z>=z1)return null
  const bin=bins.get(Math.floor(x/binSize)+','+Math.floor(z/binSize))
  if(!bin)return null
  let best=pad*pad,right=false
  for(const [px,pz,u,v,length] of bin.lines){
   const dx=x-px,dz=z-pz
   const t=Math.max(0,Math.min(length,dx*u+dz*v))
   const d=(dx-t*u)**2+(dz-t*v)**2
   if(d>=best)continue
   best=d;right=u*dz>v*dx
  }
  return {distance:Math.sqrt(best)*m,right}
 }
 // Pigment selection tolerates the same texel quantization as the shader.
 // Root placement, side tests and public clearances still use exact spans.
 function dabDistance(x,z){
  const i=Math.floor((x-x0)*sx),j=Math.floor((z-z0)*sz)
  return i<0||i>=width||j<0||j>=height?reach:pixels[2*(i+j*width)]*reach/255
 }
 // Arc-length sampling never interpolates across the gap between strokes.
 function at(fraction,offset=0){
  const distance=Math.max(0,Math.min(1,fraction))*total
  let a=0,b=ends.length-1
  while(a<b){
   const mid=(a+b)>>>1
   if(distance<=ends[mid])b=mid
   else a=mid+1
  }
  const [x,z,u,v,length]=spans[a]
  const t=Math.min(length,distance-(a?ends[a-1]:0))
  return [x+t*u-v*offset/m,z+t*v+u*offset/m]
 }
 return {map,sample,dabDistance,bins,x0,z0,x1,z1,at,extend,get length(){return total*m}}
}
