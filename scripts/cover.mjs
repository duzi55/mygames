import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)('playwright')
const names=['tree.spruce','tree.pine','tree.silver-birch','tree.ginkgo','tree.fir','tree.blue-spruce','camp.tent','tree.larch','tree.juniper','tree.oak','sky.cloud']
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium'})
try{
 const page=await browser.newPage()
 const data=await page.evaluate(async paths=>{
  const images=await Promise.all(paths.map(async path=>{const img=new Image();img.src=path;await img.decode();return img}))
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  const w=1500,h=190
  canvas.width=w*2;canvas.height=h*2;c.scale(2,2)
  let seed=7642
  const {sin,cos,PI}=Math,r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function oval(x,y,a,b,color,tilt=0){
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,tilt,0,2*PI);c.fill()
  }
  function sprite(i,x,y,s,alpha=1,flip=1){
   c.save();c.translate(x,y);c.globalAlpha=alpha;c.scale(flip,1)
   c.drawImage(images[i],-s*.605,-s*.944,s*1.21,s);c.restore()
  }
  c.fillStyle='#faf8f0';c.fillRect(0,0,w,h)
  const glow=c.createRadialGradient(950,79,16,950,79,236);glow.addColorStop(0,'#ffe9bc');glow.addColorStop(1,'#ffedcd00')
  c.fillStyle=glow;c.fillRect(0,0,w,h)
  oval(954,79,43,43,'#f7b565')
  for(let j=0;j<285;j++){
   oval(963+(r()-.5)*420,56+r()*67,4+r()*55,1+r()*2,'#fffaec24',.012)
  }
  sprite(10,795,103,159,.47);sprite(10,1040,95,104,.62,-1)
  // Layer translucent ridgelines. The distant forests are dry, broken
  // silhouettes; all foreground specimens use actual library renders.
  function ridge(index,fn,tint,trees){
   c.fillStyle=tint
   for(let x=0;x<w;x+=.8){
    const y=fn(x)+sin(x*.11+index)+1.2*sin(x*.031)+r()*2
    c.fillRect(x,y,1.7,h-y+2)
    for(let j=0;j<6;j++)oval(x,y+r()*14-3,1+r()*6,1+r()*2,tint,.17*sin(x*.055))
    if(!trees||r()>.48)continue
    const hei=trees*(.15+.85*r())*(.88+.29*sin(x*.09))
    for(let j=0;j<49;j++){
     const v=r()
     const X=x+v*(r()-.5)*hei*.47
     oval(X,y-hei*(1-v),.24+hei*v*.064,.45+hei*.035,tint,.5*sin(x))
    }
   }
  }
  ridge(1,x=>111+14*cos(x*.013)+17*cos(x*.023)-39*Math.exp(-(((x-716)/124)**2))-38*Math.exp(-(((x-1120)/106)**2))+5*cos(x*.052),'#e4e4cc',0)
  ridge(1,x=>113+15*cos(x*.014+1)+10*sin(x*.035)+4*sin(.078*x)+17*Math.exp(-(((x-938)/149)**2)),'#c7d3bc',0)
  ridge(1,x=>134+9*cos(x*.014)+6*cos(x*.025)+23*Math.exp(-(((x-914)/139)**2)),'#a6bbac',13)
  ridge(2,x=>158-26*sin(x*.009+1.2)+6*sin(x*.029),'#809f92',26)
  ridge(3,x=>173-62*Math.exp(-(((x-1405)/179)**2))-30*Math.exp(-(((x-710)/96)**2)),'#587b6b',28)
  const mist=c.createLinearGradient(0,77,0,h)
  mist.addColorStop(0,'#fffffa00');mist.addColorStop(.74,'#f8f8e77a');mist.addColorStop(1,'#f9f8e8cb')
  c.fillStyle=mist;c.fillRect(0,0,w,h)
  for(let j=0;j<200;j++){
   const x=459+r()*1088,y=199-39*Math.exp(-(((x-718)/148)**2))-52*Math.exp(-(((x-1365)/243)**2))+r()*15
   const size=(r()*.79+.36)*(34+45*Math.exp(-(((x-1372)/177)**2)))
   sprite([0,4,1,5,8][Math.floor(r()*5)],x,y,size,.38+r()*.42,r()<.5?-1:1)
  }
  for(let j=0;j<6000;j++){
   const x=425+r()*1110
   const y=193-29*Math.exp(-(((x-648)/148)**2))-51*Math.exp(-(((x-1394)/283)**2))+r()*53
   oval(x,y,1+r()*15,1+r()*4,['#afb25f','#627f55','#e9c167','#6c965a','#728844'][j%5],(r()-.5)*.7)
  }
  const cluster=[[8,477,203,76],[0,570,194,87],[4,606,190,64],[0,656,196,99],[5,727,194,64],[2,686,196,52],[4,755,208,66],[8,1000,213,67],[0,1046,193,83],[1,1091,194,115],[7,1138,187,61],[4,1165,177,91],[0,1232,170,124],[5,1277,171,107],[0,1346,166,182],[1,1387,158,128],[4,1442,152,139],[2,1478,170,149],[0,1550,190,195],[2,1286,171,100],[7,1213,185,76],[9,1520,198,103],[8,1339,182,102],[0,1411,197,142],[1,1371,191,103],[1,1150,192,70],[6,1257,195,75],[8,1199,208,77],[0,1460,222,122],[4,1523,218,183]]
  for(const [i,x,y,s] of cluster)sprite(i,x,y,s,i===6?1:Math.min(1,(x-300)/620),1)
  for(const [x,y,s] of [[843,52,8],[869,43,6],[854,33,4],[810,68,5],[884,62,4]]){
   c.strokeStyle='#425b51';c.lineWidth=1.25;c.beginPath();c.moveTo(x-s,y-2);c.quadraticCurveTo(x-1,y-1,x,y+2);c.quadraticCurveTo(x+2,y-2,x+s,y-4);c.stroke()
  }
  const fade=c.createLinearGradient(308,0,871,0)
  fade.addColorStop(0,'#faf8f0');fade.addColorStop(.46,'#faf8f0b8');fade.addColorStop(1,'#faf8f000')
  c.fillStyle=fade;c.fillRect(0,0,w,h)
  const d=c.getImageData(0,0,canvas.width,canvas.height)
  for(let i=0;i<d.data.length;i+=4){
   let v=(r()-.5)*(d.data[i]>235?4:15)
   for(let j=0;j<3;j++)d.data[i+j]+=v
  }
  c.putImageData(d,0,0)
  return canvas.toDataURL('image/webp',.94)
 },names.map(n=>'data:image/webp;base64,'+readFileSync('library/thumbs/'+n+'.webp','base64')))
 writeFileSync('library/ui/cover.webp',Buffer.from(data.split(',')[1],'base64'))
}finally{await browser.close()}
