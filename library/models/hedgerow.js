import {V,TAU,sin,cos,sqrt,r,resetSeed,palette,branchOwner,solids} from '../../src/materials/batches.js'
import {renderMarks,fir,canopyAtlas} from '../../src/materials/brush.js'
import {paletteRow} from '../../src/lighting/light.js'
import {wood} from '../../presets/风格化的树/trees.js'

const thorn=palette('1b2528 25342f 3b482c 505735 6e7238 86883d a99d4c cfba61 e9d181')
const hedge=t=>fir(t).lerp(thorn(t),.76)
const axis=(a,y=0)=>V(cos(a),y,sin(a))

// Each strip follows the verge. The same offsets, seed, and bough ends
// define the wash at a distance and the forked stems in the foreground.
export function hedgePlan({x=0,z=0,yaw=0,params:p},ground){
 const plants=[]
 const count=Math.max(3,Math.ceil(p.hedgeLength/(p.bushHeight*.83)))
 resetSeed(p.seed)
 const phase=r(0,TAU)
 for(let i=0;i<count;i++){
  const f=(i+.5)/count
  const h=p.bushHeight*(.73+.25*sin(5*f+phase)+r(-.17,.24))*(.69+.38*sin(f*3.14))
  const w=p.hedgeLength/count*r(.53,.82)
  const root=V(x,0,z).addScaledVector(axis(yaw),(f-.5)*p.hedgeLength)
   .addScaledVector(axis(yaw+1.57),r(-.26,.26)*p.bushHeight)
  root.y=ground(root.x,root.z)-.035
  const tone=r(-.083,.057),phi=r(0,TAU),lobes=[]
  for(let j=0;j<6;j++){
   const a=phi+2.4*j+r(-.35,.35)
   const tip=root.clone().addScaledVector(axis(a),w*r(.47,1.02)*sqrt(1-(j/5)**2))
   tip.y+=h*(.25+.104*j+r(-.055,.066))
   lobes.push({tip,a,radius:w*r(.44,.69),height:h*r(.28,.46),tone:tone+r(-.07,.06),seed:Math.floor(r(1,1e8))})
  }
  plants.push({root,h,w,lobes})
 }
 return {plants,density:p.density}
}

export function paintHedge({plants,density},level,atlas){
 const offsets=[],ink=[],dirs=[],shape=[],normals=[],radials=[]
 const row=paletteRow(hedge),fine=level===2
 branchOwner(0)
 for(const {root,h,w,lobes} of plants){
  function mark(p,n,d,sx,sy,bias,roll){
   const height=(p.y-root.y)/h
   offsets.push(...p)
   ink.push(row,.084+.117*height+.032*n.y+bias,r(-.026,.024))
   dirs.push(...d,0)
   shape.push(sx,sy,roll,Math.floor(r(0,16)))
   normals.push(...n,0)
   radials.push(.71*(p.x-root.x)/w,.71*(p.z-root.z)/w)
  }
  for(const {tip,a,radius,height,tone,seed} of lobes){
   resetSeed(seed)
   const elbow=root.clone().lerp(tip,.43).addScaledVector(axis(a+1.57),radius*r(-.41,.41))
   elbow.y+=h*r(-.066,.021)
   const joint=elbow.clone().lerp(tip,.57).addScaledVector(axis(a),radius*r(-.19,.17))
   const girth=h*.017
   if(!level){
    if(tip.y-root.y>h*.56)wood([[...root,girth],[...tip,.003]],false,3)
   }else wood([[...root,girth],[...elbow,girth*.61],[...joint,girth*.32],[...tip,.003]],false,fine?5:3)
   // Keep each spray tied to the same stem. At a distance neighbouring
   // leaves form a wash. Closer in they separate into overlapping pairs.
   const core=fine?9:level?5:2
   for(let j=0;j<core;j++){
    const d=axis(a+j*2.4,r(-.57,.62)).normalize()
    const p=tip.clone().lerp(joint,r(.1,.87)).addScaledVector(d,radius*.4)
    const width=radius*(fine?.83:level?1.05:1.42)
    mark(p,d,d,width,width*r(.56,.87),tone-.088,r(-.65,.65))
   }
   // Keep each outer shoot, including its seed and growing direction.
   // One wash replaces six fine marks at a distance. Dropping whole
   // shoots would move the outline and ignore the recipe's density.
   const count=Math.max(7,Math.round(10*density))
   for(let j=0;j<count;j++){
    resetSeed(seed+3241+j*9313)
    const phi=a+j*2.4
    const y=r(-.74,1),u=sqrt(1-y*y)
    const normal=axis(phi).multiplyScalar(u).setY(y)
    const reach=r(.86,1.3)
    const end=tip.clone().addScaledVector(normal,radius*reach)
    end.y=tip.y+height*y*reach*.94
    const along=end.clone().sub(tip).normalize()
    const shade=tone+r(-.063,.056)
    const middle=tip.clone().lerp(end,level?.61:.8)
    const size=radius*(fine?.53:level?.74:1.13)
    mark(middle,normal,along,size,size*r(.63,.91),shade,r(-.51,.51))
    if(!level)continue
    if(fine&&j%3===0)wood([[...joint,girth*.27],[...middle,girth*.17],[...end,.0015]],false,3)
    const side=axis(phi+1.57)
    for(let k=0;k<(fine?5:2);k++){
     const f=(k+.5)/(fine?5:2)
     const d=along.clone().addScaledVector(side,k%2?1.2:-1.2).normalize()
     const p=tip.clone().lerp(end,.33+.68*f)
     const span=radius*(fine?r(.29,.47):r(.448,.584))
     p.addScaledVector(d,.36*span)
     const tilt=normal.clone().addScaledVector(d,.75).normalize()
     mark(p,tilt,d,span,span*r(.52,.81),shade+r(-.068,.085),r(-.33,.39))
    }
   }
  }
 }
 solids(true);branchOwner(null)
 renderMarks(offsets,ink,dirs,shape,atlas,true,true,normals,radials)
}

export function hedgerow(asset,params){
 paintHedge(hedgePlan({params},()=>0),2,canopyAtlas())
}
