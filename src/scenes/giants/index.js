import * as T from 'three'
import {scene,V,r,sin,cos,sat,tri,litSolids,palette,resetSeed} from '../../materials/batches.js'
import {light} from '../../lighting/light.js'
import {paint,renderMarks} from '../../materials/brush.js'
import {forestTrees} from '../../../presets/风格化的树/forest.js'
import {highlandTrees} from '../../../presets/风格化的树/highland.js'
import {giantPlan,treeRow} from '../../../library/scenes.js'
import {sampleLand,meadowGreen} from '../../environment/land.js'
import {understory} from '../../environment/understory.js'
import {routeCamera} from '../../camera/walk.js'
import {canopyGaps} from '../../environment/habitat.js'
import {grassland} from '../../environment/grassland.js'
import {fernRock} from '../../environment/fern-rock.js'

// 1.70 m at 9.3 local units subtends 7.3% of a 44-degree vertical frame.
// Keep all painters and the shared shadow camera in the same local space.
export const metresPerUnit=3.1
export const trail=z=>sat((8.87-z)/5)*(1-2*T.MathUtils.smoothstep(z,-4,-1))*(.68*sin(.71*(8.87-z)+1.65)+.13*sin(1.19*z))
const bank=(x,z)=>Math.abs(x-trail(z))-.38-.06*sin(2.1*z)-.07*sin(4*x+z)
export const floorY=(x,z)=>1.08*T.MathUtils.smoothstep(z,2.65,9.15)-.013*z+.045*sin(.81*z+x*.33)+
 sat(bank(x,z)*.7)*(.22+.14*sin(.86*x+.3*z)+.13*cos(z*1.2-x*.53))+
 .11*Math.max(0,Math.abs(x)-5)+.047*Math.max(0,Math.abs(z)-17)
export const pathCamera=(request,overview)=>routeCamera(request,overview,trail,floorY,metresPerUnit)
const ground=(x,z,h=0)=>V(x,floorY(x,z)+h,z)
const earth=palette('563a32 83523a a87544 cd9659 edc27b ffdf9b ffecc5')

