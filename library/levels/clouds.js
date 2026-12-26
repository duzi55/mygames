import * as T from 'three'

// The bank shader traces light through a two-channel density field. Reduce
// both channels together, in object space, without baking the direction.
function volume(texture,step,encode){
 const {width,height,depth,data}=texture.image
 const w=Math.ceil(width/step),h=Math.ceil(height/step),d=Math.ceil(depth/step)
 const small=new Uint8Array(w*h*d*2)
 const edges=(n,k)=>Array.from({length:k+1},(_,i)=>Math.round(i*n/k))
 const xs=edges(width,w),ys=edges(height,h),zs=edges(depth,d)
 let slot=0
 for(let z=0;z<d;z++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let mass=0,dry=0,count=0
  for(let k=zs[z];k<zs[z+1];k++)for(let j=ys[y];j<ys[y+1];j++){
   let p=((k*height+j)*width+xs[x])*2
   for(let i=xs[x];i<xs[x+1];i++){
    mass+=data[p++];dry+=data[p++];count++
   }
  }
  small[slot++]=Math.round(mass/count)
  small[slot++]=Math.round(dry/count)
 }
 return {dims:[w,h,d],data:encode(small)}
}

// One original mark per occupied cell. Keep its bristle, normal, dryness
// and colour, and widen it just enough to cover the footprint of the group.
export function cloudLevels(asset,encode,packAttribute){
 const body=asset.content.children[0]
 const {marks,volume:field,invSize,origin,size}=body.material.uniforms
 const {data,width,height}=marks.value.image
 const batch=width*4/13,flat=size.value<1,broad=!!body.material.defines.BROAD_STROKES
 const pitch=1/(field.value.image.width*invSize.value.x)
 // Fine strands have far less overlap than puffs. Measure the artist's
 // stroke aspect ratio rather than guessing from the asset name.
 let fine=0,total=0
 for(let row=0;row<height;row++)for(let col=0;col<batch;col++){
  const at=row*width*4+col*12
  if(!data[at+8])continue
  if(data[at+8]>12*data[at+9])fine++
  total++
 }
 const wispy=fine>total*.5
 const result={}
 asset.root.updateMatrixWorld(true)
 for(const level of ['middle','far']){
  const mid=level==='middle'
  const stride=pitch*(wispy?(mid?1.92:3.16):(mid?2.9:5.6)*(flat?1.2:1))
  const cells=new Map()
  for(let row=0;row<height;row++)for(let col=0;col<batch;col++){
   const start=row*width*4,at=start+col*12
   if(data[at+8]===0)continue
   const x=data[at]/stride,y=data[at+1]/stride,z=data[at+2]/stride
   const i=Math.round(x),j=Math.round(y),k=Math.round(z)
   const key=i+2048*(j+2048*k)
   const dist=(x-i)**2+(y-j)**2+(z-k)**2
   const group=cells.get(key)
   if(group){
    group.count++
    if(group.dist<=dist)continue
   }
   cells.set(key,{at,dist,count:group?.count||1,scatter:data[start+batch*12+col]})
  }
  const values=new Float32Array(cells.size*13)
  let q=0
  for(const {at,count,scatter} of cells.values()){
   values.set(data.subarray(at,at+12),q)
   const grow=Math.min(mid?.56:1.16,Math.sqrt(count)-1)
   values[q+8]*=1+grow*(wispy?.14:broad?.36:.63)
   values[q+9]*=1+grow
   values[q+12]=scatter
   q+=13
  }
  const strokes=packAttribute(new T.BufferAttribute(values,13))
  result[level]={cloud:{strokes,flat,broad,transform:body.matrixWorld.toArray(),
   invSize:invSize.value.toArray(),origin:origin.value.toArray(),...volume(field.value,mid||wispy?2:3,encode)}}
 }
 return result
}
