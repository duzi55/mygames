// Coordinates in metres. Keep a clear approach between the two rows of
// farmsteads and leave the tall spire well behind the first roofline.
import * as T from 'three'
import {mason,houseDetail} from './mason.js'
import {impasto} from './impasto.js'
import {district} from './district.js'
import {streets} from './stonework.js'
import {farm} from './farm.js'
import {courtyard} from './courtyard.js'
import {ornaments} from './details.js'
import {housePaint,ROCK} from '../../../src/materials/house-paint.js'
import {dwelling,barn} from './dwelling.js'
import {belfry,chapel,turret} from './belfry.js'
import {curtain,gatehouse} from './curtain.js'
import {hillside} from './hillside.js'
import {grade,terraces} from './terraces.js'

const plans={farm:dwelling,barn,belfry,chapel,gate:gatehouse,turret}
export const houses=[
 // type, x, z, rotation, scale, shape
 ['belfry',5.8,-.92,-.473,1],
 ['farm',-4.99,2.393,-.386,1,{w:9.59,d:6.858,h:4.666,rise:3.54,hip:1.257,formal:true,porch:false,flue:false,tiles:0x904433}],
 ['farm',-10.534,-4.939,-.139,1,{w:8.51,d:4.84,h:5.36,rise:2.473,formal:true,porch:false,flue:false}],
 ['farm',-.615,-6.007,.173,1,{w:7.374,d:4.59,h:5.422,rise:2.421,porch:false,flue:false,tiles:0x784036}],
 ['farm',-13.129,1.551,.094,.93,{w:5.018,d:5.52,h:5.276,rise:1.1,porch:false,flue:false}],
 ['turret',-14.361,-3.335,-.2,1,{h:7.7,cap:3.086}],
 ['turret',-9.986,-6.134,-.1,.89,{h:8.202,cap:3.122,w:1.961,hood:'needle'}],
 ['turret',-6.753,-7.541,-.1,.98,{h:7.938,cap:3.326,ink:0x5c454b,hood:'cupola'}],
 ['farm',4.911,-6.496,.093,1,{w:4.279,d:4.891,h:6.882,rise:2.925,formal:true,porch:false,flue:false}],
 ['farm',1.315,-.918,-.349,.863,{w:4.271,d:4.224,h:4.778,rise:1.56,formal:true,flue:false,porch:false}],
 ['farm',10.96,-1.63,.003,.86,{w:5.03,d:6.43,h:5.295,rise:2.115,flue:false,porch:false}],
 ['farm',12.495,3.819,-.13,.744,{w:4.743,d:4.316,h:3.971,rise:1.491,story:false,porch:false,flue:false}],
 ['chapel',18.298,1.18,-.438,.946],
 ['gate',7.468,9.218,-.228,.853],
 ['farm',1.537,7.729,-.08,.668,{w:6.53,d:4.67,h:3.933,rise:1.524,story:false,flue:false,porch:false}],
 // The lane drops to the left below the abbey.
 ['farm',-18.265,3.548,-.22,.758,{w:5.47,d:4.691,h:4.456,rise:1.99,flue:false,porch:false}],
 ['turret',-19.286,5.586,.21,.658,{w:1.895,h:5.889,cap:2.004,ink:0x624341}],
 ['farm',-21.966,8.457,-.333,.691,{w:6.41,d:4.828,h:3.22,rise:1.476,porch:false,flue:false,story:false}],
 ['farm',-17.163,10.968,.1,.652,{w:5.7,d:5.345,h:4.24,rise:1.955,flue:false,porch:false}],
 ['farm',-21.4,13.344,-.213,.592,{w:6.85,d:4.5,h:3.4,rise:1.49,story:false,flue:false,porch:false}],
 ['barn',-12.915,11.281,-.389,.522],
 // Middleground roofs on the eastern slope.
 ['farm',3.594,15.168,.069,.711,{w:6.997,d:4.73,h:3.24,rise:1.548,story:false,flue:false}],
 ['farm',14.084,12.965,-.423,.66,{w:7.411,d:5.38,h:3.426,rise:1.752,story:false,flue:false}],
 ['barn',22.45,9.783,-.235,.614],
 ['farm',21.953,15.088,.141,.716,{w:8.154,d:5.148,h:3.463,rise:1.826,flue:false,story:false}],
 ['farm',15.642,18.94,-.101,.68,{w:6.084,d:5.07,h:4.507,rise:1.764,flue:false,porch:false}],
 ['farm',25.78,20.631,-.318,.683,{w:7.699,d:5.18,h:4.54,rise:1.869,porch:false}],
 ['farm',19.56,23.441,.147,.728,{w:9.27,d:5.281,h:4.73,rise:1.934,hip:.24,porch:false}],
 ['farm',10.48,21.605,-.137,.818,{w:7.947,d:5.28,h:3.587,rise:1.893,hip:.67,story:false,flue:false}],
 ['barn',3.64,22.623,.296,.48],
 ['barn',-1.433,17.714,-.214,.476],
 // Front farm. A detached timber shed sits just beyond the pair of long roofs.
 ['hero',6.265,30.33,-.432,1,{w:9.358,d:5.608,h:4.464,rise:2.045,grade:-.269}],
 ['farm',19.056,29.49,-.116,.94,{w:13.367,d:5.954,h:4.219,rise:2.397,flue:false,porch:false}],
 ['barn',18.428,37.037,-.269,.739],
 ['barn',-3.7,35.768,1.434,.4,{h:2.451,rise:1.408}],
 ['barn',29.683,26.391,-.671,.698]
]