const moss=palette('152c2c 254333 395633 617335 86943c b7b453')
const duff=palette('241f24 403027 614630 866039 b48b45 bdae62')
function banks(brush,open){
 const plants=understory(meadowGreen,true)
 const field=grassland({bladeHeight:.055,tone:.4,density:.55})
 const wet=(x,z)=>sat(.51+.25*sin(1.43*x+.87*z)+.18*cos(2.3*z-x)+.12*sin(4*x+z))
 // Low grass in gaps only. Continuous moss, needles and fern colonies
 // occupy the rest of the bank, including the slopes behind the camera.
 const cover=(x,z)=>T.MathUtils.smoothstep(bank(x,z),.14,.86)*
  T.MathUtils.smoothstep(open(x,z),.34,.95)*T.MathUtils.smoothstep(wet(x,z),.19,.75)
 const grassY=field.surface(floorY,cover)
 for(let i=0;i<55;i++){
  const z=r(1.65,3.4),x=(i%2?1:-1)*r(i%2?1.02:1.44,2.3)
  plants.rosette(ground(x,z),r(.21,.42),r(.145,.33),i%3===0)
 }
 const tone=(x,z)=>.615+.09*sin(x*3+sin(z*3))+.08*cos(3*z-x)+.041*sin(x*7+z*9)
 let prev=[]
 for(let j=-202;j<=145;j++){
  const row=[]
  for(let i=-100;i<=100;i++){
   const x=i*.2+r(-.05,.05),z=j*.2+r(-.05,.05)
   const t=tone(x,z)+r(-.05,.05)
   const color=earth(t).lerp(meadowGreen(t-.11),sat(.5+bank(x,z)*4))
   const moisture=wet(x,z),openness=open(x,z)
   const soil=duff(t-.23).lerp(moss(t-.21+.15*openness),.27+.72*moisture)
   color.lerp(soil,T.MathUtils.smoothstep(bank(x,z),.35,2.18))
   row.push([V(x,grassY(x,z),z),field.tint(x,z,color,cover(x,z))])
   if(i===-100||!prev.length)continue
   const k=i+100, [a,A]=prev[k-1],[b,B]=prev[k],[c,C]=row[k-1],[d,D]=row[k]
   tri(a,c,b,A,C,B);tri(b,c,d,B,C,D)
  }
  prev=row
 }
 litSolids()
 field.paintGround(scene.children.at(-1),{woodland:true})
 const updateGrass=field.sow({bounds:[-20,-40,20,29],floorY:grassY,mask:cover})
 const points=[],ink=[],dirs=[],sizes=[]
 for(let i=0;i<11500;i++){
  const z=r(-23,15),x=trail(z)+r(-4,4),gap=bank(x,z)
  const t=tone(x,z)+r(-.115,.1)
  const w=r(.05,.47)
  points.push(...ground(x,z,r(.012,.024)))
  ink.push(...(gap+r(-.13,.13)<0?earth(t):meadowGreen(t)))
  dirs.push((floorY(x+.06,z)-floorY(x-.06,z))/.12,0,(floorY(x,z+.06)-floorY(x,z-.06))/.12,-1)
  sizes.push(w,w*r(.13,.51),r(-.65,.65),Math.floor(r(0,16)))
  if(gap<r(-.09,.17)||Math.hypot(x+1.06,z-1.58)<.33)continue
  const p=ground(x,z,-.015),h=sat(gap*1.5)
  const size=r(.021,.048)*(.47+h)
  plants.turf(p,t,size*(.35+.65*open(x,z)))
  if(r()<.054)plants.rosette(p,t,r(.077,.185)*h,r()<.67)
 }
 // Short broken patches follow the worn edge. A few fingers reach
 // into the tread, getting progressively smaller towards its centre.
 for(let i=0;i<710;i++){
  const side=i%2?1:-1,z0=r(-18,5.4)
  const edge=.38+.06*sin(2.1*z0)+.07*sin(4*(trail(z0)+side*.38)+z0)
  const inset=r()<.14?r(-.265,-.13):r(-.13,.29)
  const width=r(.035,.16),slope=r(-.83,.83)
  const tint=r(-.08,.13)
  for(let j=0;j<9;j++){
   const d=r(-width,width),z=z0+d,x=trail(z)+side*(edge+inset+slope*d+r(-.061,.061))
   const gap=bank(x,z),vigor=sat((gap+.32)*2)
   const t=tone(x,z)+tint+r(-.11,.04),size=r(.018,.048)*(.34+.85*vigor)
   const p=ground(x,z,-size*.22-.001)
   // Blend the clipped grass roots into the fine earth and leaf litter.
   const w=size*r(2.4,5.1)
   points.push(...ground(x,z,.008))
   ink.push(...meadowGreen(t-.09).lerp(earth(t-.19),.66-.46*vigor))
   dirs.push((floorY(x+.04,z)-floorY(x-.04,z))/.08,0,(floorY(x,z+.04)-floorY(x,z-.04))/.08,-1)
   sizes.push(w,w*r(.28,.63),r(-1,1),Math.floor(r(0,16)))
   plants.turf(p,t,size)
   if(gap>.045&&r()<.08)plants.sorrel(p,t,size*1.32)
  }
 }
 // Wood sorrel and fern colonies between the exposed roots give the
 // eye a second scale cue beside the short turf.
 for(const tree of giantPlan()){
  if(tree.id!=='tree.redwood')continue
  for(let j=0;j<18;j++){
   const a=r(0,Math.PI*2),d=tree.params.girth*r(1.48,2.78)
   const x=tree.x+d*cos(a),z=tree.z+d*sin(a)
   if(bank(x,z)<.12)continue
   const t=r(.41,.69)
   for(let k=0;k<10;k++){
    const p=ground(x+r(-.14,.14),z+r(-.12,.12),-.008)
    if(k===0)plants.rosette(p,t,r(.075,.135),true)
    else plants.sorrel(p,t,r(.035,.078))
   }
  }
 }
 // Keep the seed stream of the existing flowers, rocks and trees separate.
 const litter=plants=>{
  resetSeed(67491)
  for(let i=0;i<2880;i++){
   const x=r(-15,15),z=r(-31,21)
   if(bank(x,z)<.68)continue
   const humidity=wet(x,z),shade=1-open(x,z)
   const fern=humidity+.52*shade>r(.64,1.12)
   const count=fern?5:3
   for(let k=0;k<count;k++){
    const u=x+r(-.32,.32),v=z+r(-.32,.32),t=r(.38,.64)-.11*shade
    const p=ground(u,v,-.008)
    if(fern&&k<3)plants.rosette(p,t,r(.133,.258),true)
    else if(humidity>.28)plants.sorrel(p,t,r(.045,.11))
   }
   for(let k=0;k<8;k++){
    const u=x+r(-.54,.54),v=z+r(-.54,.54),w=r(.028,.113)
    const leaf=r()<.38+.26*shade
    points.push(...ground(u,v,.012))
    ink.push(...(leaf?duff(r(.26,.86)):moss(r(.26,.66))))
    dirs.push((floorY(u+.06,v)-floorY(u-.06,v))/.12,0,(floorY(u,v+.06)-floorY(u,v-.06))/.12,-1)
    sizes.push(w,w*(leaf?.13:.58),r(-3.14,3.14),Math.floor(r(0,16)))
   }
  }
 }

 sampleLand(brush,({rock})=>{
  rock(1.48,.32,-11.9,.23,.18,.22,true,false,true)
  for(let i=0;i<88;i++){
   const z=r(-20,13),w=r(.07,.318)
   const x=trail(z)+(i%2?1:-1)*r(1.28+w,5)
   rock(x,floorY(x,z)-.06,z,w,w*r(.33,1.12),w*r(.6,1.5),true,false,true)
  }
 })
 litSolids()
 plants.finish()
 const patches=understory(meadowGreen,true)
 litter(patches)
 renderMarks(points,ink,dirs,sizes,brush)
 const updatePatches=patches.finish(8.5)
 return eye=>{updateGrass(eye);updatePatches(eye)}
}

