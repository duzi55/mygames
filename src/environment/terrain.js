import * as T from 'three'
import {terrainMaterial} from '../materials/terrain.js'
import {recipe} from '../../library/catalog.js'
import {soilBrush} from '../materials/slope-wash.js'
import {fieldGrass} from './field-grass.js'

// XZ and Y are local units. The brush converts the chosen road width, grain
// and verge plant sizes from metres once, even on a miniature landscape.
export function paintedTerrain({bounds=[-4,-4,4,4],segments=[96,96],floorY=()=>0,
                               metresPerUnit,margin,...settings}={}){
 const [x0,z0,x1,z1]=bounds,[nx,nz]=segments
 metresPerUnit??=settings.plotSize===undefined?1:settings.plotSize/(x1-x0)
 if(![x0,z0,x1,z1,metresPerUnit].every(Number.isFinite)||x1<=x0||z1<=z0||
    metresPerUnit<=0||![nx,nz].every(n=>Number.isInteger(n)&&n>0))
  throw Error('地表尺寸或精度无效')
 const ref=recipe('nature.painted-ground',{...settings,plotSize:(x1-x0)*metresPerUnit})
 const geometry=new T.PlaneGeometry(x1-x0,z1-z0,nx,nz)
 geometry.rotateX(-Math.PI/2)
 geometry.translate((x0+x1)/2,0,(z0+z1)/2)
 const pos=geometry.attributes.position
 for(let i=0;i<pos.count;i++)pos.setY(i,floorY(pos.getX(i),pos.getZ(i)))
 const index=geometry.index.array,stride=nx+1
 const rimScale=T.MathUtils.clamp(Math.min(x1-x0,z1-z0)*metresPerUnit/12,1,8)
 const material=terrainMaterial({...ref.params,metresPerUnit,rimScale,bounds,floorY})
 if(margin){
  const attribute=new T.BufferAttribute(new Float32Array(pos.count),1)
  for(let i=0;i<pos.count;i++)attribute.setX(i,margin(pos.getX(i),pos.getZ(i))*metresPerUnit)
  geometry.setAttribute('margin',attribute)
  material.defines.PAINTED_RIM=1
  const kept=[]
  for(let i=0;i<nx*nz;i++){
   const first=index[i*6],last=first+stride+1
   if(Math.max(attribute.getX(first),attribute.getX(last))<-.53*rimScale)continue
   for(let j=0;j<6;j++)kept.push(index[i*6+j])
  }
  geometry.setIndex(kept)
 }
 geometry.computeVertexNormals()
 const mesh=new T.Mesh(geometry,material)
 mesh.name='手绘地表'
 mesh.userData.solidOccluder=true
 mesh.userData.recipe=ref

 // Match PlaneGeometry's two actual triangles. Even on a coarse slope,
 // evaluating the source height function again could leave floating roots.
 function heightAt(x,z){
  if(x<x0||x>x1||z<z0||z>z1)return null
  const u=(x-x0)*nx/(x1-x0),v=(z-z0)*nz/(z1-z0)
  const i=Math.min(nx-1,Math.floor(u)),j=Math.min(nz-1,Math.floor(v))
  if(margin&&margin(x,z)*metresPerUnit<.28*rimScale)return null
  const a=j*stride+i,tx=u-i,tz=v-j
  const b=pos.getY(a+1),c=pos.getY(a+stride)
  return tx+tz<=1?pos.getY(a)*(1-tx-tz)+b*tx+c*tz:
   pos.getY(a+stride+1)*(tx+tz-1)+b*(1-tz)+c*(1-tx)
 }
 const ground={mesh,bounds:[x0,z0,x1,z1],heightAt,metresPerUnit}
 ground.underpaint=soilBrush(ground,ref.params.seed)
 if(ref.params.shortGrass)ground.filterGrass=fieldGrass(ground,ref.params,
  settings.wind===undefined?undefined:{value:ref.params.wind})
 return ground
}
