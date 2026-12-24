import {V,C,sat,sin,cos,TAU} from '../presets/风格化的树/common.js'
import {renderMarks} from '../presets/风格化的树/trees.js'

// Follow the actual rim by arc length. Each stroke lies across the last strip
// of grass, in its own tangent plane. No contour mesh or camera-space vignette.
export function dryBrush(brush,unit){
 let seed=629877
 function roll(a=0,b=1){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return a+(b-a)*seed/4294967296
 }
 const pts=[],cols=[],dirs=[],sizes=[],paper=C(0xfffcf1)
 function dab(x,y,z,w,h,a,c,dx=0,dz=0){
  pts.push(x,y,z);cols.push(...c)
  dirs.push(dx,0,dz,-1)
  sizes.push(w,h,a,Math.floor(roll(0,16)))
 }
 function rim(curve,tint){
  let last=curve(0),length=0
  for(let step=1;step<=1200;step++){
   const next=curve(step/1200)
   const dist=next.distanceTo(last),count=Math.ceil(dist/(unit*.029))
   for(let k=0;k<count;k++){
    const f=k/count,{x,y,z}=last.clone().lerp(next,f)
    const c=tint(x,z)
    if(!c)continue
    const s=(length+dist*f)/unit
    const axis=Math.atan2(next.z-last.z,next.x-last.x)-TAU*.25
    const slope=Math.max(-.58,Math.min(.58,(next.y-last.y)/Math.max(.0001,Math.hypot(next.x-last.x,next.z-last.z))))
    const dx=-slope*sin(axis),dz=slope*cos(axis)
    const sweep=.55+.23*sin(s*2.31)+.15*sin(s*5.71)+.09*sin(s*14)
    const span=.16+.65*sweep
    const heading=axis+.36*sin(2*s)+.17*cos(s*8)
    function spray(d,w,h,mix,angle){
     const px=cos(heading)*d*unit,pz=sin(heading)*d*unit
     const shade=roll(.78,1.19)
     dab(x+px,y+.025*unit+px*dx+pz*dz,z+pz,unit*w,unit*h,angle,
      c.clone().multiplyScalar(shade).lerp(paper,sat(mix)),dx,dz)
    }
    // Broken colour carries through the silhouette; beyond it, clusters
    // narrow into small flecks separated by islands of untouched paper.
    for(let j=0;j<4;j++){
     const d=roll(-.19,.56)*span
     spray(d,roll(.21,.48),roll(.11,.26),.026+Math.max(0,d)*.43,heading+roll(-.67,.67))
    }
    const d=span*roll(.31,1)
    spray(d,roll(.13,.41),roll(.065,.17),roll(.10,.36)+d*.32,heading+roll(-.42,.42))
    if(roll()<.23*sweep){
     const reach=d+roll(.15,.54)
     for(let j=0;j<3;j++){
      const w=roll(.052,.221)
      spray(reach+roll(-.086,.11),w,w*roll(.27,.68),roll(.22,.67),heading+roll(-.57,.57))
     }
    }
   }
   length+=dist;last=next
  }
 }
 function finish(){
  const mesh=renderMarks(pts,cols,dirs,sizes,brush)
  // Don't let sparse flecks affect orbit centre or disappear during motion.
  mesh.userData.fixed=false
 }
 return {rim,dab,roll,finish}
}
