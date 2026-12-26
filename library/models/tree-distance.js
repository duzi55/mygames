import * as T from 'three'
import {V,resetSeed,r,branchOwner,solids,capture,palette,texture} from '../../src/materials/batches.js'
import {renderMarks,paint,canopyAtlas,needleAtlas,blades} from '../../src/materials/brush.js'
import {clusterBrush} from '../../src/materials/leaf-clusters.js'
import {crownColours} from '../../src/materials/tree-colours.js'
import {paletteRow} from '../../src/lighting/light.js'
import {wood,barks,pome} from '../../presets/风格化的树/trees.js'

const customRamps=new Map()
function pigment(library,key){
 if(library[key])return library[key]
 if(!customRamps.has(key))customRamps.set(key,palette(key))
 return customRamps.get(key)
}

// The authoring pass centres all geometry exactly
// as assemble() does for the inspector. Place the base of the actual bole
// on the slope, including any offset in an asymmetric crown.
export function treePlan(row,ground,data){
 const {id,x,z,scale=1,yaw=0}=row
 if(!data)throw Error('缺少树种的远景数据 '+id)
 const [bx,by,bz]=data.wood[0][0],h=data.size[1]*scale
 const origin=V(x,ground(x,z)-h*.016,z)
 const pivot=V(bx,by,bz).multiplyScalar(scale).applyAxisAngle(T.Object3D.DEFAULT_UP,yaw)
 const position=origin.clone().sub(pivot)
 const sphere=new T.Sphere(position.clone().setY(position.y+.5*h),.56*Math.hypot(...data.size)*scale)
 return {id,data,origin,position,yaw,scale,h,sphere}
}

function restoreMask(mask){
 const data=atob(mask)
 return texture(Math.sqrt(data.length),(ctx,w)=>{
  const image=ctx.createImageData(w,w)
  image.data.fill(255)
  for(let i=0;i<data.length;i++)image.data[4*i+3]=data.charCodeAt(i)
  ctx.putImageData(image,0,0)
 })
}

// Render the original, unlit brush without generating the whole tree.
export function crownBrushes(shared){
 const cache=new Map()
 const brushes={paint,needleAtlas,blades,canopyAtlas}
 return (plan,level=0)=>{
  const mask=plan.data?.mask
  const type=mask?plan.id:plan.data?.brushType||'canopyAtlas'
  const brush=mask?()=>restoreMask(mask):brushes[type]
  if(!brush)throw Error('未知树冠笔刷 '+type)
  const seed=brush===paint||brush===blades?plan.data.brushSeed:0
  const needle=!!plan.data?.needle
  const key=type+'-'+seed+(level===2?'-original':needle?'-needle':'-leaf')
  if(!cache.has(key)){
   const atlas=capture(new T.Group(),()=>{
    resetSeed(seed)
    const raw=brush()
    if(level===2)return raw
    const stamp=clusterBrush(raw,needle)
    raw.dispose()
    return stamp
   })
   cache.set(key,atlas);shared.add(atlas)
  }
  return cache.get(key)
 }
}

// Sixteen bytes per reduced cluster. Three-dimensional anchors, spread,
// normal and palette coordinates come from the full leaf instance buffers.
// A single tree still has real parallax and can be lit from all directions.
export function paintTreeProxy({data},atlas,middle){
 const {size:[w,h,d],colours}=data
 const rows=colours.map(key=>paletteRow(pigment(crownColours,key)))
 const packed=atob(data.leaves),unit=k=>packed.charCodeAt(k)/255
 const offsets=[],ink=[],dirs=[],shape=[],normals=[],radials=[]
 resetSeed(data.recipe.params.seed)
 branchOwner(0)
 const white=data.bark==='birch'
 const finish=['pine','birch'].includes(data.bark)?null:pigment(barks,data.bark)
 const sides=data.rooted?(middle?14:9):(middle?9:5)
 for(const [i,path] of data.wood.entries())wood(path,white,i?3:sides,0,finish)
 for(const [x,y,z,size] of data.fruit||[])pome(V(x,y,z),size*(middle?1.07:1.25),middle?6:4,middle?4:2)
 solids(true)
 branchOwner(null)
 for(let i=0;i<packed.length;i+=16){
  offsets.push((unit(i)-.5)*w,unit(i+1)*h,(unit(i+2)-.5)*d)
  const nx=unit(i+5)*2-1,ny=unit(i+6)*2-1,nz=unit(i+7)*2-1
  normals.push(nx,ny,nz,0)
  radials.push(4*unit(i+9)-2,4*unit(i+10)-2)
  const brush=packed.charCodeAt(i+15)
  ink.push(rows[brush>>5],unit(i+8)-.25,r(-.018,.018))
  dirs.push(2*unit(i+11)-1,2*unit(i+12)-1,2*unit(i+13)-1,(brush>>4)&1)
  // Account for foreshortening on the fixed 3D sprays.
  shape.push(unit(i+3)*w*(data.rooted?1.17:1),unit(i+4)*h*(data.rooted?1.23:1),4*unit(i+14)-2,brush&15)
 }
 renderMarks(offsets,ink,dirs,shape,atlas,true,data.layered,normals,radials,data.rooted)
}
