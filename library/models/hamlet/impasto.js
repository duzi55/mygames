import * as T from 'three'
import {light} from '../../../src/lighting/light.js'
import {housePaint,CHALK,CLAY,ROCK,OAK,IRON,GLASS,SLATE} from '../../../src/materials/house-paint.js'
import {roller,V,tint,triad} from './mason.js'
// An atlas of broad broken bristle and palette knife impressions. These
// project a few millimetres beyond the joins, catching a new sun direction.
function bristles(){
 const c=document.createElement('canvas')
 const size=192
 c.width=c.height=4*size
 const g=c.getContext('2d'),r=roller(91711)
 for(let j=0;j<16;j++){
  g.save()
  g.translate(size*((j%4)+.5),size*(Math.floor(j/4)+.5))
  const heel=r(-.44,.43),toe=r(-.29,.38),d=r(-.33,.24)
  for(let i=0;i<140;i++){
   const y=r(-77,77),v=y/77
   const span=1-v*v*r(.051,.624)
   const x=Math.max(-91,-r(37,77)*span+y*heel),z=Math.min(91,r(42,84)*span+y*toe)
   const h=r(.83,10.64)
   g.globalAlpha=r(.42,.996)
   g.beginPath()
   g.moveTo(x,y);g.lineTo(.39*z,y+h*d);g.lineTo(z,y+h*.261);g.lineTo(z-r(2,24),y+h)
   g.lineTo(-.241*z,y+h*.846);g.lineTo(x-3,y+h*.59)
   g.fill()
  }
  for(let k=0;k<36;k++){
   const x=r(-82,82),y=r(-86,86)
   g.globalAlpha=r(.31,1)
   g.fillRect(x,y,Math.min(89-x,r(1.4,22)),r(.66,4))
  }
  g.restore()
 }
 const map=new T.CanvasTexture(c);map.anisotropy=2
 return map
}

