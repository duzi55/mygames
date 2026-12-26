import * as T from 'three'

// Use an independent stream so loading water never advances a host's seed.
function randomRange(seed){
 return (lo,hi)=>{
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  return lo+(hi-lo)*(seed/4294967296)
 }
}

// Paint shapes in four channels. Red is a broad flat
// brush, alpha a smaller broken one. Green groups them into washes.
// Blue holds separate calligraphic tips used only on the lip of a wave.
function canvasLayer(n,background){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const c=canvas.getContext('2d',{willReadFrequently:true})
 c.fillStyle=background
 c.fillRect(0,0,n,n)
 return c
}

function stamp(c,n,x,y,length,angle,k,strokes){
 c.fillStyle=typeof k==='number'?'rgb('+Math.round(k)+',0,0)':k
 const b=length*.89
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const u=x+i*n,v=y+j*n
  if(u< -b||v< -b||u>n+b||v>n+b)continue
  c.setTransform(1,0,0,1,u,v)
  c.rotate(angle)
  c.fill(strokes)
 }
}

// A flat brush turned onto its edge. Separate ends cut into an
// otherwise continuous area of pigment, like the broken pine sprays.
function block(length,width,r){
 const path=new Path2D()
 const skew=r(-.24,.24),bow=r(-.55,.47)*width
 for(let i=0;i<9;i++){
  const t=(i-4)*.125
  const x=length*(-.455+t*skew+r(-.061,.101)+t*t*.316)
  const u=length*(.423+t*skew+r(-.098,.159)-t*t*.26)
  const y=width*(t+r(-.055,.036))
  const v=y*.67+width*r(-.058,.058)
  const w=width*r(.077,.177)
  path.moveTo(x,y)
  path.quadraticCurveTo(-.1*length,y+bow-w,u,v)
  path.lineTo(u-length*r(.0,.195),v+w*.47)
  path.quadraticCurveTo(.0,y+bow+w,x+w*.64,y+w*.92)
  path.closePath()
 }
 return path
}

function strokes(n,r,small){
 const c=canvasLayer(n,'#808080')
 const count=small?499:98
 for(let i=0;i<count;i++){
  const x=r(0,n),y=r(0,n),len=small?r(19,78):r(68,177)
  const a=.155*Math.sin(y*2*Math.PI/n)+(small?r(-.56,.52):r(-.31,.29))
  const k=r(22,233),hand=r(-.6,.6)
  for(let j=0;j<3;j++){
   const l=len*(j?r(.21,.67):1)
   const w=l*(j?r(.092,.28):r(.17,.385))
   const u=x+len*j*r(-.22,.22),v=y+len*j*hand*.42
   const fade=j?r(.61,.98):1
   c.globalAlpha=fade
   stamp(c,n,u,v,l,a+r(-.113,.17),k+r(-21,21),block(l,w,r))
  }
 }
 return c.getImageData(0,0,n,n).data
}

// A rolled stroke with two or three satellites. Leave the holes and
// intervals between groups open. No procedural bubble lattice.
function wavelets(n,r){
 const c=canvasLayer(n,'#000')
 for(let j=0;j<157;j++){
  const x=r(0,n),y=r(0,n),d=r(28,111),angle=r(-.18,.21)
  const bend=r(-.263,.19)*d
  const path=new Path2D()
  const slash=(x,y,l,offset,width)=>{
   path.moveTo(x,y)
   path.quadraticCurveTo(x+l*.6,y+offset-width,x+l,y)
   path.quadraticCurveTo(x+l*.32,y+offset+width*.84,x,y)
  }
  slash(-.52*d,0,d,bend,d*r(.046,.114))
  slash(-.44*d,.046*d,.68*d,bend,d*r(.041,.127))
  for(let i=0;i<6;i++){
   const t=r(-.57,.33)
   slash(t*d,r(-.132,.126)*d,d*r(.11,.45),r(-.067,.127)*d,r(.012,.076)*d)
  }
  stamp(c,n,x,y,d,angle,r(135,255),path)
 }
 return c.getImageData(0,0,n,n).data
}

function wash(n,r){
 const field=new Float32Array(n*n)
 const blend=t=>t*t*(3-2*t)
 for(let f=4;f<=64;f*=2){
  const knots=Float32Array.from({length:f*f},()=>r(-.5,.5))
  const a=.86*(4/f)**.68
  for(let j=0;j<n;j++){
   const z=j*f/n,row=Math.floor(z),v=blend(z-row)
   for(let i=0;i<n;i++){
    const x=i*f/n,col=Math.floor(x),u=blend(x-col)
    const next=(col+1)%f,p=row*f,q=(row+1)%f*f
    field[j*n+i]+=a*((1-v)*(knots[p+col]*(1-u)+knots[p+next]*u)+v*(knots[q+col]*(1-u)+knots[q+next]*u))
   }
  }
 }
 return field
}

export function tideInk(seed){
 const r=randomRange(seed)
 const n=512,data=strokes(n,r,false),tip=strokes(n,r,true)
 const tide=wash(n,r),cap=wavelets(n,r)
 for(let k=0;k<n*n;k++){
  data[k*4+1]=128+tide[k]*222
  data[k*4+2]=cap[k*4]
  data[k*4+3]=tip[k*4]
 }
 return fieldTexture(data,n,'tide-ink')
}

function fieldTexture(data,n,name){
 const atlas=new T.DataTexture(new Uint8Array(data.buffer),n,n)
 atlas.name=name
 atlas.wrapS=atlas.wrapT=T.RepeatWrapping
 atlas.magFilter=T.LinearFilter
 atlas.minFilter=T.LinearMipmapLinearFilter
 atlas.generateMipmaps=true
 atlas.anisotropy=4
 atlas.needsUpdate=true
 return atlas
}

// Store the offset to the centre of the topmost stroke. The shader
// samples a wave there and paints the complete shape in its colour.
// Relative offsets (rather than UVs) can be filtered across tile seams.
export function strokeSites(seed){
 const r=randomRange(seed)
 const n=768,c=canvasLayer(n,'transparent')
 const byte=p=>Math.round(((p/n+1)%1)*255)
 for(let i=0;i<534;i++){
  const x=r(0,n),y=r(0,n),a=r(-.71,.63)+.3*Math.sin(4*Math.PI*y/n)
  const length=i<201?r(67,152):r(23,86),tone=r(11,242)
  for(let j=0;j<3;j++){
   const u=x+r(-.34,.34)*length,v=y+r(-.31,.31)*length
   const k=Math.max(0,Math.min(255,Math.round(tone+r(-28,28))))
   const ink='rgb('+byte(u)+','+byte(v)+','+k+')'
   const l=length*(j?r(.28,.79):1)
   stamp(c,n,u,v,l,a+r(-.14,.14),ink,block(l,l*r(.22,.55),r))
  }
 }
 const data=c.getImageData(0,0,n,n).data
 function delta(v,k){
  const d=(v/255-k/n+1.5)%1-.5
  return Math.abs(d)>.16?0:d
 }
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
  const a=data[i+3]/255
  data[i]=128+delta(data[i],x)*782*a
  data[i+1]=128+delta(data[i+1],y)*782*a
  data[i+2]=128+(data[i+2]-128)*a
 }
 return fieldTexture(data,n,'tide-strokes')
}
