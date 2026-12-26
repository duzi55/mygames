import * as T from 'three'
import {dryStroke} from './dry-stroke.js'

// Follow a long winding footpath with twelve overlapping windows in
// world space. All windows share a texel grid, even at a switchback.
// Offsets are whole pixels so the two copies of a seam line up.
const columns=3,rows=4,pages=columns*rows,inset=3/64
function pageWindows(map){
 const {data,width,height}=map.image
 const centers=[]
 let widest=0
 for(let i=0;i<pages;i++){
  const top=Math.max(0,Math.floor((i-.06)*height/pages))
  const bottom=Math.min(height,Math.ceil((i+1.06)*height/pages))
  let left=width,right=0
  for(let j=top;j<bottom;j++)for(let k=0;k<width;k++){
   if(data[(j*width+k)*2]===255)continue
   left=Math.min(k,left)
   right=Math.max(k+1,right)
  }
  centers.push((left+right)*.5/width)
  widest=Math.max(widest,right-left)
 }
 const zoom=width/Math.min(width,Math.max(8,widest+12))
 return new Float32Array(centers.flatMap(mid=>[Math.round((mid*zoom-.5)*1024)/1024,zoom]))
}

// Compute derivatives before warping the grain or remapping to another
// window. A jump in atlas coordinates is not a change of distance.
export const trailLookupGLSL=`
 #ifdef TRAIL_COLUMNS
  uniform vec2 trailWindows[${pages}];
 #endif
 vec3 trailSample(sampler2D ink,vec2 uv,vec2 plane){
  #ifdef TRAIL_COLUMNS
   float page=clamp(floor(uv.y*${pages}.),0.,${pages-1}.);
   vec2 span=trailWindows[int(page)];
   vec2 cell=vec2(mod(page,${columns}.),floor(page/${columns}.));
   vec2 axis=vec2(${columns}.,${rows}.);
   vec2 local=vec2(uv.x*span.y-span.x,${inset}+(${pages}.*uv.y-page)*${1-2*inset});
   vec2 tile=(cell+clamp(local,.004,.996))/axis;
   vec2 scale=vec2(span.y,${pages*(1-2*inset)})/axis;
   return textureGrad(ink,tile,dFdx(plane)*scale,dFdy(plane)*scale).rgb;
  #else
   return texture2D(ink,uv).rgb;
  #endif
 }
`

const {sin,cos}=Math
export function trailNoise(x,z){
 return .53*sin(17*x+9*z+sin(16*z))+.29*cos(51*z-23*x)+.18*sin(63*x+42*z)
}