function walls(m){
 // Endpoints carry separate elevations so the parapet descends in flights.
 const walls=[
  [[4.83,9,14.235],[-.67,8.91,14.153],[-7.466,8.661,13.891],[-15.762,7.187,13.816],[-16.176,-7.42,12.949],[-13.84,-9.684,13.16],[6.778,-10.27,13.275],[13.097,-6.447,13.398],[15.773,-3.631,12.936],[15.362,6.971,13.069],[10.094,9.461,13.851]],
  [[-10.62,13.287,11.145],[-15.48,14.158,10.44],[-19.267,15.625,8.014],[-23.968,15.977,5.893],[-26.879,14.149,4.828],[-24.887,9.871,7.886],[-22.223,5.6,9.331],[-19.613,-.09,10.892],[-16.261,-3.869,12.82]],
  [[13.278,9.655,12.065],[18.794,7.389,10.876],[21.398,3.55,10.69],[21.893,-3.327,10.466],[16.191,-6.35,11.953]]
 ]
 for(const line of walls)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i]
  curtain(m,a,b,a[2],b[2],grade(...a)-1.27,grade(...b)-1.27,.736)
 }
 for(const [x,z,h,w] of [[-26.88,14.15,5.131,1.032],[-23.968,15.977,6.491,1.147],[-19.267,15.625,8.47,1.18],
  [-15.55,14.16,10.87,1.678],[-.33,9.033,14.67,1.52],[15.3,6.94,13.46,1.59],[21.893,-3.3,11.231,1.52]]){
  const base=grade(x,z)-1
  m.block(x,(h+base)/2,z,w,h-base,w,0xaf987e,ROCK)
  m.block(x,h,z,w+.214,.187,w+.214,0xc8b08b,ROCK)
 }
}
// Sizes control brush length at silhouette edges. In the street plan the
// broad shapes do the work of several small marks in the isolated sample.
function describe(kind,p={},street=false){
 const sizes={
  farm:[10,6.2,5.45,2.55],barn:[5.71,6.42,2.96,2.14],gate:[6.04,3.23,4.51,1.577],
  chapel:[4.76,7.35,5.52,2.585],belfry:[4.14,4.14,13.05,5.58],turret:[2.27,2.27,7.3,3.4]
 }
 const [w,d,h,rise]=sizes[kind]
 const rim=p.h??h
 const prominent=kind==='belfry'||kind==='chapel'||kind==='gate'||p.formal
 return {width:p.w??w,depth:p.d??d,rim,peak:rim+(p.rise??p.cap??rise),
  strength:street?(prominent?.276:.139):.89,scale:street?(prominent?1.994:2.244):1.1}
}

function single(parent,type,paint,seed,roofHeight,cutout){
 if(type==='farm'){
  parent.userData.art={hero:true}
  farm(parent,paint,{seed,roofHeight})
  if(!cutout) courtyard(parent,paint)
  ornaments(parent,paint,roofHeight,cutout)
 }else{
  const m=mason(parent,paint,seed,type)
  parent.userData.art=describe(type)
  plans[type](m)
  m.finish()
 }
 impasto(parent,paint)
}

export function buildHouses(parent,type,{seed=568,roofHeight=1,cutout=false,landscape}={}){
 const paint=housePaint()
 if(type!=='hilltown'){
  single(parent,type,paint,seed,roofHeight,cutout)
  return houseDetail(parent)
 }
 const ground=landscape??terraces(houses)
 // A transparent plate still needs the slope to hide underground masonry.
 const base=cutout?new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false}):paint
 hillside(parent,base,seed,ground,cutout,!!landscape)
 const blocks=new Map(),parts=[]
 for(const [i,[kind,x,z,yaw,scale,p={}]] of houses.entries()){
  const block=z>25?'农庄':z>10?'下街':x<-15?'西坡':x>12?'礼堂':'主堡'
  if(!blocks.has(block))blocks.set(block,[])
  const building=new T.Group(),lot=ground.lots[i]
  building.position.set(x,lot.y+.01,z);building.rotation.y=yaw
  building.scale.setScalar(scale)
  const foot=Math.min(2.27,lot.y)/scale
  if(kind==='hero'){
   building.scale.set(p.w/8.13,p.h/4.899,p.d/5.484)
   const height=p.rise/building.scale.y/2.542
   farm(building,paint,{seed:seed-453,foot,roofHeight:height})
   ornaments(building,paint,height,true)
   building.userData.art={hero:true,strength:.77,scale:1.251}
   building.updateMatrix()
   for(const lamp of building.children.filter(o=>o.isPointLight)){
    lamp.applyMatrix4(building.matrix)
    parent.add(lamp)
   }
  }else{
   const m=mason(building,paint,seed+367*i,kind,true)
   plans[kind](m,{...p,foot})
   m.finish()
   building.userData.art={...describe(kind,p,true),seed:seed+17681*i}
  }
  parts.push(building)
  blocks.get(block).push(building)
 }
 const rampart=new T.Group()
 const masonWall=mason(rampart,paint,seed,'围墙',true)
 walls(masonWall)
 streets(masonWall,ground,seed)
 masonWall.finish()
 rampart.userData.art={strength:.13,scale:1.65,width:52,depth:39}
 blocks.set('围墙',[rampart]);parts.push(rampart)
 const daubs=impasto(parent,paint,parts,!!landscape)
 for(const [name,set] of blocks)district(parent,set,paint,name)
 const detail=houseDetail(parent,landscape?3.5:1)
 if(!landscape)return detail
 return (t,eye)=>{detail(t,eye);daubs?.(eye)}
}