export function impasto(parent,coat,buildings=[parent],walkable=false){
 const transform=new T.Matrix4(),basis=new T.Matrix3(),normal=new T.Matrix3(),temp=V()
 let r=roller(65537197)
 const pick=a=>a[Math.floor(r(0,a.length))]
 const pts=[],dirs=[],sides=[],axes=[],uv=[],tile=[],inks=[],ao=[]
 const add=(p,u,v,n,ink,t,c,x,y)=>{
  pts.push(...temp.copy(p).applyMatrix4(transform))
  dirs.push(...temp.copy(u).applyMatrix3(basis))
  sides.push(...temp.copy(v).applyMatrix3(basis))
  axes.push(...temp.copy(n).applyMatrix3(normal).normalize())
  uv.push(x,y)
  tile.push(Math.floor(r(0,16)));inks.push(ink>>16&255,ink>>8&255,ink&255,t);ao.push(c)
 }
 function daub(mesh,art){
  if(!mesh.isMesh||!mesh.geometry.attributes.paint||mesh.userData.noMarks)return
  const {strength=1,scale=1,width=8.13,depth=5.484,rim=4.89,peak=7.43,hero=false}=art
  const attrs=mesh.geometry.attributes,I=mesh.geometry.index.array
  const a=V(),b=V(),c=V(),U=V(),V0=V(),n=V()
  for(let i=0;i<I.length;i+=3){
   const first=I[i],kind=attrs.paint.array[first*4+3]
   if(kind>GLASS&&kind!==SLATE||kind===IRON)continue
   a.fromBufferAttribute(attrs.position,first)
   b.fromBufferAttribute(attrs.position,I[i+1])
   c.fromBufferAttribute(attrs.position,I[i+2])
   const ab=U.subVectors(b,a),ac=V0.subVectors(c,a)
   const area=n.crossVectors(ab,ac).length()*.5
   if(area<.0001)continue
   n.normalize()
   const metal=kind===SLATE,pitch=kind===CLAY||metal,wall=kind===CHALK,wood=kind===OAK
   const center=a.clone().add(b).add(c).multiplyScalar(1/3)
   const front=V(center.x,center.y-rim*.55,center.z)
   if(pitch&&Math.abs(n.y)>.16?n.y<0:n.dot(front)<0)n.negate()
   if(pitch&&(n.y<(metal?.09:.374)||area<.0042||!metal&&center.y>peak+.31))continue
   if(wood&&area>6&&(hero||Math.abs(n.y)>.7)||!hero&&area<.0021)continue
   if(!hero&&metal&&area<.045)continue
   if(!hero&&strength<.5&&(wood&&area<.026||kind===GLASS||kind===ROCK&&area<.023))continue
   const density=pitch?19.6:wall?23:wood?28:kind===GLASS?12:24
   const count=Math.floor(strength*density*area+r())
   if(!count)continue
   let T1=n.clone().cross(V(0,1,0))
   if(T1.lengthSq()<.002)T1=n.clone().cross(V(0,0,1))
   T1.normalize()
   const T2=n.clone().cross(T1).normalize()
   const paint=attrs.paint.array,ix=first*4
   const base=(paint[ix]<<16)|(paint[ix+1]<<8)|paint[ix+2]
   for(let j=0;j<count;j++){
    let x=r(),y=r()
    if(x+y>1){x=1-x;y=1-y}
    const q=a.clone().addScaledVector(ab,x).addScaledVector(ac,y)
    if(pitch&&q.y>rim-.49&&q.y<peak+.09)q.addScaledVector(n,r(.006,.029))
    else q.addScaledVector(n,r(.004,.015))
    const along=pitch?r()<.826:wood||r()<.52
    const angle=(along?1.562:0)+(pitch?r(-.274,.254):r(-.63,.48))
    const dir=T1.clone().multiplyScalar(Math.cos(angle)).addScaledVector(T2,Math.sin(angle))
    const h=n.clone().cross(dir).normalize()
    let span=wall?r(.134,.656):pitch?r(.15,.686):r(.063,.206)
    span*=scale
    if(metal)span*=Math.min(.729,.094+Math.hypot(q.x,q.z)*.37,.79*Math.sqrt(area))
    if(kind===GLASS)span*=.674
    if(wall)span*=Math.min(1,.28+Math.sqrt(area)*1.88)
    if(q.y<-.07)span*=.48
    if(q.y>rim+1.61&&wall)span*=.47
    if(wall||kind===ROCK){
     for(const edge of mesh.userData.openings){
      const {side,fixed,u,v,w,h}=edge
      if(Math.abs(fixed-(side?q.x:q.z))>.363)continue
      const gap=Math.max(0,Math.abs((side?q.z:q.x)-u)-w,Math.abs(q.y-v)-h)
      span=Math.min(span,.066+1.81*gap)
     }
     if(wall&&q.y<rim+.06)span=Math.min(span,.118+1.79*Math.max(0,width*.5-Math.abs(q.x),depth*.5-Math.abs(q.z)))
    }
    if(pitch&&(q.y>peak-.136||q.y<rim+.156&&q.y>rim-.386||q.z>depth*.5+1.482))span*=.52
    if(pitch&&mesh.name==="窗台与屋檐")span*=.573
    const thickness=span*(r()<.42?r(.09,.204):r(.267,.648))
    const edge=r()<.102
    const texture=wall?pick([0xebd4a8,0xe1c9a1,0xd1b68c,0xc28c64,0xb7ada5,0xdcc197,0x9e8d72]):
     metal?pick([0x403348,0x6e4353,0x2b2d46,0x714842,0x514052]):
     pitch?pick([0x612a2e,0xc3623d,0xb45138,0xc16142,0x7e3236,0xa84f34,0x883f33]):base
    let col=triad(base,texture,r(.24,.683))
    col=tint(col,edge?r(.71,1.294):r(.88,1.121))
    const axis=n.clone().addScaledVector(T1,r(-.117,.117)).addScaledVector(T2,r(-.107,.107)).normalize()
    const ch=attrs.chalk.getX(first)*(1-x-y)+attrs.chalk.getX(I[i+1])*x+attrs.chalk.getX(I[i+2])*y
    const u=dir.clone().multiplyScalar(span),v=h.clone().multiplyScalar(thickness)
    add(q,u,v,axis,col,kind,ch,q.x*.368+q.y*.041,q.y*.227+q.z*.314)
    if((pitch||edge)&&r()<.392){
     const p=q.clone().addScaledVector(h,thickness*r(-.63,.666)).addScaledVector(n,.0035)
     add(p,u.clone().multiplyScalar(r(.51,1.39)),v.clone().multiplyScalar(.153),axis,tint(col,r(.646,1.27)),kind,ch,q.x*.337,q.y*.237)
    }
   }
  }
 }
 for(const building of buildings){
  const art=building.userData.art||{}
  if(building!==parent){
   building.updateMatrix()
   transform.copy(building.matrix)
   basis.setFromMatrix4(transform)
   normal.getNormalMatrix(transform)
  }
  r=roller(art.seed??65537197)
  for(const mesh of building.children)daub(mesh,art)
 }
 if(!ao.length)return
 const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1)
 geo.setAttribute('position',plane.attributes.position);geo.setAttribute('uv',plane.attributes.uv);geo.index=plane.index
 for(const [key,list,k] of [['origin',pts,3],['U',dirs,3],['V',sides,3],['axis',axes,3],['tile',tile,1],['anchorUV',uv,2],['chalk',ao,1]]){
  geo.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(list),k))
 }
 geo.setAttribute('paint',new T.InstancedBufferAttribute(new Uint8Array(inks),4,true))
 geo.instanceCount=ao.length
 const marks=new T.Mesh(geo,housePaint(bristles(),coat.uniforms.paintAtlas.value))
 if(walkable)return byStreet(parent,geo,marks.material)
 marks.name='干笔与刮刀';marks.frustumCulled=false;parent.add(marks)
 return marks
}