// A path contributes pigment only, never elevation or a baked shadow. Pick
// colour from the centre of the dab, then let its whole footprint overlap
// the bank. A hard distance clip would slice every stroke at the road edge.
export function trailInk({
 style,seed,bounds,metresPerUnit:m,site,stoneAt,stoneCount=0,
 scatter=bounds,random,texture,strokeScale=1,compact=false,extended=false,footprint
}){
 const [x0,z0,x1,z1]=bounds,[left,top,right,bottom]=scatter
 const width=x1-x0,depth=z1-z0
 const canvas=texture?.image??document.createElement('canvas')
 // Give the longer axis more samples on a landscape. Do not stretch a
 // short swatch to cover a much larger area: keep the loads per m².
 const paged=!!footprint&&extended&&depth*m>54&&depth>width*2.5
 const windows=paged?pageWindows(footprint):null
 const w=paged?3072:Math.min(extended&&width>depth?4096:2048,Math.max(2,Math.ceil(width*m*128)))
 const h=Math.min(extended&&width<=depth?4096:2048,Math.max(2,Math.ceil(depth*m*128)))
 if(canvas.width!==w||canvas.height!==h){
  texture?.dispose()
  canvas.width=w;canvas.height=h
 }
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const unit=paged?1024*windows[1]/width:w/width,k=(paged?6.14:5.8)/m,sizeScale=k*style.stamp*strokeScale
 const coverage=Math.min(extended?27:3,width*depth/(2.88*sizeScale)**2)
 const colors=style.colors.map(s=>s.split(' '))
 let state=seed
 const r=random??((a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296))
 const pick=i=>'#'+colors[i][Math.floor(r()*colors[i].length)]
 ctx.setTransform(1,0,0,1,0,0)
 ctx.fillStyle=style.ground;ctx.fillRect(0,0,w,h)
 ctx.scale(1,h/(depth*unit))
 const load=dryStroke(ctx,x0,z0,unit,.003*k,r,compact)
 // Share one seeded stroke on either side of a boundary. There is no
 // resampling or warp in the direction the path turns.
 function imprint(x,z,len,span,angle,tint,alpha){
  const base=state
  const dz=(z-z0)*pages/depth
  const pad=len*pages/depth+inset/(1-2*inset)
  const start=Math.max(0,Math.floor(dz-pad))
  const last=Math.min(pages-1,Math.floor(dz+pad))
  const size=w/columns
  const scale=size*(1-2*inset)*pages/(depth*unit)
  for(let j=start;j<=last;j++){
   state=base
   const col=size*(j%columns),row=size*Math.floor(j/columns)
   const sx=-size*windows[j*2],sz=size*(inset-j*(1-2*inset))
   const px=(x-x0)*unit+sx,pz=(z-z0)*unit*scale+sz
   const clip=Math.min(px,size-px)<len*unit||Math.min(pz,size-pz)<len*unit*scale
   if(clip){
    ctx.save();ctx.resetTransform();ctx.beginPath();ctx.rect(col,row,size,size);ctx.clip()
   }
   ctx.setTransform(1,0,0,scale,col+sx,row+sz)
   load(x,z,len,span,angle,tint,alpha)
   if(clip)ctx.restore()
  }
 }
 const stroke=paged?imprint:load
 // Independent seeds per stamp keep the rest of the ground still while
 // editing one bend. A caller may supply its own continuous seeded stream.
 let stamp=0
 for(const [count,size,opacity] of [[4300,.124,.99],[9950,.063,.96],[15300,.026,.61],[18000,.008,.43]]){
  for(let i=0;i<Math.round(count*coverage);i++){
   state=seed^Math.imul(++stamp,2654435761)
   const x=r(left,right),z=r(top,bottom),sample=site(x,z)
   if(!sample)continue
   const broad=trailNoise(x/k,z/k),fine=trailNoise(x/k*3.3,z/k*2.1)
   const shoulder=sample.edge/k+style.roughness*(.036*broad+.031*fine+r(-.022,.024))
   const field=shoulder>0
   let pal=field?2:1
   if(field&&sample.dry+.33*fine>r(.24,.92))pal=3
   if(field&&broad+.22*fine<-.41&&r()<.68)pal=0
   if(!field&&(fine<-.38||broad+fine*.82>.94)&&r()<.62)pal=4
   if(!field&&r()<.061)pal=0
   if(Math.abs(shoulder)<(paged?.043:.042)&&r()<(paged?.33:.27))pal=2
   if(field&&sample.litter&&r()<sample.litter)pal=0
   const len=size*sizeScale*r(.61,1.78)
   stroke(x,z,len,len*r(.112,paged?.38:.33),style.grain+style.scatter*broad+r(-.31,.24),pick(pal),opacity*r(.76,1))
  }
 }
 for(let i=0;i<Math.round(stoneCount*style.chips);i++){
  state=seed^Math.imul(i+1,83492791)
  const [x,z]=stoneAt(r)
  const len=r(.002,.024)*r(.2,1)*k,alpha=r(.52,.98)
  const c=r()<.68?4:0
  stroke(x,z,len,len*r(.14,.38),r(-.14,.41),pick(c),alpha)
  if(r()<.42)stroke(x,z-.002*k,len*.68,.0013*k,r(-.12,.28),style.fleck,alpha*.74)
 }
 // The verge can add small broken contacts at actual plant roots.
 function scumble(x,z,h){
  state=seed^Math.imul(Math.floor(x*m*103),48611)^Math.imul(Math.floor(z*m*103),87131)
  stroke(x-.51*h,z+.21*h,h*3.2,h*.95,.15,pick(2),.71)
  stroke(x-.32*h,z+.17*h,h*2.,h*.42,.1,style.contact,.68)
  stroke(x+.61*h,z+.13*h,h*2.3,h*.38,-.09,pick(2),.76)
 }
 const map=texture??new T.CanvasTexture(canvas)
 map.flipY=false;map.anisotropy=4;map.needsUpdate=true
 return {map,scumble,paged,windows}
}
