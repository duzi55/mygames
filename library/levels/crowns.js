import * as THREE from 'three'
import {barks} from '../../presets/风格化的树/trees.js'
import {paletteSource} from '../../src/lighting/light.js'
import {crownColours} from '../../src/materials/tree-colours.js'

// Known palettes are shared by name. Keep a small strip of the author's
// original ramp when a new species introduces its own pigments.
function pigment(library,row){
 const ramp=paletteSource(row)
 if(!ramp)throw Error('树木使用了未登记的色板 '+row)
 return Object.keys(library).find(k=>library[k]===ramp)||
  Array.from({length:32},(_,i)=>ramp(i/31).getHexString()).join(' ')
}

// A new atlas painted directly by a builder need not have a registered
// name. Capture its neutral stamp silhouettes for the cluster brush.
function stampMask(image){
 const side=256,c=document.createElement('canvas')
 c.width=c.height=side
 const ctx=c.getContext('2d')
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(image,0,0,side,side)
 const {data}=ctx.getImageData(0,0,side,side)
 let mask=''
 for(let i=3;i<data.length;i+=4)mask+=String.fromCharCode(data[i])
 return btoa(mask)
}

// A nested spatial split keeps sparse leaders and the edge of individual
// boughs. Equal-population bins gave a long spire the same budget as a
// handful of leaves at its base. Split the widest occupied cells instead.
function reduce(leaves,size,budgets,rooted){
 function cell(points){
  const sums=new Array(11).fill(0),sum2=[0,0,0],rows=[]
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  for(const p of points){
   for(let j=0;j<11;j++)sums[j]+=p[j]
   for(let j=0;j<3;j++){
    sum2[j]+=p[j]*p[j]
    lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j])
   }
   rows[p[11]]=(rows[p[11]]||0)+1
  }
  const mean=sums.map(v=>v/points.length)
  const sigma=sum2.map((v,j)=>Math.sqrt(Math.max(0,v/points.length-mean[j]**2)))
  const axis=sigma.indexOf(Math.max(...sigma))
  // Thin leaders occupy few pixels but determine the skyline. Their
  // vertical spacing matters more than the number of surrounding dabs.
  const leader=mean[1]>.79*size[1]&&(rooted||Math.abs(points[0][13])>.61)
  const score=sigma[axis]*Math.pow(points.length,.18)*(leader?(rooted?2.27:1.72):1)
  const pigment=rows.indexOf(Math.max(...Array.from(rows,v=>v||0)))
  return {points,lo,hi,mean,axis,score,pigment}
 }
 const cells=[cell(leaves)]
 return budgets.map(count=>{
  while(cells.length<count){
   let index=0
   for(let i=1;i<cells.length;i++)if(cells[i].score>cells[index].score)index=i
   const {points,axis,mean,score}=cells[index]
   if(score<1e-5)break
   const a=[],b=[]
   for(const p of points)(p[axis]<mean[axis]?a:b).push(p)
   cells[index]=cell(a);cells.push(cell(b))
  }
  const bytes=[]
  for(const {lo,hi,mean,pigment,points} of cells){
   const [x,y,z]=lo.map((v,j)=>.56*mean[j]+.22*(v+hi[j]))
   const [,,,nx,ny,nz,tone,dx,dz,sx,sy]=mean
   const axis=Math.max(.42,Math.hypot(nx,ny,nz))
   const [w,h,d]=lo.map((v,j)=>hi[j]-v)
   // Account for the ragged, partially transparent border of the atlas.
   // Borrow a real brush orientation, tile and roll from this cluster.
   let nearest=Infinity,sample
   for(const p of points){
    const distance=(p[0]-x)**2+(p[1]-y)**2+(p[2]-z)**2
    if(distance<nearest){nearest=distance;sample=p}
   }
   const [u,v,t,needle,roll,tile]=sample.slice(12)
   // Needle brushes rotate into their projected branch direction in
   // renderMarks. Measure the footprint in that basis, not in world XY.
   const vertical=needle*v*v
   const across=.92*Math.max(w,d)+.18*Math.min(w,d)
   const width=across*(1-vertical)+(h*1.39+.05)*vertical+sx
   const height=(h*1.06+sy*.11)*(1-vertical)+across*vertical+sy
   // Rooted fans use the vertical component for banking. Opposite banks
   // would cancel in an average and turn the entire fan edge-on.
   const bank=rooted?sample[4]:ny/axis
   const values=[x/size[0]+.5,y/size[1],z/size[2]+.5,
    width/size[0],height/size[1],nx/axis*.5+.5,bank*.5+.5,nz/axis*.5+.5,
    tone+.25,dx*.25+.5,dz*.25+.5,u*.5+.5,v*.5+.5,t*.5+.5,roll*.25+.5]
   for(const v of values)bytes.push(Math.max(0,Math.min(255,Math.round(255*v))))
   bytes.push((pigment<<5)|(needle<<4)|tile)
  }
  return btoa(String.fromCharCode(...bytes))
 })
}

