import {V,r,TAU,cos,sin,tri,litSolids,palette,resetSeed} from '../presets/风格化的树/common.js'
import {paint} from '../presets/风格化的树/trees.js'
import {understory} from './understory.js'
import {sampleLand,meadowGreen,dab} from './land.js'

const moss=palette('183132 2a4937 486531 74963f acbb52 c9ce70')
const lichen=palette('666f63 8d9c82 b7bc93 c2c9ab')

// Follow the actual chipped surface, using one tangent frame for each
// colony. Lichen stays flush, while moss has a lobed, raised profile.
function colony({p,normal:n},radius,thick){
 const u=V(1,0,0).cross(n).normalize(),v=n.clone().cross(u)
 const base=r(.28,.65),phase=r(0,TAU)
 const height=thick?radius*r(.28,.54):.005
 const dye=thick?moss:lichen
 let ring=[]
 for(const f of [0,.48,.81,1]){
  const next=[]
  for(let j=0;j<11;j++){
   const a=TAU*j/11,d=radius*f*(1+.15*cos(4*a+phase)+r(-.12,.12))
   const q=p.clone().addScaledVector(u,d*cos(a)).addScaledVector(v,d*.79*sin(a))
    .addScaledVector(n,height*(1-f**3)+.003-f**5*radius*.16)
   next.push([q,dye(base+r(-.09,.09)-f*.15)])
  }
  if(ring.length)for(let j=0;j<11;j++){
   const k=(j+1)%11,[a,A]=ring[j],[b,B]=ring[k],[c,C]=next[j],[d,D]=next[k]
   tri(a,c,d,A,C,D)
   if(f>.48)tri(a,d,b,A,D,B)
  }
  ring=next
 }
 if(thick)for(let i=0;i<10;i++){
  const a=r(0,TAU),d=r(.05,.73)*radius
  const q=p.clone().addScaledVector(n,height*.96).addScaledVector(u,d*cos(a)).addScaledVector(v,d*.75*sin(a))
  dab(q,radius*.43,radius*.27,r(-1,1),moss(base+r(-.12,.17)))
 }
}

// One unit in the specimen is one metre. The trail uses its own local
// drawing scale, including the fern and the grain of the lichen.
export function fernRock({seed=232,cover=.63}={},x=0,y=0,z=0,scale=1){
 resetSeed(seed)
 const brush=paint(),plants=understory(meadowGreen,true)
 sampleLand(brush,({rock})=>{
  const sample=rock(x,y+.15*scale,z,.91*scale,.52*scale,.67*scale,false,false,true,true)
  rock(x+.57*scale,y+.071*scale,z+.34*scale,.41*scale,.31*scale,.37*scale,false,false,true)
  const phase=r(0,TAU)
  for(let i=0;i<340;i++){
   const a=r(0,TAU),e=r(.08,1.54)
   const point=sample(a,e)
   const moisture=sin(e)+.24*cos(a*4+phase)+.17*sin(a*8+e*4)
   const thick=moisture>1.35-cover
   if(thick||r()<.21)colony(point,scale*(thick?r(.045,.148):r(.018,.062)),thick)
  }
  for(let i=0;i<4;i++){
   const p=sample(.74+i*.1,.49)
   plants.rosette(p.p,.51,scale*r(.26,.47),true)
  }
 })
 litSolids()
 plants.finish()
}
