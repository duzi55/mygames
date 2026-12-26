import {emitter} from '../../src/lighting/local-lights.js'
import {byId} from '../catalog.js'
import * as T from 'three'
import {V,C,sin,cos,pow,sqrt,abs,floor,exp,min,max,TAU,r,choose,sat,sun,palette,scene,tri,texture,glowing} from '../../src/materials/batches.js'
import {autumn} from '../../src/materials/brush.js'
import {entrance} from './canvas.js'
import {stonesForFire,dab} from '../../src/environment/land.js'
function bar(a,b,w,tint,n=6){
 const dir=b.clone().sub(a).normalize(),u=V().crossVectors(dir,abs(dir.y)>.94?V(1,0,0):V(0,1,0)).normalize()
 const v=V().crossVectors(u,dir).normalize()
 const radial=t=>u.clone().multiplyScalar(cos(t)*w).addScaledVector(v,sin(t)*w)
 for(let i=0;i<n;i++){
  const x=radial(TAU*i/n),y=radial(TAU*(i+1)/n)
  const A=a.clone().add(x),B=a.clone().add(y),D=b.clone().add(x),E=b.clone().add(y)
  const col=C(tint).multiplyScalar(.85+.36*cos(TAU*i/n))
  tri(A,B,D,col);tri(B,E,D,col);tri(A,B,a,C(tint));tri(D,E,b,C(tint))
 }
}
export function tent(power=byId['camp.tent'].defaults.lightPower){
 const angle=-.66
 const local=(x,y,z)=>V(2.55+cos(angle)*x+sin(angle)*z,.255+y,.55+cos(angle)*z-sin(angle)*x)
 const back=(x,y)=>local(x,y,-1.08)
 const wood=0x613326
 for(const s of [-1,1]){
  const d=back(1.23*s,0)
  tri(back(0,1.86),d,back(0,0),C(0xdc7223),C(0xb55623),C(0xffaf37))
  const shape=(q,t)=>local(s*(q*1.295+.043*sin(q*3.14)),1.91*(1-q)-.115*sin(t*3.14)-.068*sin(q*3.14),1.18-2.42*t)
  for(let i=0;i<16;i++)for(let j=0;j<12;j++){
   const q=i/16,t=j/12
   const tint=(v,u)=>{
    const k=(.22+.78*sin(v*3.14)**.88)*(.39+.61*sin(u*3.14))
    return autumn(.39+.49*k).lerp(C(0xffdf8d),.78*k*k).multiplyScalar(.97+.042*cos(v*29))
   }
   const A=shape(q,t),B=shape(q+1/16,t),D=shape(q,t+1/12),E=shape(q+1/16,t+1/12)
   const c=tint(q,t),e=tint(q+1/16,t+1/12)
   tri(A,B,D,c,e,tint(q,t+1/12));tri(B,D,E,tint(q+1/16,t),c,e)
   for(let k=0;k<5;k++){
    const v=q+r(0,1/16),u=t+r(0,1/12)
    const p=shape(v,u).add(V(.009*s,.005,.008*s))
    dab(p,r(.085,.205),r(.029,.083),r(-.6,.15),tint(v,u).multiplyScalar(r(.83,1.12)))
   }
   if(j===0||j===11)bar(j?D:A,j?E:B,.025,0xf9b753)
   if(i%8===0||i===15)bar(i===15?B:A,i===15?E:D,.011,0x9e4225)
  }
  for(let i of [-1,1]){
   const peg=local(1.57*s,0,1.37*i)
   bar(peg,peg.clone().add(V(.034,.19,.016)),.028,wood)
   bar(local(s*.79,.65,1.16*i),peg.clone().add(V(.01,.13,0)),.009,0xffcf7c,4)
   bar(local(1.26*s,.0,1.22*i),local(-.104*s,2.06,1.22*i),.033,wood)
  }
 }
 bar(local(0,1.91,1.29),local(0,1.91,-1.3),.037,wood)
 entrance(local,bar)
 // Ridge lantern.
 bar(local(0,1.88,1.23),local(0,1.52,1.23),.009,wood)
 glowing(power,()=>bar(local(0,1.28,1.23),local(0,1.51,1.23),.091,0xfffaac))
 for(let h of [1.27,1.5])bar(local(0,h,1.23),local(0,h+.038,1.23),.11,0x73351a)
 const center=local(0,1.395,1.23)
 emitter(scene,center,0xffbf60,1.35,1.86,{power})
 return center
}
export function camp(fireOnly=false,flame=byId['camp.fire'].defaults.flame){
 const fixed=fireOnly?[{p:V(.81,.65,2.11),size:2.12}]:[{p:tent(),size:1.04},{p:V(.81,.65,2.11),size:2.12}]
 const hearth=emitter(scene,fixed[fireOnly?0:1].p,0xff8b32,2.55*flame,2.16)
 stonesForFire()
 for(let i=0;i<6;i++){
  const a=TAU*i/6,v=V(cos(a),0,sin(a))
  bar(V(.81,.34,2.11).addScaledVector(v,.37),V(.81,.53,2.11).addScaledVector(v,-.21),.075,0x66251b)
 }
 // Suspended string of bulbs.
 const pole=V(1.80,2.21,1.52)

 if(!fireOnly)for(const end of [V(2.95,3.05,-1.76),V(4.42,1.94,-.85)]){
  const begin=end.x<3?pole:V(2.95,3.05,-1.76)
  let prev=begin,first
  for(let j=1;j<=22;j++){
   const p=begin.clone().lerp(end,j/22)
   p.y-=sin(Math.PI*j/22)*(end.x<3?.25:.25)
   bar(prev,p,.009,0x221e2d,4);prev=p
   if(j%2===0&&j<22){
    const bulb=p.clone().sub(V(0,.081,0))
    bar(p,bulb,.015,0x462934)
    first??=bulb
    if(j===20)emitter(scene,first,0xffcc73,.78,1.34,{span:bulb.clone().sub(first)})
    fixed.push({p:bulb,size:.53,bulb:true})
   }
  }
 }
 const fires=[]
 for(let j=0;j<10;j++){
  const g=new T.IcosahedronGeometry(1,0)
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
   const y=pos.getY(i),s=1-y*.65
   pos.setXYZ(i,pos.getX(i)*s+.27*y*y,y*1.33,pos.getZ(i)*s)
  }
  const f=new T.Mesh(g,new T.MeshBasicMaterial({color:choose([0xff6816,0xffb315,0xffeb69,0xffac09])}))
  scene.add(f)
  fires.push(f)
 }
 // Camera-facing additive glow with a separate bright core.
 const tex=texture(128,(c,s)=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [f,v] of [[0,1],[.086,.99],[.101,.65],[.17,.33],[.4,.09],[1,0]])g.addColorStop(f,'rgba(255,255,255,'+v+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const glows=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),fixed.length+(fireOnly?17:122))
 const bug=[]
 for(let i=0;i<glows.count;i++){
  const a=r(0,TAU),radius=r(2.4,6.23)
  bug.push({x:cos(a)*radius,z:sin(a)*radius*.72,y:r(.57,2.52),s:r(.22,.53),a:r(0,TAU)})
  glows.setColorAt(i,C(i<fixed.length?(fixed[i].bulb?0xffcb52:0xff7312):i<fixed.length+17?0xff9b30:choose([0xffdc49,0xffae26,0xffcd46])))
 }
 glows.userData.billboard=true
 glows.frustumCulled=false;glows.renderOrder=4;scene.add(glows)
 const obj=new T.Object3D()
 return (t,camera)=>{
  hearth.intensity=2.55*flame*(1+.075*sin(7*t)+.045*sin(10.92*t))
  hearth.position.y=.45+flame*(.19+.026*sin(7*t))
  fires.forEach((f,j)=>{
   const rate=t*7+j*11
   const h=flame*(.238+.085*sin(rate)+.07*sin(rate*1.56))
   f.position.set(.81+.125*sin(j*5)+.05*sin(rate),.45+h*.59,2.11+.143*cos(j*5))
   f.rotation.z=.32*sin(rate)
   f.scale.set(.09,h,.115)
  })
  obj.quaternion.copy(camera.quaternion)
  bug.forEach(({x,z,y,s,a},i)=>{
   if(i<fixed.length){
    const {p,size}=fixed[i]
    obj.position.copy(p).addScaledVector(camera.position.clone().normalize(),i<2?.19:.045)
    obj.scale.setScalar(size*(1+.033*cos(10*t)))
   }else if(i<fixed.length+17){
    const k=(t*(.64+s)+a)%1
    obj.position.set(.81+x*.044*k+.062*sin(k*11+a),.49+k*(1.1+s),2.11+.08*z*k)
    obj.scale.setScalar(.18*(1-k))
   }else{
    obj.position.set(x+.21*sin(t*1.14+a),y+.13*cos(t*1.49+a),z+.19*cos(a+t*.85))
    obj.scale.setScalar(.05+s*(.5+.5*sin(a+t*(.97+s*2)))**1.30)
   }
   obj.updateMatrix();glows.setMatrixAt(i,obj.matrix)
  })
  glows.instanceMatrix.needsUpdate=true
 }
}
