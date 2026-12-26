import {texture,TAU,r,cos,sin,resetSeed} from './batches.js'

// Put several of the original neutral brush marks on a single spray. R is
// pigment variation, GB is slope in the local tangent plane. The sun, sky,
// occlusion and species palette are applied when the cluster is rendered.
export function clusterBrush(source,needle){
 const tile=source.image.width/4
 resetSeed(13787)
 const stamps=texture(tile*4,c=>{
  c.drawImage(source.image,0,0)
  c.globalCompositeOperation='source-atop'
  for(let i=0;i<16;i++){
   const a=i*2.4,amount=r(.19,.47)
   const rgb=[r(.18,.82),.5+amount*cos(a),.5+amount*sin(a)]
   c.fillStyle='rgb('+rgb.map(t=>Math.round(255*t)).join(',')+')'
   c.fillRect((i%4)*tile,Math.floor(i/4)*tile,tile,tile)
  }
 })
 const atlas=texture(768,c=>{
  for(let i=0;i<16;i++){
   c.save()
   c.translate(192*(i%4+.5),192*(Math.floor(i/4)+.5))
   c.beginPath();c.rect(-92,-92,184,184);c.clip()
   const tilt=r(-.29,.29)
   const count=needle?64:42
   for(let k=0;k<count;k++){
    const a=k*2.4+tilt,radius=Math.sqrt(k/count)*r(.69,1.19)
    const x=radius*67*cos(a),y=radius*60*sin(a)*(needle?.96-x*.0028:1)
    const n=Math.floor(r(0,16))
    const width=r(42,81)*(1.12-.44*radius)
    const height=width*(needle?r(.27,.61):r(.65,1))
    c.save()
    c.translate(x,y)
    c.rotate(tilt+r(-.53,.53)+(needle?.008*y:0))
    c.drawImage(stamps.image,(n%4)*tile,Math.floor(n/4)*tile,tile,tile,-width*.5,-height*.5,width,height)
    c.restore()
   }
   c.restore()
  }
 })
 atlas.userData.cluster=true
 // Filter pigment and tangent slope in proportion to covered area.
 // Transparent borders must not become black ink in small mip levels.
 atlas.premultiplyAlpha=true
 stamps.dispose()
 return atlas
}
