// Each species supplies its own growth habit. Only geometry buffers, leaf
// projection and the shared solar pass are common to all three.
import {V,TAU,cos,sin,r,resetSeed,palette,scene,texture,branchOwner,solids} from '../../src/materials/batches.js'
import {wood} from './trees.js'
import {fir,renderMarks} from '../../src/materials/brush.js'
import {paletteRow} from '../../src/lighting/light.js'
import {recipe} from '../../library/catalog.js'

const cedar=palette('211f27 30262a 423131 604136 906043 de914c ffc571')
const spruce=palette('172938 1e3c42 265056 316967 588473 88a583 b4c398')
const needles=palette('13232c 173337 204746 2e5a48 3d714c 638547 a7af57')

// Sixteen cut-out sprays. The stem runs along local X, which renderMarks
// projects along the bough. Split, tapered tips keep the edge broken.
function needleAtlas(){
 resetSeed(73189)
 return texture(768,c=>{
  for(let i=0;i<16;i++){
   c.save()
   c.translate(192*(i%4+.5),192*(Math.floor(i/4)+.5))
   c.beginPath();c.rect(-91,-91,182,182);c.clip()
   c.fillStyle='white'
   function blade(x,y,dx,dy,w){
    const a=Math.atan2(dy,dx),d=Math.hypot(dx,dy)
    c.save();c.translate(x,y);c.rotate(a)
    c.beginPath();c.moveTo(0,0)
    c.quadraticCurveTo(.51*d,-w,d,0)
    c.quadraticCurveTo(.42*d,w*.67,0,0)
    c.fill();c.restore()
   }
   const curl=r(-16,16)
   blade(-86,0,169,curl,24)
   for(let j=0;j<30;j++){
    const f=j/30,x=-80+f*140,y=curl*f*f,side=j%2?1:-1
    const dx=r(26,61)*(1-f*.57),dy=side*r(38,82)*(1-f*.7)
    blade(x,y,dx,dy,r(19,33))
    for(let k=1;k<=5;k++){
     const t=k*.16
     blade(x+t*dx,y+t*dy,r(14,33),side*r(3,25),r(5,14))
    }
   }
   c.restore()
  }
 })
}

