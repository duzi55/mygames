import {V,tint,roller,TAU} from './mason.js'

// Sparse curved stems catch the sun over the broken ochre at the edge.
export function oats(dab){
 const r=roller(56636),{sin,cos}=Math
 for(const [x,z,n,h] of [
  [-4.67,3.72,21,.66],[-3.654,4.346,12,.474],[-5.22,-1.849,24,.577],
  [.992,4.304,18,.563],[2.37,4.16,24,.58],[4.793,2.492,14,.608],
  [5.402,-.621,13,.541],[4.281,-3.169,24,.683],[-1.63,-3.672,16,.58]
 ]){
  for(let j=0;j<n;j++){
   const xx=x+r(-.446,.399),zz=z+r(-.262,.264),ht=h*r(.536,1.072)
   const dx=r(-.286,.03),dz=r(-.09,.11),a=r(0,TAU)
   const axis=V(cos(a),r(.47,1.),sin(a)).normalize()
   const along=V(cos(a+.8),.02,sin(a+.8))
   const tone=tint(j%3===0?0xceb055:0xe1b955,r(.839,1.077))
   const stem=t=>V(xx+dx*t**1.61,.052+t*ht,zz+dz*t*t)
   for(let i=0;i<3;i++){
    const p=stem(i/3),q=stem((i+1)/3)
    const u=q.clone().sub(p).multiplyScalar(1.369)
    const width=r(.012,.022)
    dab(p.clone().lerp(q,.5),u,V(width,0,0),axis,tone)
    dab(p.clone().lerp(q,.5),u,V(0,0,width),axis,tone)
   }
   const u=V(dx*.69,ht*.352,dz*.62)
   const tip=stem(.971)
   dab(tip.clone().addScaledVector(u,.383),u,along.clone().multiplyScalar(.053),axis,tone)
   for(let k=0;k<4;k++){
    const dir=u.clone().multiplyScalar(.377).addScaledVector(along,.039*(k%2?1:-1))
    const v=along.clone().multiplyScalar(.042)
    dab(tip.clone().addScaledVector(u,k*.208),dir,v,axis,tint(tone,r(.94,1.181)))
   }
  }
 }
}
