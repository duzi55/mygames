import {paletteRow} from '../../src/lighting/light.js'
// A high, open trunk with long sprays at the tips of rising scaffold branches.
// The painted blades share the original stipple renderer, wind and colour ramps.
import {V,r,tri,cos,sin,TAU,woodTone,texture,solids,palette} from '../../src/materials/batches.js'
import {wood} from './trees.js'
import {renderMarks,fir,autumn} from '../../src/materials/brush.js'
const bark=palette('2c252b 382f32 483634 574239 715040 8f674f')
const gold=palette('662632 993822 be521a dd7521 f39d29 fbc14e ffdf89')
const lime=palette('143236 204740 35613d 527f3f 80a244 bcca60 f1db81')
function blades(){
 return texture(512,c=>{
  c.fillStyle='#fff'
  for(let i=0;i<16;i++){
   c.save()
   c.translate(i%4*128,Math.floor(i/4)*128)
   // Lay curved strokes along a shared arch. The first four tiles are
   // dense underpainting, the others separate into fine leaves at the rim.
   const body=i<4
   const bow=r(-18,18)
   for(let j=0;j<(body?18:9);j++){
    const f=r(-1,1),y=64+f*(body?47:39),w=body?10:5
    const end=(body?119:111)+r(-8,8)-20*f*f
    c.beginPath();c.moveTo(6+f*f*12,64+f*(body?26:11))
    c.bezierCurveTo(29,y+bow-w*1.6,78,y-w*1.28,end,y+f*4)
    c.bezierCurveTo(85,y+w*1.6,34,y+bow+w,7+f*f*12,64+f*(body?26:11))
    c.fill()
   }
   c.restore()
  }
 })
}
// A continuous collar, lit around the branch. Parallel transport keeps
// the cross-section from twisting where a branch turns towards the sky.
function limb(line,bark){
 let prev,axis=V(0,1,0)
 for(let j=0;j<line.length;j++){
  const p=V(...line[j]),width=line[j][3]
  const tangent=V(...line[Math.min(j+1,line.length-1)]).sub(V(...line[Math.max(j-1,0)])).normalize()
  const side=tangent.clone().cross(axis).normalize()
  axis=side.clone().cross(tangent).normalize()
  const ring=[]
  for(let k=0;k<14;k++){
   const normal=axis.clone().multiplyScalar(cos(TAU*k/14)).addScaledVector(side,sin(TAU*k/14))
   const colour=woodTone(bark,.30+.051*normal.y,normal,.32)
   ring.push([p.clone().addScaledVector(normal,width),colour])
  }
  if(prev)bridge(prev,ring)
  prev=ring
 }
}
function bridge(prev,ring){
 for(let k=0;k<ring.length;k++){
  const m=(k+1)%ring.length,[a,A]=prev[k],[b,B]=prev[m],[c,C]=ring[k],[d,D]=ring[m]
  tri(a,b,c,A,B,C);tri(b,d,c,B,D,C)
 }
}
export function longleaf({height:h,radius:w,density,green}){
 const marks=[[],[],[],[]],twigs=[],normals=[],radials=[]
 const scale=h/11,phase=r(0,TAU)
 // Circular cross sections, no per-ring radius jitter or lateral drift.
 // Interpolate light around the cylinder instead of colouring flat facets.

 const trunk=t=>V(0,h*t,0)
 let prev
 for(let j=0;j<=44;j++){
  const t=j/44
  const radius=scale*(.023+.239*(1-t**2.4)**.74+.104*Math.exp(-24*t))
  const ring=[]
  for(let k=0;k<48;k++){
   const a=TAU*k/48
   const normal=V(cos(a),0,sin(a))
   const shade=.073*sin(t*21+2*a)+.051*cos(t*42-2*a)
   const colour=woodTone(bark,.395+.029*sin(12*a+t*3)-.047*t+shade,normal,.346)
   ring.push([trunk(t).addScaledVector(normal,radius),colour])
  }
  if(prev)bridge(prev,ring)
  prev=ring
 }
 for(let j=0;j<19;j++){
  const t=.328+.631*(j+r(-.24,.24))/19
  const a=phase+j*2.39996+r(-.44,.44)
  const axis=V(cos(a),0,sin(a)),cross=V(-sin(a),0,cos(a))
  const length=w*r(.67,1.13)*Math.min(1,(1-t)*3.1)
  const rise=h*r(.068,.164)*Math.min(1,(1-t)*4.1)
  const start=trunk(t)
  const curl=r(-.18,.18)
  const path=f=>start.clone().addScaledVector(axis,length*f).addScaledVector(cross,length*curl*sin(f*Math.PI)).add(V(0,rise*(.68*f+.32*f*f),0))
  // A flared collar meets the trunk and becomes a slender rising arch.
  const spine=[]
  for(let m=0;m<=7;m++){
   const f=m/7
   spine.push([...path(f),scale*(.008+.089*(1-f)**1.57+.037*Math.exp(-14*f))])
  }
  limb(spine,bark)
  for(let k=0;k<5;k++){
   const base=path(.43+k*.13)
   const dir=axis.clone().multiplyScalar(.39).addScaledVector(cross,(k%2?1:-1)*r(.4,1.06))
   dir.y=r(.36,.89)
   const tip=base.clone().addScaledVector(dir,w*r(.23,.46))
   wood([[...base,.037*scale],[...tip,.01*scale]],false,5)
   twigs.push({tip,dir,t,ramp:r()<.33?(green?lime:gold):(green?fir:autumn)})
  }
 }
 solids(true)
 for(const {tip,dir,t,ramp} of twigs){
  const span=.366*w
  const value=.207+.182*t+r(-.092,.081)
  // Round masses are shaded as a whole. A leaf follows the normal of the
  // ellipsoid near its rim, then curls back over its shoulder.
  for(let i=0;i<114*density;i++){
   const a=r(0,TAU),z=r(-1,1),b=Math.sqrt(1-z*z)
   const n=V(cos(a)*b,z,sin(a)*b)
   const core=i%2===0,dist=span*(core?r(.18,.74):r(.52,.93))
   const p=tip.clone().addScaledVector(n,dist)
   p.y=tip.y+.72*(p.y-tip.y)
   const v=V(.7*n.x+.27*dir.x,.77+.7*n.y,.7*n.z+.27*dir.z).normalize()
   const level=value+.119*n.y+r(-.033,.033)
   const size=(core?r(.39,.58):r(.29,.49))*span
   marks[0].push(...p)
   marks[1].push(paletteRow(ramp),level,r(-.018,.018))
   normals.push(...n,0)
   radials.push(.32*p.x/w,.32*p.z/w)
   marks[2].push(...v,1)
   marks[3].push(size,size*(core?.76:.53),r(-.19,.19),Math.floor(core?r(12,16):r(0,12)))
  }
 }
 const leaves=renderMarks(...marks,blades(),true,false,normals,radials)
 // Keep the distant trees airy. Cool shade on the lower sprays and a
 // warm rim on the upper ones, without tinting the paper or foreground.
 leaves.material.fragmentShader=leaves.material.fragmentShader.replace('vec3 c=col;', `
  vec3 c=mix(col,vec3(.27,.23,.19),.076);
  c*=.84+.16*smoothstep(.31,.88,mark.a);
 `)
}