export function highlandTrees(plan,floorY=()=>0,brush=needleAtlas()){
 const points=[],ink=[],dirs=[],sizes=[],axes=[],radial=[]
 function dab(p,axis,u,v,size,ratio,angle,tone,ramp){
  points.push(...p);ink.push(paletteRow(ramp),tone,0)
  dirs.push(u,ramp===needles?-.56:-.34,v,1);axes.push(...axis,0);radial.push(u*.52,v*.52)
  sizes.push(size,size*ratio,angle,Math.floor(r(0,16)))
 }
 // Local frame at the bark. The wood swells where the branch joins
 // the trunk, then relaxes into a shallow curve under its own weight.
 function limb(at,width,steps,radial,collar=0){
  const path=[]
  for(let i=0;i<=steps;i++){
   const t=i/steps
   const radius=width*(.038+.962*(1-t)**1.23+collar*Math.exp(-t*21))
   path.push([...at(t),radius])
  }
  wood(path,false,radial,.045,cedar)
 }
 function deadwood(root,a,w,len,far){
  const u=cos(a),v=sin(a)
  const pitch=r(-.46,.11),bend=r(-.34,.32),roll=r(-.11,.11),drift=r(-.25,.25)
  const at=t=>{
   const side=t*t*drift+roll*t*sin(5*t)
   const h=t*(pitch+.46*Math.exp(-t*4.4)+bend*t)+.056*sin(t*6)*t
   return root.clone().addScaledVector(V(u*t-v*side,h,v*t+u*side),len)
  }
  const width=Math.min(w*.105,.042*len)
  limb(at,width,far?5:13,far?4:7,1.18)
  if(far)return
  // Side shoots leave the parent tangent gradually. Alternate the
  // branches around it, with a finer second fork on longer laterals.
  for(let i=0;i<4;i++){
   const t=.21+i*.17+r(-.065,.05)
   if(r()<.23)continue
   const start=at(t),forward=at(t+.02).sub(start).normalize()
   const b=a+(i%2?1:-1)*r(.57,1.58)
   const d=len*(1-t)*r(.48,.91),rise=r(-1.12,.83)
   const out=V(cos(b),rise,sin(b)).normalize(),sag=r(-.22,.12)
   const twig=f=>start.clone().addScaledVector(forward,d*f*(.55-.44*f))
    .addScaledVector(out,d*f*(.51+.34*f)).add(V(0,d*f*f*sag,0))
   const tipWidth=width*(1-t)*.65
   limb(twig,tipWidth,6,4)
   if(d>.21){
    const tip=twig(.52),off=V(u,r(-.92,.74),v)
    limb(f=>tip.clone().addScaledVector(out,d*f*.22).addScaledVector(off,d*f*f*.24),tipWidth*.46,4,3)
   }
  }
 }
 // A long branch bears smaller drooping fans.
 function spray(start,u,v,len,fall,far){
  const at=t=>start.clone().add(V(u*t*len,-fall*t-.095*len*sin(t*3.14),v*t*len))
  limb(at,Math.min(.063,.039*len),far?4:9,far?4:6,.73)
  for(let j=0;j<17;j+=far?3:1){
   const t=.18+j*.05,side=j%2?1:-1,reach=(1.14-t)*len*r(.17,.42)
   const p=at(t)
   for(let k=0;k<11;k+=far?3:1){
    const f=k/10,off=side*f*reach
    const q=p.clone().add(V(-v*off+u*f*.2,r(-.08,.09)-f*f*reach*.49,u*off+v*f*.2))
    const n=V(-v*side,r(-.6,1),u*side).normalize()
    dab(q,n,u-v*side*.62,v+u*side*.62,r(.24,.47)*(1.12-f*.56)*(far?1.9:1),r(.28,.57),r(-.21,.23),r(.05,.34),needles)
   }
  }
 }
 function redwood(x,z,{stature:H,spread:R,girth:w,skirt},far){
  const y=floorY(x,z),phase=r(0,TAU)
  // Concentric rings with no jitter or wind displacement on the bole.
  const line=[[-.28,1.68],[0,1.51],[Math.min(w*1.48,.66),1.15],[Math.min(1.89,H*.145),1.02]]
   .map(([h,k])=>[x,y+h,z,w*k])
  for(const t of [.16,.3,.44,.58,.72,.88,1])line.push([x,y+H*t,z,w*(1-.95*t*t)])
  wood(line,false,24,0,cedar)
  for(let i=0;i<8;i++){
   const a=phase+i*2.4,u=cos(a),v=sin(a),reach=w*r(1.97,2.61)
   const X=x+.54*reach*u,Z=z+.54*reach*v,endX=x+reach*u,endZ=z+reach*v
   wood([[x,y+w*r(2.2,3.4),z,w*.68],[X,floorY(X,Z)+w*.19,Z,w*.33],[endX,floorY(endX,endZ)-.045,endZ,.025]],false,7,.04,cedar)
  }
  const base=H*skirt
  // Stagger old branches along the bare trunk. Start just below
  // the bark, with fewer, shorter remnants near the ground.
  for(let j=0;j<7;j++){
   const a=phase+j*2.4+r(-.39,.39),t=(j+r(.1,.84))/7
   const h=base*(.29+.69*t),radius=w*(1-.95*(h/H)**2)
   const root=V(x+cos(a)*radius*.75,y+h,z+sin(a)*radius*.75)
   deadwood(root,a,w,Math.min(w,.355)*r(1.49,4.51)*(.57+.68*t),far)
  }
  for(let j=0;j<36;j++){
   const f=j/36,a=phase+j*2.4,u=cos(a),v=sin(a)
   const h=y+base+(H-base)*f,reach=R*(1-.9*f*f)*r(.64,1.16)
   spray(V(x,h,z),u,v,reach,r(-.36,.29),far||f>.54)
  }
  // A shaded pair of surviving low boughs with hanging branchlets.
  if(!far)for(const side of [-1,1]){
   const a=phase+(side===1?0:Math.PI),u=cos(a),v=sin(a)
   const start=V(x,y+base*(side===1?.85:.91),z)
   const len=R*.69
   spray(start,u,v,len,.21*len,false)
   for(let i=0;i<12;i++){
    const t=.27+i*.06,dir=i%2?1:-1
    const p=start.clone().add(V(u*t*len,-len*(.21*t+.095*sin(3.14*t)),v*t*len))
    const distance=r(.28,.53)*len*(1-.63*t)
    const b=a+dir*r(.55,1.27),du=cos(b),dv=sin(b)
    const at=f=>p.clone().addScaledVector(V(du*f,-f*(.21+.53*f),dv*f),distance)
    limb(at,.015,5,4)
    for(let k=0;k<12;k++){
     const f=k/12,d=k%2?1:-1
     const q=at(f).add(V(-dv*d*.051,r(-.043,.051),du*d*.051))
     dab(q,V(du,r(-.65,.47),dv),du-dv*d*.43,dv+du*d*.43,r(.16,.34),r(.29,.57),r(-.24,.24),r(.08,.35),needles)
    }
   }
  }
  // Fine roots split away from the fluted base. Sample the hill under
  // each cross section so the tips disappear into the bank.
  if(!far)for(let i=0;i<8;i++){
   const a=phase+i*2.4,turn=r(-.39,.39),len=r(1.49,2.38)
   const at=t=>{
    const angle=a+t*turn,k=w*(1+t*len)
    const X=x+cos(angle)*k,Z=z+sin(angle)*k
    return V(X,floorY(X,Z)+w*(1.35*(1-t)**6-.1*t),Z)
   }
   limb(at,w*r(.19,.28),11,7)
  }
 }
 // An airy pine grows in uneven whorls above a clear, fine cinnamon stem.
 function youngPine(x,z,{stature:H,spread:R,girth:w}){
  const y=floorY(x,z)
  wood([[x,y-.13,z,w*1.3],[x,y+H*.43,z,w*.78],[x,y+H,z,.014]],false,10,0,cedar)
  const tiers=[.359,.449,.536,.64,.693,.764,.839,.895,.957,.998]
  for(const [tier,f] of tiers.entries()){
   const count=tier<5?7:5
   for(let j=0;j<count;j++){
    const a=j*TAU/count+tier*2.4+r(-.21,.21),u=cos(a),v=sin(a)
    const len=R*(1.07-f)**.82*r(1.02,1.82)
    const h=y+H*f+r(-.155,.155),droop=r(.08,.39)
    const arm=t=>V(x+u*t*len,h+len*t*(.16*t-droop-.135),z+v*t*len)
    limb(arm,Math.min(.032,len*.027),8,5,.58)
    for(let k=0;k<13;k++){
     const t=.15+.067*k,side=k%2?1:-1
     const b=a+side*r(.52,1.23),du=cos(b),dv=sin(b)
     const reach=len*(1.32-t)*r(.23,.57)
     const root=arm(t),tip=root.clone().add(V(du*reach,-.32*reach,dv*reach))
     limb(f=>root.clone().lerp(tip,f).add(V(0,-.08*reach*sin(3.14*f),0)),Math.min(.012,reach*.04),3,3)
     const tint=r(.32,.49),s=.12+.145*len
     for(let m=0;m<6;m++){
      const f=m/5,p=root.clone().lerp(tip,f)
      p.y+=(r(-.13,.39)+.22*sin(j*3.1+k*.97))*s
      const n=V(du,r(-.4,.95),dv)
      dab(p,n,du,dv,s*r(1,1.56)*(1-.26*f),r(.31,.56),r(-.24,.27),tint+r(-.06,.07),fir)
     }
    }
   }
  }
  // Smaller sprays between whorls soften the outline without filling
  // the windows under the lower limbs. The top ends in a slender leader.
  for(let j=0;j<21;j++){
   const t=j/21,a=j*2.4,u=cos(a),v=sin(a)
   const h=y+H*(.44+.55*t),d=R*r(.17,.47)*(1-.75*t)
   const end=V(x+d*u,h+d*r(-.49,.32),z+d*v)
   wood([[x,h,z,.015],[...end,.003]],false,4)
   for(let k=0;k<13;k++){
    const q=V(x,h,z).lerp(end,r(.2,1.2))
    q.y+=r(-.08,.14)
    dab(q,V(u,r(-.4,.84),v),u,v,r(.25,.58)*(1-.48*t),.52,r(-.34,.36),r(.26,.48),fir)
   }
  }
  for(let j=0;j<18;j++){
   const a=j*2.4
   dab(V(x,y+H*(.978+.003*j),z),V(cos(a),.4,sin(a)),cos(a)*.2,sin(a)*.2,.23,.52,r(-.41,.41),.46,fir)
  }
 }
 // A narrow, pointed spire with downward sloping skirts. Distant
 // trees use fewer, broader marks on the same branch scaffold.
 function mistFir(x,z,{stature:H,spread:R,girth:w},far){
  const y=floorY(x,z)
  wood([[x,y-.18,z,w],[x,y+H*.58,z,w*.56],[x,y+H,z,.025]],false,8,0)
  const count=far?62:102
  for(let j=0;j<count;j++){
   const f=j/count,a=j*2.4,u=cos(a),v=sin(a)
   const len=R*(1-f*.96)*r(.74,1.26),h=y+H*(.19+.81*f)
   if(!far)wood([[x,h,z,.04],[x+u*len,h-.37*len,z+v*len,.009]],false,4)
   for(let k=0;k<(far?6:25);k++){
    const d=r(0,len),b=a+r(-.33,.33)
    const p=V(x+d*cos(b),h-.37*d+r(-.16,.16),z+d*sin(b))
    dab(p,V(u,r(-.5,.86),v),u,v,(.22+len*.59)*r(.7,1.4)*(far?1:.72),r(.38,.72),r(-.28,.28),r(.05,.25),spruce)
   }
  }
 }
 const forms={'tree.redwood':redwood,'tree.sun-pine':youngPine,'tree.mist-fir':mistFir}
 // No per-tree fade. All rigid wood shares a single transmission slot.
 branchOwner(0)
 for(const {id,x=0,z=0,params,far} of plan){
  const p=recipe(id,params).params
  resetSeed(p.seed)
  forms[id](x,z,p,far)
 }
 branchOwner(null)
 solids(true)
 scene.children.at(-1).material.defines.RIGID_BOLE=1
 renderMarks(points,ink,dirs,sizes,brush,true,false,axes,radial,true)
}
