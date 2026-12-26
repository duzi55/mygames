import * as T from 'three'
import {dryStroke} from './dry-stroke.js'

const straw=[
 '665c31 7b6b36 817343 726438 716f40 97844c',
 '948646 9c8740 af9349 b29748 938141 ab9142',
 'ba9443 c69741 b38c43 cba350 c39a49 d3a353',
 'e2a84d d8a447 dcb159 eab454 e5ae4c e9bd62',
 'ebbd60 f6ce75 f8cb6d f3cb7f eaba65 f3be5c',
 'f5d48f f9d684 ffd992 ffde92 f8cb79 f8d78f',
 'ffe5a4 fbe5aa ffeab8 f8d592 f8dc94 f9db9a'
]
const green=[
 '263e32 344832 354836 394c28 444e29 374924',
 '3a582c 536534 425e30 495b32 555934 606833',
 '596d37 5a703b 677339 646d3b 6d7636 7c793e',
 '738844 6c813c 777c37 828844 858944 8a9049',
 '949c48 9a9b51 92a158 a9a451 ada05a a9964a',
 'b6aa59 b5b256 c8b06b c3b462 c9b55e bec76b',
 'e3c477 d3bd6c d7c776 dbcc7a d5c964 d1bb64'
]

// Work in metres, once, before lighting. The height at a brush centre
// determines its bearing and the family of colours, never a light direction.
// Neighbouring tiles of the same scale sample the same lattice past the rim.
export function slopeWash({bounds,metresPerUnit:m,floorY,params}){
 const {seed,strokeScale,groundStyle,ochre}=params
 const [x0,z0,x1,z1]=bounds.map(v=>v*m)
 const span=Math.max(x1-x0,z1-z0)
 const step=strokeScale*Math.max(1,2**Math.ceil(Math.log2(span/128)))
 const tile=document.createElement('canvas')
 const resolution=Math.min(32,1536/span)
 tile.width=Math.max(2,Math.round((x1-x0)*resolution))
 tile.height=Math.max(2,Math.round((z1-z0)*resolution))
 const c=tile.getContext('2d',{willReadFrequently:true})
 const colors=(groundStyle?straw:green).map(s=>s.split(' '))
 c.fillStyle='#'+colors[3][1];c.fillRect(0,0,tile.width,tile.height)
 let state
 const r=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const stamp=dryStroke(c,x0,z0,resolution,3/resolution,r,true)
 const {sin,cos,min,max}=Math
 const elevation=(x,z)=>floorY(x/m,z/m)*m
 for(const [spacing,size,opacity] of [[3.3,12,1],[1.84,6.4,1],[1.22,3.1,1],[1.03,1.56,.94]]){
  const cell=spacing*step,pad=size*step*1.3
  for(let i=Math.floor((x0-pad)/cell);i*cell<x1+pad;i++){
   for(let j=Math.floor((z0-pad)/cell);j*cell<z1+pad;j++){
    state=seed^Math.imul(i,507213547)^Math.imul(j,842939941)^Math.imul(size*100,72553487)
    const x=(i+r())*cell,z=(j+r())*cell
    const extent=size*step*r(.57,1.53)
    const thick=extent*r(.13,.374)
    if(x<x0-extent||x>x1+extent||z<z0-extent||z>z1+extent)continue
    const delta=extent*.35
    const h=elevation(x,z)
    const grade=(elevation(x+delta,z)-elevation(x-delta,z))/(2*delta)
    const a=.24*sin(.29*z+.064*x)+.155*cos(.73*x+.1*z)-.20*grade
    const turn=a+r(-.14,.14)+(r()<.15?r(-.81,.74):0)
    const strip=sin(.236*x-.36*z+.83*sin(.255*z))+.41*cos(.43*x+.67*z)
    const valley=.67*sin(.12*x+.093*z+.7)+.43*sin(.103*x-.147*z+1.)
    const dry=2.63+(ochre-35)*.047+.52*strip+.59*valley+1.84*max(-1,min(1,.34-h*.31))
    const index=min(6,max(0,Math.round(dry+r(-.71,.73)+(r()<.115?r(-1.85,1.53):0))))
    const brush=colors[index]
    stamp(x,z,extent,thick,turn,'#'+brush[Math.floor(r(0,brush.length))],opacity*r(.88,1))
    // The split edge of a loaded flat brush leaves a few parallel tracks.
    if(size<8&&r()<.37){
     const dryEdge=colors[min(6,max(0,index+(r()<.49?2:-2)))]
     const ink='#'+dryEdge[Math.floor(r(0,dryEdge.length))]
     const lip=r(-.57,.57)*thick
     for(let k=0;k<3;k++){
      const s=r(-.2,.2)*extent,t=lip+k*.047*thick
      stamp(x+s*cos(turn)-t*sin(turn),z+t*cos(turn)+s*sin(turn),
       r(.31,.98)*extent,r(.036,.128)*thick,turn+r(-.058,.058),ink,r(.59,.98))
     }
    }
   }
  }
 }
 const map=new T.CanvasTexture(tile)
 map.flipY=false;map.anisotropy=4
 return map
}

// Local soil and moss around roots or stone bases. No beam or directional
// offset: the scene's depth map casts the changing shadow over this paint.
export function soilBrush({mesh,bounds:[x0,z0,x1,z1],metresPerUnit:m},seed){
 const map=mesh.material.uniforms.slopeInk.value
 if(!map)return
 const canvas=map.image,unit=canvas.width/(x1-x0)
 const ctx=canvas.getContext('2d')
 ctx.setTransform(1,0,0,canvas.height/(z1-z0)/unit,0,0)
 let state
 const r=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const stamp=dryStroke(ctx,x0,z0,unit,3/unit,r,true)
 const colors=['#544832','#665834','#82803f','#9e8340','#978a47','#b09b51']
 return (x,z,radius,weight=1)=>{
  state=seed^Math.imul(Math.floor(x*m*100),91732049)^Math.imul(Math.floor(z*m*100),7542799)
  const strokes=weight<.4?1:26
  for(let i=0;i<strokes;i++){
   const distance=i===0?0:r(.28,1.99),angle=r(0,6.283)
   const s=distance*radius,t=radius*r(1.39,3.3)/(1+.75*distance)
   const k=Math.min(5,Math.floor(2.1*distance+r(0,2.3)))
   stamp(x+s*Math.cos(angle),z+s*Math.sin(angle),t,t*r(.13,.47),
    r(-.47,.47),colors[k],weight*(.89-.26*distance))
  }
  map.needsUpdate=true
 }
}
