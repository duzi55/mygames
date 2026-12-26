import * as T from 'three'

// Static, indexed meshes in world coordinates. Keep shared vertices (and
// therefore continuous normals) at cell boundaries. The colour pass uploads
// only when a cell enters/leaves the view or a level changes. Never trim
// geometry used to cast a shadow from outside the camera frustum.
export function visibleIndices(){
 const groups=[],frustum=new T.Frustum(),projection=new T.Matrix4()
 function add(mesh,cell,pad=0){
  const g=mesh.geometry,{position}=g.attributes,src=g.index
  const levels=mesh.userData.lod??[Math.min(g.drawRange.count,src.count)]
  const parts=new Map(),point=new T.Vector3()
  if(mesh.userData.solidOccluder&&!mesh.userData.draft){
   const shadow=new T.BufferGeometry()
   shadow.setAttribute('position',position)
   shadow.setIndex(src)
   shadow.setDrawRange(0,levels.at(-1))
   mesh.userData.draft=shadow
  }
  for(let i=0,l=0;i<levels.at(-1);i+=3){
   while(i>=levels[l])l++
   const a=src.array[i]
   const key=Math.floor(position.getX(a)/cell)*65536+Math.floor(position.getZ(a)/cell)
   if(!parts.has(key))parts.set(key,{box:new T.Box3(),indices:[],ends:[]})
   const {box,indices,ends}=parts.get(key)
   for(let j=i;j<i+3;j++){
    const v=src.array[j]
    indices.push(v)
    box.expandByPoint(point.fromBufferAttribute(position,v))
   }
   ends[l]=indices.length
  }
  const cells=[...parts.values()]
  for(const c of cells){
   c.box.expandByScalar(pad)
   const data=src.array.constructor.from(c.indices)
   let end=0
   c.indices=levels.map((_,i)=>{
    end=c.ends[i]??end
    return data.subarray(0,end)
   })
  }
  const dst=new T.BufferAttribute(new src.array.constructor(levels.at(-1)),1).setUsage(T.DynamicDrawUsage)
  g.setIndex(dst)
  groups.push({mesh,cells,dst})
 }
 function update(eye){
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
  for(const group of groups){
   const {mesh,cells,dst}=group
   const level=mesh.userData.detail??0
   let changed=level!==group.level
   for(const c of cells){
    const hit=frustum.intersectsBox(c.box)
    if(c.hit!==hit)changed=true
    c.hit=hit
   }
   if(changed){
    group.level=level
    let count=0
    for(const c of cells)if(c.hit){
     const range=c.indices[level]
     dst.array.set(range,count)
     count+=range.length
    }
    group.count=count
    if(count){
     dst.clearUpdateRanges()
     dst.addUpdateRange(0,count)
     dst.needsUpdate=true
    }
   }
   mesh.geometry.setDrawRange(0,group.count)
  }
 }
 return {add,update}
}