// A tube is a series of closed rings of adjacent quads. Recover their
// centrelines from the original wood geometry, ignoring lenticels, fruit
// and tiny twigs. This also handles the bent pines and the fluted redwood.
function skeleton(mesh,h){
 const {position}=mesh.geometry.attributes,segments=[]
 const equal=(i,j)=>position.getX(i)===position.getX(j)&&position.getY(i)===position.getY(j)&&position.getZ(i)===position.getZ(j)
 const point=i=>new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
 const mean=points=>{
  const p=new THREE.Vector3()
  for(const q of points)p.add(q)
  p.divideScalar(points.length)
  return [...p,p.distanceTo(points[0])].map(v=>+v.toFixed(4))
 }
 let first=-1,last=-1,a=[],b=[]
 for(let i=0;i+5<position.count;i+=3){
  if(!equal(i+1,i+3)||!equal(i+2,i+5))continue
  if(last<0||!equal(i,last)){
   a=[];b=[];first=i
  }
  a.push(point(i));b.push(point(i+2))
  last=i+1
  if(equal(last,first)&&a.length>=3){
   const u=mean(a),v=mean(b)
   if(u[3]>h*.002&&v[1]>u[1]-.18*h)segments.push([u,v])
   last=-1
  }
  i+=3
 }
 const paths=[]
 for(const [a,b] of segments){
  const last=paths.at(-1)?.at(-1)
  if(last&&last.every((v,i)=>v===a[i]))paths.at(-1).push(b)
  else paths.push([a,b])
 }
 // Preserve connected branches; a thin branch tip without the segment
 // that reaches the bole would look like a dark speck in the sky.
 paths.sort((a,b)=>b[0][3]-a[0][3])
 return paths.filter((p,i)=>i===0||p[0][3]>h*.0035&&p[0][1]>h*.08)
  .slice(0,32).map((path,i)=>{
   const n=Math.min(path.length-1,i?4:12)
   return Array.from({length:n+1},(_,j)=>path[Math.round(j*(path.length-1)/n)])
  })
}

export function crownLevels(asset){
 const ramps={}
 asset.root.updateMatrixWorld(true)
 const size=asset.bounds.getSize(new THREE.Vector3()).toArray()
 const leaves=[],colours=[],fruit=[]
 let wood=[],brushSeed,brushType,mask,bark,layered,rooted
 asset.root.traverse(o=>{
  if(o.userData.treePart==='wood'){
   wood=skeleton(o,size[1])
   const row=o.geometry.attributes.color.getX(0)
   bark=pigment(barks,row)
   for(const [x,y,z,r] of o.userData.fruit||[]){
    const p=new THREE.Vector3(x,y,z).applyMatrix4(o.matrixWorld)
    fruit.push([...p,r*o.matrixWorld.getMaxScaleOnAxis()].map(v=>+v.toFixed(4)))
   }
  }
  if(o.userData.treePart!=='crown')return
  const brush=o.material.uniforms.brush.value
  brushSeed=brush.userData.brushSeed
  brushType=brush.userData.brushType
  if(!brushType)mask=stampMask(brush.image)
  layered=!!o.userData.layered
  rooted=!!o.material.defines?.ROOTED_SPRAYS
  const {anchor,leafNormal,ink,radial,shape,direction}=o.geometry.attributes
  const normalMatrix=new THREE.Matrix3().getNormalMatrix(o.matrixWorld)
  const n=new THREE.Vector3()
  for(let i=0;i<anchor.count;i++){
   const row=ink.getX(i)
   const key=ramps[row]??=pigment(crownColours,row)
   if(!colours.includes(key))colours.push(key)
   if(colours.length>8)throw Error('同一树冠最多支持八种色板 '+asset.recipe.id)
   const p=new THREE.Vector3().fromBufferAttribute(anchor,i).applyMatrix4(o.matrixWorld)
   n.fromBufferAttribute(leafNormal,i).applyNormalMatrix(normalMatrix)
   leaves.push([...p,...n,ink.getY(i)+ink.getZ(i),radial.getX(i),radial.getY(i),
    shape.getX(i)*asset.root.scale.x,shape.getY(i)*asset.root.scale.y,colours.indexOf(key),
    direction.getX(i),direction.getY(i),direction.getZ(i),direction.getW(i),shape.getZ(i),shape.getW(i)])
  }
 })
 if(!wood.length||!leaves.length)throw Error('树木缺少枝干或叶簇 '+asset.recipe.id)
 // Tall, open conifers have many isolated lateral tips. Give these a
 // larger share of the available dabs than a solid, broad crown.
 const needle=leaves.some(p=>p[15]===1)
 const slender=Math.min(1,Math.max(0,size[1]/Math.max(size[0],size[2])-1.6))
 const rate=needle?4.1+1.4*slender:3.25
 const limit=rooted?780:needle?470:330
 const n=Math.min(limit,Math.max(104,Math.floor(Math.sqrt(leaves.length)*rate*(rooted?1.68:1))))
 const finer=Math.min(n*(needle?6:7),Math.floor(leaves.length*(rooted?.57:.45)))
 const [coarse,detail]=reduce(leaves,size,[n,finer],rooted)
 const base={colours,brushSeed,brushType,mask,bark,fruit,needle,layered,rooted}
 return {
  far:{...base,wood:wood.slice(0,8),leaves:coarse},
  middle:{...base,wood,leaves:detail}
 }
}
