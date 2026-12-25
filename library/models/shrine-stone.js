// Flagstones, stair courses and walls share the grove's dry-brush masks.
// Each face has local UVs. Only pigment and lichen are in the atlas.
import * as T from 'three'
import {V,C,r,choose,tri,texture,TAU} from '../../src/materials/batches.js'
import {paint} from '../../src/materials/brush.js'

function stonePaint(){
 const brush=paint(),mask=brush.image
 const chips=['#445863','#596f76','#638180','#819492','#94a295','#b6b69b','#d7cfac']
 const moss=['#415440','#596737','#859039','#adb145','#ded474']
 const stamps=new Map()
 function dab(c,col,x,y,w,h,a,opacity){
  if(!stamps.has(col)){
   const card=document.createElement('canvas');card.width=card.height=512
   const g=card.getContext('2d')
   g.drawImage(mask,0,0);g.globalCompositeOperation='source-in'
   g.fillStyle=col;g.fillRect(0,0,512,512)
   stamps.set(col,card)
  }
  const k=Math.floor(r(0,16))
  c.save();c.translate(x,y);c.rotate(a);c.globalAlpha=opacity
  c.drawImage(stamps.get(col),k%4*128,Math.floor(k/4)*128,128,128,-w/2,-h/2,w,h)
  c.restore()
 }
 const atlas=texture(1536,c=>{
  for(let j=0;j<36;j++){
   c.save();c.translate(j%6*256,Math.floor(j/6)*256)
   c.beginPath();c.rect(0,0,256,256);c.clip()
   const base=choose([2,3,3,3,4])
   c.fillStyle=chips[base];c.fillRect(0,0,256,256)
   // Overlapping washes break into short, opaque knife marks.
   for(let n=0;n<26;n++){
    const x=r(0,256),y=r(0,256),a=r(-.82,.82)
    const k=Math.max(0,Math.min(6,base+choose([-2,-1,-1,1,1,2])))
    dab(c,chips[k],x,y,r(85,237),r(42,148),a,.59)
    for(let i=0;i<6;i++)dab(c,chips[k],x+r(-46,46),y+r(-32,32),r(18,85),r(6,29),a+r(-.45,.45),.68)
   }
   // Interrupted mineral veins, worn lips and islands of lichen on joints.
   for(let n=0;n<4;n++){
    c.translate(256,0);c.rotate(Math.PI/2)
    for(let i=0;i<19;i++){
     const x=r(0,256)
     dab(c,chips[0],x,r(-2,10),r(26,113),r(5,23),r(-.16,.16),.56)
     if(i%3===0)dab(c,chips[6],x,r(6,21),r(28,82),r(3,11),r(-.22,.22),.85)
    }
    if(r()<.53){
     let x=r(5,251),y=3,dx=r(-7,7)
     for(let i=0;i<11;i++){
      dab(c,chips[0],x,y,12-i*.6,5,Math.atan2(5,dx),.67)
      y+=4;x+=dx;dx=.65*dx+r(-3,3)
     }
    }
    if(r()<(j%3===0?.26:.7)){
     const x=r(0,256),y=r(1,25)
     dab(c,moss[0],x,y,136,68,r(-.5,.5),.73)
     for(let i=0;i<44;i++){
      const a=r(0,TAU),d=r(0,1)
      dab(c,choose(moss),x+Math.cos(a)*d*68,y+Math.sin(a)*d*34,r(5,45)*(1-.5*d),r(4,22),r(-1,1),r(.55,.98))
     }
    }
   }
   for(let i=0;i<76;i++)dab(c,choose(chips),r(0,256),r(0,256),r(3,24),r(2,9),r(-1,1),.83)
   c.restore()
  }
 })
 brush.dispose()
 atlas.colorSpace=T.SRGBColorSpace
 atlas.anisotropy=4
 return atlas
}

