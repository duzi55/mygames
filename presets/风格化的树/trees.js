import {paint,renderMarks,fir,autumn} from '../../src/materials/brush.js'
import {paletteRow} from '../../src/lighting/light.js'
import {V,C,sin,cos,pow,sqrt,abs,floor,exp,min,max,TAU,r,choose,sat,woodTone,palette,scene,tri,resetSeed,solids} from '../../src/materials/batches.js'
export const barks={
 birch:palette('493239 71535a 998184 bfa9a1 dfd0b9 f6e5c8 fff2d8'),
 pine:palette('311e23 442521 603227 80442a 9e5930 c08047'),
 cedar:palette('211f27 30262a 423131 604136 906043 de914c ffc571'),
 longleaf:palette('2c252b 382f32 483634 574239 715040 8f674f')
}
const apple=palette('631831 a92521 e7421b fe7630 ffdb7c')
// Keep the original fruit centres and pigment at every level. Only the
// number of facets changes. Fruit is lit by the same solar pass as bark.
export function pome(center,size,n=10,rows=6){
 const point=(a,t)=>center.clone().add(V(cos(a)*cos(t),sin(t)*.93,sin(a)*cos(t)).multiplyScalar(size))
 const color=p=>woodTone(apple,.47,p.clone().sub(center).normalize(),.44)
 for(let k=0;k<n;k++)for(let m=0;m<rows;m++){
  const a=k*TAU/n,t=(m-rows/2)*Math.PI/rows
  const A=point(a,t),B=point(a+TAU/n,t),C=point(a,t+Math.PI/rows),D=point(a+TAU/n,t+Math.PI/rows)
  if(m)tri(A,B,C,color(A),color(B),color(C))
  if(m<rows-1)tri(C,B,D,color(C),color(B),color(D))
 }
}
const scar=palette('291d26 483036 66423a')
const marks=[]
// Tapered, curved branch segments with intermittent dark lenticels on the birch.
export function wood(line,birch,n=7,roughness=.06,finish=null){
 let last,prior,axis=V(0,0,1)
 const bark=finish||(birch?barks.birch:barks.pine)
 const stripes=Array.from({length:n},()=>r(-.1,.1))
 for(let i=0;i<line.length;i++){
  const [x,y,z,w]=line[i],p=V(x,y,z)
  const tangent=V(...line[min(i+1,line.length-1)]).sub(V(...line[max(0,i-1)])).normalize()
  let side=V().crossVectors(axis,tangent).normalize()
  axis=V().crossVectors(tangent,side).normalize()
  let ring=[],cols=[]
  for(let j=0;j<n;j++){
   const a=j*TAU/n
   const normal=axis.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a))
   ring.push(p.clone().addScaledVector(normal,w*r(1-roughness,1+roughness)))
   const light=.44+stripes[j]+r(-.07,.07)-max(0,y-2)*(finish?.005:.065)
   cols.push(woodTone(bark,light,normal))
  }
  if(last)for(let j=0;j<n;j++){
   const k=(j+1)%n,A=last[j],B=last[k],D=ring[j],E=ring[k]
   const t0=prior[j],t1=cols[j]
   tri(A,B,D,t0,t0,t1);tri(B,E,D,t0,t1,t1)
   if(!birch||w<.018)continue
   const dy=D.y-A.y
   for(let m=0;m<dy*r(1,6);m++){
    if(r()<.37)continue
    const f=r(.02,.94),s=r(-.6,.65),h=min(.65,w*r(.15,.54)/max(.01,dy))
    const point=(u,v)=>A.clone().lerp(D,v).lerp(B.clone().lerp(E,v),u).sub(p).multiplyScalar(1.05).add(p)
    let c=woodTone(scar,r(.04,1),t0.axis,.14)
    const left=point(max(0,s),f),right=point(min(1,s+r(.28,1.15)),f+h*.35)
    tri(left,right,point(r(.24,.74),min(1,f+h)),c)
    if(r()<.33)tri(left,right,point(.48,f-h*.35),c)
   }
  }
  last=ring;prior=cols
 }
}
// The volume of each tuft is an oriented ellipsoid. Each paint dab has a 3D anchor.
function tuft(center,extent,up,kind,bias=0){
 const [w,h,d]=extent
 const pine=kind===1
 const radial=V(up.x,0,up.z).normalize(),cross=V(-radial.z,0,radial.x)
 const dir=up.clone().normalize(),vert=V().crossVectors(cross,dir).normalize()
 const area=(w*h+h*d+d*w)
 const count=floor(16+area*(pine?78:93))
 const size=min(.238,(pine?.07:.089)+sqrt(area)*.127)
 const lumps=[]
 for(let j=0;j<9;j++)lumps.push(V(r(-1,1),r(-1,1),r(-1,1)).normalize())
 for(let j=0;j<count;j++){
  const a=r(0,TAU),t=r(-1,1),b=sqrt(1-t*t)
  const n=V(cos(a)*b,t,sin(a)*b)
  let f=0
  for(const l of lumps)f+=max(0,1-(1-l.dot(n))*4.7)**2
  const radius=pow(r(),.23)*(.95+.19*f)*r(.88,1.06)
  const point=center.clone().addScaledVector(dir,n.x*w*radius).addScaledVector(vert,n.y*h*radius).addScaledVector(cross,n.z*d*radius)
  const normal=dir.clone().multiplyScalar(n.x).addScaledVector(vert,n.y).addScaledVector(cross,n.z)
  let scale=size*r(.65,1.34)
  marks.push({point,normal,dir,bias:bias+r(-.045,.045),kind,scale})
 }
}
const birchCenter=V(-3.02,.462,-.61),pineCenter=V(2.95,.72,-1.76)
export {birchCenter,pineCenter}
function birch(){
 const local=(x,y,z,w)=>[x+birchCenter.x,y+birchCenter.y,z+birchCenter.z,w]
 const spine=[[0,-.06,0,.164],[.014,.17,-.012,.117],[.036,.49,-.018,.091],[.056,.92,0,.084],[.066,1.36,.015,.079],[.087,1.8,.028,.070],[.156,2.14,.015,.061],[.193,2.47,0,.059],[.145,2.85,-.03,.055],[.068,3.21,.005,.049],[.091,3.69,.04,.043],[.044,4.1,.08,.037],[.12,4.55,.03,.032],[.095,5.15,.02,.021],[.04,5.85,0,.006]].map(p=>local(...p))
 wood(spine,true,13)
 // Asymmetrical forks leave windows through the lower canopy.
 const sprays=[
 [4,-1.24,2.03,.11,.51,.34,.48],[5,1.35,2.05,.08,.48,.34,.48],
 [6,.52,2.77,1.10,.43,.30,.39],[5,-.35,2.53,-1.16,.54,.31,.43],
 [6,-1.12,2.56,-.71,.47,.39,.45],[6,1.09,2.82,-.69,.44,.37,.41],
 [7,-.88,3.18,.8,.63,.51,.52],[7,.94,3.58,.86,.55,.50,.5],
 [8,-1.22,3.85,-.09,.56,.48,.45],[8,1.12,3.76,-.36,.52,.51,.42],
 [8,-.68,3.60,-1.1,.52,.46,.46],[9,.41,3.92,-1.24,.58,.51,.53],
 [9,-.48,4.24,1.09,.61,.52,.53],[9,.57,4.46,.99,.54,.50,.48],
 [9,-1.03,4.51,.26,.55,.43,.46],[9,.96,4.70,-.16,.5,.48,.45],
 [10,-.66,4.91,-.62,.47,.48,.45],[10,.36,5.05,-.62,.54,.5,.51],
 [11,-.28,5.21,.48,.51,.53,.49],[11,.44,5.29,.17,.45,.44,.44],
 [12,.10,5.78,.01,.36,.41,.37]]
 for(const [ix,x,y,z,w,h,d] of sprays){
  const start=V(...spine[ix]),end=V(...local(x,y,z)),v=end.clone().sub(start)
  const main=v.clone().setY(0).normalize()
  let mid=start.clone().lerp(end,.47).add(V(r(-.06,.06),.095,r(-.09,.09)))
  if(ix>6)mid.y-=.11
  const limb=[[...start,spine[ix][3]*.64],[...start.clone().lerp(mid,.56).add(V(.01,.04,-.04)),.027],[...mid,.021],[...mid.clone().lerp(end,.58).add(V(.011,-.043,.02)),.014],[...end,.005]]
  wood(limb,true,6)
  const bias=r(-.068,.068)
  tuft(end,[w,h,d],main.clone().setY(.2),0,bias)
  for(let k=0;k<6;k++){
   const angle=k*TAU/6+r(-.4,.4)
   const offset=V(cos(angle)*w,r(-.58,.85)*h,sin(angle)*d).multiplyScalar(r(.74,1.16))
   if(k===0)offset.set(0,h*.92,0)
   const tip=end.clone().add(offset)
   const m=r(.37,.74)
   if(k%2===1)wood([[...mid,.014],[...mid.clone().lerp(tip,.72).add(V(.05,.03,.02)),.010],[...tip,.003]],true,4)
   tuft(tip,[w*m,h*m,d*m],main.clone().setY(.39),0,bias+r(-.055,.08))
  }
 }
}
function pine(){
 const origin=pineCenter,center=y=>V(origin.x+.045*sin(y*1.53),y+origin.y,origin.z+.026*sin(y*2))
 wood([[-.08,.22],[.16,.163],[.42,.136],[.83,.123],[1.35,.119],[2.25,.101],[3.26,.079],[4.41,.062],[5.33,.032],[5.94,.012]].map(([y,w])=>[...center(y),w]),false,11)
 let rotation=.1
 for(const [y,len,count] of [[1.14,1.46,9],[1.64,1.32,8],[2.19,1.26,8],[2.62,1.08,7],[3.16,.94,7],[3.67,.76,6],[4.05,.65,6],[4.46,.48,5],[4.82,.35,5],[5.16,.22,4],[5.44,.11,3]]){
  rotation+=r(1.5,3.4)
  const size=(.4+.62*(1-y/6))*min(1,(6.28-y)*.66)
  for(let j=0;j<count;j++){
   let a=rotation+j*TAU/count+r(-.23,.23)
   const u=V(cos(a),0,sin(a)),v=V(-sin(a),0,cos(a))
   const length=len*r(.73,1.23),rise=r(.115,.36)+.107*y/6
   const root=center(y+r(-.13,.13)),bend=r(-.24,.24)*length
   const pos=t=>root.clone().addScaledVector(u,length*t).addScaledVector(v,bend*t*t).add(V(0,rise*t*t-.08*t,0))
   wood([[...root,.049*size],[...pos(.44),.032*size],[...pos(.84),.016*size],[...pos(1),.005]],false,5)
   const tone=r(-.075,.07)
   for(let k=0;k<4;k++){
    const t=.15+.268*k,m=size*(1.03-.083*k)
    const up=u.clone().multiplyScalar(length).addScaledVector(v,bend*t*2).setY(.13+rise*t*1.19)
    tuft(pos(t),[.59*m,.275*m,.38*m],up,1,tone)
    for(let s of [-1,1]){
     const dir=up.clone().normalize().addScaledVector(v,s*r(.33,1.1)).add(V(0,r(.025,.50),0))
     const bud=pos(t).addScaledVector(dir.clone().normalize(),r(.24,.48)*m)
     tuft(bud,[r(.29,.50)*m,r(.1,.18)*m,.19*m],dir,1,tone+r(-.04,.07))
    }
   }
  }
 }
 tuft(center(5.69),[.44,.16,.21],V(.06,1,.03),1,.09)
}
export function trees(pair=false,part=null,seed=369621){
 resetSeed(seed)
 birch()
 if(pair){solids(true);scene.children.at(-1).position.copy(birchCenter).negate().x-=2.28}
 pine()
 if(pair){solids(true);scene.children.at(-1).position.copy(pineCenter).negate().x+=2.28}
 // Preserve the original random sequence for brush shapes and positions.
 for(const mark of marks)mark.jitter=r(-.018,.018)
 const offsets=[],ink=[],directions=[],shape=[],normals=[],radials=[]
 for(const {point,normal,dir,kind,scale,bias,jitter} of marks){
  if(part!==null&&Number(kind)!==part){r();r();r();continue}
  const center=kind?pineCenter:birchCenter
  offsets.push(...point)
  ink.push(paletteRow(kind?fir:autumn),.155+.073*(point.y/6)+bias*.79,jitter)
  normals.push(...normal,0)
  radials.push(point.x-center.x,point.z-center.z)
  directions.push(...dir,kind)
  shape.push(scale*(kind?1.42:1.15),scale*r(.62,.94),r(-.5,.5),floor(r(0,16)))
 }
 // Smaller firs reuse a subset of the primary canopy, with independent yaw and scale.
 const total=offsets.length/3
 for(const [x,y,z,k,a] of pair?[]:[[1.48,.92,-2.54,.565,-.35],[4.58,.45,-.84,.419,.58]]){
  const axis=V(0,1,0),base=V(x,y,z)
  wood([[x,y-.08,z,.18*k],[x,y+1.5*k,z,.109*k],[x,y+4*k,z,.023]],false,7)
  for(let i=0;i<total;i+=4){
   if(!directions[i*4+3])continue
   const p=V().fromArray(offsets,i*3).sub(pineCenter).applyAxisAngle(axis,a).multiplyScalar(k).add(base)
   const d=V().fromArray(directions,i*4).applyAxisAngle(axis,a)
   offsets.push(...p);directions.push(...d,1)
   ink.push(ink[i*3],ink[i*3+1]-.091,ink[i*3+2])
   const n=V().fromArray(normals,i*4).applyAxisAngle(axis,a)
   normals.push(...n,0)
   radials.push((p.x-x)/k,(p.z-z)/k)
   shape.push(shape[i*4]*k*1.48,shape[i*4+1]*k*1.42,shape[i*4+2],shape[i*4+3])
  }
 }
 if(!pair)solids(true)
 const mesh=renderMarks(offsets,ink,directions,shape,paint(),true,false,normals,radials)
 const g=mesh.geometry
 marks.length=0
 if(pair){
  if(part!==null){
   const omitted=scene.children[1-part]
   scene.remove(omitted);omitted.material.dispose();omitted.geometry.dispose();omitted.userData.draft.dispose()
   scene.children[0].position.x+=part?-2.28:2.28
  }
  // Reposition the two finished specimens before collecting their world-space shadow casters.
  const p=g.attributes.anchor
  for(let i=0;i<p.count;i++){
   const pine=g.attributes.direction.getW(i)>0
   const v=pine?pineCenter:birchCenter
   p.setXYZ(i,p.getX(i)-v.x+(part!==null?0:pine?2.28:-2.28),p.getY(i)-v.y,p.getZ(i)-v.z)
  }
 }
 return mesh.material.uniforms.brush.value
}