function overstory(){
 const trees=giantPlan()
 resetSeed(35801)
 for(const side of [-1,1]){
  for(let i=0;i<10;i++){
   const z=17-i*4.2+r(-1,1)
   trees.push({id:'tree.redwood',x:side*r(z< -12?5.7:4.1,6.8),z,far:true,
    params:{seed:trees.length*23,girth:r(.32,.61),skirt:r(.33,.53),stature:r(20,29),spread:r(1.8,3.1)}})
  }
 }
 for(let i=0;i<136;i++){
  const z=i<72?r(-31,22):i<116?r(-36,-23):r(15,24)
  let x=i<72?(i%2?1:-1)*r(7.3,17):r(-9,9)
  if(Math.abs(x-trail(z))<.84)x+=x>trail(z)?1:-1
  trees.push({id:'tree.mist-fir',x,z,far:true,
   params:{seed:882+i,stature:r(9,17.5),girth:r(.09,.24),spread:r(1.1,2.9)}})
 }
 trees.push({id:'tree.mist-fir',x:-5.2,z:3.56,params:{stature:10,spread:2.36,seed:735}})
 return trees
}

export function build(){
 const trees=overstory()
 resetSeed(81742)
 const rows=[]
 for(let i=0;i<18;i++){
  const z=i<12?12-i*2.9:r(-29,-20)
  const x=trail(z)+(i%2?1:-1)*r(4.25,6.6)
  rows.push(treeRow({id:['tree.spruce','tree.fir','tree.blue-spruce'][i%3],x,z,
   height:r(3,9),radius:r(.86,1.88),density:.52}))
 }
 rows.push(treeRow({id:'tree.fir',x:-1.78,z:-8.4,height:4.95,radius:.79,density:.69}))
 const open=canopyGaps([
  ...trees.map(({x,z,params:p})=>({x,z,radius:Math.max(p?.spread??1.9,(p?.girth??.14)*5.2)})),
  ...rows.map(([,x,z,,radius])=>({x,z,radius}))
 ])
 resetSeed(369621)
 const brush=paint()
 const updateGrass=banks(brush,open)
 fernRock({},-1.06,floorY(-1.06,1.58)+.01,1.58,1/metresPerUnit)
 fernRock({seed:601,cover:.42},1.12,floorY(1.12,-4),-4,.81/metresPerUnit)
 highlandTrees(trees,floorY)
 forestTrees(floorY,rows,true)
 scene.traverse(m=>{
  if(m.material)m.material.defines.MOUNTAIN_MIST=1
  if(m.userData.treePart==='wood')m.material.defines.RIGID_BOLE=1
 })
 const sky=new T.Mesh(new T.SphereGeometry(50,32,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{sky:light.sky},
  vertexShader:`varying float altitude;
   void main(){altitude=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float altitude;uniform vec3 sky;
   void main(){
    vec3 day=mix(vec3(.39,.71,.74),vec3(1.,.946,.764),smoothstep(.06,.36,altitude));
    gl_FragColor=vec4(mix(vec3(.08,.14,.25),day,sky.x),1.);
   }`
 }))
 scene.add(sky)
 return {shadowSpan:46,animate(_,eye){updateGrass(eye);sky.position.copy(eye.position)}}
}

export const view={immersive:true}