export function stonework(standalone){
 const uv=[]
 function block(x,y,z,w,h,d,scale=1){
  const tile=Math.floor(r(0,36)),u=tile%6,v=Math.floor(tile/6)
  const tint=C(0xffffff).multiplyScalar(scale*r(.87,1.12))
  const joint=tint.clone().multiplyScalar(.46)
  const rim=tint.clone().multiplyScalar(1.12)
  const cut=Math.min(w,d)*r(.045,.13),bevel=Math.min(.024,h*.21,w*.07,d*.09)
  function point(dx,dz,dy){return V(x+dx,y+dy,z+dz)}
  const a=w/2,b=d/2
  const outline=[[-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut],[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut]]
  const upper=outline.map(([p,q])=>point(p*(1-bevel/a),q*(1-bevel/b),r(-.004,.004)))
  const edge=outline.map(([p,q])=>point(p,q,-bevel*r(.73,1.26)))
  const low=outline.map(([p,q])=>point(p,q,-h))
  function face(A,B,D,ca,cb,cd,side=0){
   tri(A,B,D,ca,cb,cd)
   for(const p of [A,B,D]){
    const s=side===2?(p.z-z)/d:(p.x-x)/w
    const t=side?(p.y-y)/h+.5:(p.z-z)/d
    uv.push((u+.5+.96*s)/6,1-(v+.5+.96*t)/6)
   }
  }
  const center=point(0,0,0)
  for(let i=0;i<8;i++){
   const j=(i+1)%8,side=(i===2||i===6)?2:1
   face(upper[i],center,upper[j],tint,tint,tint)
   face(upper[i],upper[j],edge[i],rim,rim,tint)
   face(edge[i],upper[j],edge[j],tint,rim,tint)
   face(edge[i],edge[j],low[i],tint,tint,joint,side)
   face(low[i],edge[j],low[j],joint,tint,joint,side)
   if(i>0&&j)face(low[0],low[i],low[j],joint,joint,joint)
  }
 }
 function row(a,b,y,z,d,h,size,offset=0){
  let x=a
  while(x<b-.001){
   let w=size*(x===a&&offset?.54:r(.74,1.24))
   if(b-x-w<.41*size)w=b-x
   block(x+w/2,y+r(-.006,.006),z,w-.011,h,d-.009)
   x+=w
  }
 }
 function paving(a,b,z,d,y){
  const rows=Math.max(1,Math.round(d/.48)),step=d/rows
  for(let i=0;i<rows;i++)row(a,b,y,z-d/2+(i+.5)*step,step,.132,.78,i%2)
 }
 if(standalone)paving(-1.85,1.85,0,2.46,.136)
 else{
  function wall(a,b,y,z,h,d){
   const n=Math.ceil(h/.35)
   for(let j=0;j<n;j++)row(a,b,y+(j+1)*h/n,z,d,h/n,.58,j%2)
  }
  wall(-4.69,4.69,0,-.86,1.43,2.98)
  paving(-4.73,4.73,-.854,3.05,1.55)
  wall(-4.75,-4.23,0,1.58,1.55,1.91)
  for(const [a,b] of [[-4.36,-2.29],[2.29,4.36]]){
   wall(a,b,0,1.09,1.428,.96);paving(a,b,1.09,1.01,1.55)
  }
  for(const [a,b] of [[-3.86,-1.48],[1.39,3.96]]){
   wall(a,b,0,2.436,.394,1.99);paving(a,b,2.46,2.07,.51)
  }
  paving(-1.48,1.39,2.955,1.02,.51)
  function flight(x,w,top,z,n,step,rise,spines){
   for(let j=0;j<n;j++){
    const y=top-j*rise,v=z+(j+.5)*step
    row(x-w/2,x+w/2,y,v,step+.009,y,1.04,j%2)
    for(const u of spines)block(x+u,y+.036,v,.176,.11,step-.004,1.14)
   }
  }
  flight(0,4.66,1.55,.659,8,.232,.13,[-2.24,-.986,.986,2.24])
  flight(-.09,2.85,.51,3.45,4,.225,.1275,[-1.33,1.33])
  for(let j=0;j<6;j++){
   const z=4.5+.298*j
   for(let k=-2;k<=2;k++){
    if(j>3&&r()<.22)continue
    const x=-.09-.68*(z-4.32)**1.45+(k+.26*(j%2))*.51
    block(x,.102-.01*j+r(-.009,.009),z,.499,.09,.285)
   }
  }
 }
 return new T.Float32BufferAttribute(uv,2)
}

export function paintStone(mesh,uv){
 mesh.geometry.setAttribute('uv',uv)
 mesh.userData.draft.setAttribute('uv',uv)
 const mat=mesh.material
 mat.uniforms.paintAtlas={value:stonePaint()}
 mat.vertexShader='varying vec2 stoneUV;\n'+mat.vertexShader.replace('void main(){','void main(){stoneUV=uv;')
 mat.fragmentShader='varying vec2 stoneUV; uniform sampler2D paintAtlas;\n'+mat.fragmentShader
}