// A street-level eye sees only a small part of the town. Keep the same
// strokes as the specimen, grouped spatially and sorted by painted area.
// Subpixel scuffs disappear into the underlying gouache of each wall.
function byStreet(parent,source,material){
 material.defines.WALKABLE_WALLS=1
 const tiles=new Map(),batches=[]
 const {origin,U,V}=source.attributes
 const p=new T.Vector3(),area=new Float32Array(source.instanceCount)
 for(let i=0;i<source.instanceCount;i++){
  p.fromBufferAttribute(origin,i)
  const key=Math.floor(p.x/12)*32+Math.floor(p.z/12)
  if(!tiles.has(key))tiles.set(key,[])
  tiles.get(key).push(i)
  area[i]=p.fromBufferAttribute(U,i).length()*p.fromBufferAttribute(V,i).length()
 }
 for(const ids of tiles.values()){
  ids.sort((a,b)=>area[b]-area[a])
  const g=new T.InstancedBufferGeometry()
  g.index=source.index
  for(const [name,a] of Object.entries(source.attributes)){
   if(!a.isInstancedBufferAttribute){g.setAttribute(name,a);continue}
   const k=a.itemSize,values=new a.array.constructor(ids.length*k)
   for(let j=0;j<ids.length;j++)for(let c=0;c<k;c++)values[j*k+c]=a.array[ids[j]*k+c]
   g.setAttribute(name,new T.InstancedBufferAttribute(values,k,a.normalized))
  }
  g.instanceCount=ids.length
  g.boundingSphere=new T.Sphere()
  new T.Box3().setFromBufferAttribute(g.attributes.origin).expandByScalar(1.6).getBoundingSphere(g.boundingSphere)
  const mesh=new T.Mesh(g,material)
  mesh.name='干笔与刮刀'
  parent.add(mesh)
  batches.push({g,sizes:Float32Array.from(ids,i=>area[i])})
 }
 return eye=>{
  const focal=light.canvasHeight.value*.5*eye.projectionMatrix.elements[5]
  for(const {g,sizes} of batches){
   const d=Math.max(0,g.boundingSphere.distanceToPoint(eye.position))
   const limit=(d*1.39/focal)**2
   let a=0,b=sizes.length
   while(a<b){
    const i=(a+b)>>1
    if(sizes[i]>=limit)a=i+1
    else b=i
   }
   g.instanceCount=a
  }
 }
}
