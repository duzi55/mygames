import {byId,recipe} from './catalog.js'
// Planting plan, in world metres. Group related trees around the sides of
// a winding clearing. The path remains visible through the lower branches.
const layout=[
 // Ridge behind the last turn
 ['tree.blue-spruce',-8.55,-5.40,6.22,1.32],['tree.spruce',-6.35,-6.7,8.34,1.68],
 ['tree.fir',-4.98,-7.67,5.82,1.05],['tree.larch',-2.68,-7.95,6.55,1.27],
 ['tree.spruce',-.87,-8.29,3.9,.99],['tree.fir',1.9,-8.32,5.07,1.31],
 ['tree.blue-spruce',3.72,-7.06,7.86,1.69],['tree.juniper',5.16,-6.38,4.76,.72],
 ['tree.birch',7.71,-5.77,5.72,1.21],['tree.spruce',9.27,-4.61,5.63,1.30],
 // A birch stand, an open glade, two solitary trees by the bends
 ['tree.oak',-10.41,-1.89,4.64,1.99],['tree.ginkgo',-6.27,-1.28,5.94,1.89],
 ['tree.birch',-4.34,-3.31,4.93,1.07],['tree.birch',-4.22,-2.1,3.59,.74],
 ['tree.juniper',-3.35,-5.38,3.18,.56],['tree.maple',.18,-3.59,4.73,1.88],
 ['tree.black-pine',6.92,-2.81,4.44,1.77],['tree.larch',10.66,-.84,4.14,.96],
 ['tree.cherry',3.46,-.12,3.92,1.56],['tree.spruce',1.96,-4.02,2.68,.66],
 // Keep the path mouth open, frame it with two low groups
 ['tree.maple',-5.06,3.47,4.87,2.35],['tree.juniper',-10.6,1.73,3.12,.61],
 ['tree.juniper',-9.64,2.42,2.14,.45],['tree.blue-spruce',-7.76,5.19,2.84,.87],
 ['tree.black-pine',-2.25,5.88,2.67,1.32],['tree.spruce',-1.52,2.05,2.27,.62],
 ['tree.fir',7.17,2.66,6.20,1.61],['tree.oak',10.35,2.72,3.14,1.44],
 ['tree.maple',6.58,5.94,2.61,1.42],['tree.ginkgo',2.23,7.42,1.83,.62],
 ['tree.juniper',-3.82,6.87,1.56,.38],['tree.spruce',8.93,4.18,2.77,.73]
]

// This ordered batch preserves the original forest's planting and seed.
export const planting=layout.map(([id,x,z,height,radius])=>({id,x,z,height,radius}))
export function treeRow({id,x=0,z=0,...options}){
 const entry=byId[id],params=recipe(id,options).params
 if(entry.kind!=='tree')throw Error('不能批量种植 '+id)
 return [entry.name,x,z,params.height,params.radius,{...params,id,form:entry.form,ownSeed:Object.hasOwn(options,'seed')}]
}
export const grove=planting.map(treeRow)
const twins=['tree.silver-birch','tree.pine']
const meadow=['plant.aster','plant.lupine','nature.boulder','nature.shale','nature.brook']
// All four seasons share the same planting and camera.
export function shrinePlan(){
 const grove=[
  [-4.89,-1.96,9.28,1.92,624],[-4.12,-3.12,11.49,2.15,929],
  [-1.82,-3.62,13.46,2.13,1047],[1.59,-3.82,11.59,2.11,541],
  [3.88,-2.74,9.81,2.12,121]
 ].map(([x,z,canopy,radius,seed])=>({id:'tree.longleaf',x,z,params:{canopy,radius,seed,density:.87}}))
 const props=[
  ['shrine.stairs',0,0,0],['shrine.gate',0,1.55,-.74],
  ['shrine.fox',.05,1.55,.304],['shrine.lantern',-2.08,.51,2.69],['shrine.lantern',2.04,.51,2.69]
 ].map(([id,x,y,z])=>({id,x,y,z}))
 const borders=[
  ['tree.maple',-.55,-3.14,{height:2.88,radius:1.13,seed:340}],
  ['tree.silver-birch',-5.12,.35,{width:.88,tall:.94}],
  ['tree.maple',-.77,-3.87,{height:5.28,radius:2.05,seed:225}],
  ['tree.pine',5.12,.06,{width:.94,tall:1.09}],
  ['tree.maple',3.32,1.79,{height:4.07,radius:1.18,seed:87}],
  ['nature.boulder',3.42,4.42,{width:.87,tall:.66}],['nature.boulder',-3.98,3.34,{width:.82,tall:.64,seed:244}],
  ['nature.shale',-2.63,5.04,{}],['nature.shale',1.37,4.92,{seed:894}]
 ].map(([id,x,z,params])=>({id,x,z,params}))
 return [...grove,...props,...borders]
}
// Local drawing units relative to the centre of the trail. The entry eye is at z=8.87.
export function giantPlan(){
 const trees=[
  [-1.82,-3.48,.475,26,.35,712],[-1.72,-11.45,.218,27,.51,913],
  [1.62,-8.67,.425,26,.45,122],[2.85,-9.4,.166,24,.49,42],
  [1.86,.41,.448,22,.26,683],[-2.23,-.35,.37,20,.28,801]
 ].map(([x,z,girth,stature,skirt,seed])=>({id:'tree.redwood',x,z,params:{girth,stature,skirt,seed,spread:x<0?1.69:2.32}}))
 return [...trees,
  {id:'tree.sun-pine',x:1.03,z:-16.55},
  {id:'tree.mist-fir',x:-.95,z:-26,params:{stature:14.7}},
  {id:'tree.mist-fir',x:2.25,z:-31,params:{stature:18.3,spread:3,seed:205}},
  {id:'tree.mist-fir',x:-3.35,z:-27,params:{stature:11,spread:2,seed:384}}
 ]
}
// Metres in the meadow. The gap between the two runs of hedge is the
// crossing. Each row is an independent streaming unit with a fixed seed.
export function hedgerowPlan(){
 // The species and its library seed never change. Variation within a stand
 // is a rigid rotation and uniform size change, identical at every tier.
 const tree=(species,x,z,yaw=0,scale=1)=>({id:'tree.'+species,x,z,yaw,scale})
 const hedge=(x,z,yaw,bushHeight,hedgeLength,seed)=>({id:'plant.hedgerow',x,z,yaw,params:{bushHeight,hedgeLength,seed}})
 return [
  // At the mouth of the path, the two signature specimens, full size.
  tree('pine',-2.88,-8.8),tree('silver-birch',2.12,-10.1,-.31),tree('oak',4.65,-5.65,-1.18,1.08),
  tree('oak',-5.74,-5.74,.87,1.02),tree('black-pine',-4.8,-10.43,2.04,.72),
  tree('spruce',-5.97,-8.72,1.6,1.02),tree('fir',-3.3,-13.9,1.5,1.24),
  tree('juniper',-4.05,-4.2,.73,.69),tree('oak',-1.68,-17.1,-1.4,1.11),
  tree('spruce',1.69,-15.8,.34,.83),tree('pine',3.79,-12.4,1.14,.77),
  tree('black-pine',-.22,-12.87,.71,.63),tree('pine',6.8,-9.26,.51,1.18),
  tree('oak',5.03,-15.16,1.73,1.43),tree('oak',8.02,-12.38,2.63,1.15),
  // Overlapping crowns form an uneven ridge with low, spreading flanks.
  tree('oak',8.38,-6.74,-2.1,.88),tree('juniper',6.77,-4.76,.42,.71),
  tree('black-pine',10.08,-5.46,1.14,.71),tree('oak',11.09,-8.64,.57,.92),
  tree('pine',12.41,-13.84,2.44,.93),tree('spruce',9.41,-16.18,1.7,1.19),
  tree('oak',14.13,-11.78,1.43,.83),tree('black-pine',14.9,-7.74,1.09,.68),
  tree('oak',16.96,-9.48,-1.37,.55),tree('juniper',17.24,-8.44,1.48,.49),
  tree('black-pine',-8.28,-5.1,-.37,.83),tree('oak',-9.28,-8.39,-1.74,1.14),
  tree('pine',-8.35,-11.38,-.66,.74),tree('oak',-12.28,-9.46,.42,.87),
  tree('oak',-10.6,-4.15,1.42,.59),tree('black-pine',-13.22,-5.17,-1.4,.55),
  tree('juniper',-12.8,-6.02,1.97,.41),tree('oak',-15.13,-7.27,-.65,.44),
  // Thorn, suckers and shaded skirt beneath the boles. Break the edge
  // into separate low runs rather than a parallel row of individuals.
  hedge(-9.4,-6.62,-.14,1.85,7.4,106),hedge(-3.15,-7.57,.64,1.43,4.8,823),
  hedge(-2.65,-11.6,-.13,1.62,4.1,112),hedge(2.18,-13.56,-.81,1.47,5.6,7),
  hedge(4.04,-9.01,.46,1.76,4.9,910),hedge(8.24,-7.03,-.43,1.56,6.5,58),
  hedge(-5.17,-3.58,-.6,1.63,6,909),hedge(-2.32,-2.49,1.32,1.06,3.7,270),
  hedge(-10.2,-2.67,-.23,1.42,6.9,56),hedge(-13.56,-3.53,.71,1.32,4.7,897),
  hedge(-17.24,-2.1,-.26,.87,7,671),hedge(-14.2,.37,-.64,1.18,7,418),
  hedge(-21.1,2.11,-.61,.65,6.7,618),hedge(-8.25,.03,-.45,.83,6.76,898),
  hedge(-3.48,.23,.23,.65,2.6,20),hedge(1.69,-6.42,.87,.87,3.1,844),
  hedge(3.33,-3.62,.08,1.51,4.06,23),hedge(7.22,-2.66,-.31,1.25,6.7,89),
  hedge(12.98,-4.89,-.46,1.44,7.4,117),hedge(16.11,-6.73,-.43,1.03,6.54,76),
  hedge(19.66,-7.92,-.24,.48,4.3,814),hedge(4.63,-.14,-.83,.79,5.7,96),
  hedge(10.21,-1.24,-.5,.81,4.4,903),
  // The nearer, sunlit field boundary trails off into gaps at both ends.
  hedge(-26.3,23.61,.26,.52,3.2,223),hedge(-20.1,24.54,.19,.87,7.6,679),
  hedge(-14.59,25.85,.14,1.66,5.9,318),hedge(-11.32,26.29,.61,1.23,3.8,76),
  hedge(-9.65,27.41,.29,1.85,5.94,17),hedge(-5.59,28.16,.02,1.14,5.62,113),
  hedge(-2.68,28.96,.43,1.39,4.5,683),hedge(-.37,29.63,.73,.91,2.92,92),
  hedge(4.89,30.32,.19,.77,4.8,913),hedge(8.73,31.31,.4,.55,4.7,414),
  hedge(15.1,32,.15,.51,2,271),hedge(23.52,33.7,.48,.8,7,325),
  hedge(28.88,35.19,.1,1.21,6.47,275),hedge(20.7,16.43,-.25,.68,6.8,914)
 ]
}

export const hillOrchard=[
 ['oak',6.68,16.47,1.95,.78],['juniper',6.57,14.35,2.69,.46],
 ['oak',10.35,16.55,2.98,1.37],['juniper',11.85,16.24,2.26,.53],
 ['oak',5.14,12.01,2.73,1.02],['juniper',9.92,13.95,1.96,.36],
 ['apple',1.55,27.46,2.78,1.27],['oak',11.25,26.43,2.59,1.06],
 ['apple',11.24,33.74,2.64,1.23],['juniper',-.11,19.17,2.74,.49],
 ['oak',-6.43,11.67,3.79,1.9],['oak',-9.81,10.75,4.4,2.24],
 ['oak',-2.48,11.86,3.16,1.79],['oak',-12.94,16.73,2.75,1.31],
 ['oak',-22.43,1.25,3.16,1.5],['juniper',-3.43,-11.55,3.77,.87],
 ['oak',-16.09,-8.21,3.63,1.55],['oak',20.39,6.11,3.4,1.74],
 ['juniper',24.51,17.42,3.88,.78],['oak',18.55,-6.79,3.91,1.56],

]

// X, Z, bearing, height, length. Avoid the stair landings and gate.
export const hillHedges=[
 [6.23,17.18,1.08,.78,2.05],[6.19,14.75,1.64,.9,2.12],
 [10.08,17.18,1.46,1.2,2.86],[9.92,14.46,1.62,.99,2.24],
 [5.8,12.32,1.23,.74,2.15],[11.88,15.24,.35,1.04,2.52],
 [-22.35,34.41,.12,.98,4.97],[-17.76,34.89,.07,1.36,5.45],
 [-12.59,35.45,.26,.94,4.74],[-9.36,35.16,-.2,.61,2.28],
 [-29.14,37.22,-.33,.59,7.1],[-35.,38.22,-.17,.76,4.18],
 [10.21,31.23,.24,.62,3.21],[15.01,32.44,.14,.86,5.09],
 [19.27,33.3,.17,.7,3.88],[-30.5,65,-.27,.48,5.34],
 [-34.62,66.2,-.36,.68,4.15],[24.18,57.82,.16,.95,4.45]
]

// Identical tree recipes at three depths. The test camera looks down -Z.
export const groveStart=36
export function grovePlan(){
 const rows=[]
 function tree(species,x,d,yaw=0,scale=1){
  rows.push({id:'tree.'+species,x,z:groveStart-d,yaw,scale})
 }
 function hedge(x,d,yaw,bushHeight,hedgeLength,seed){
  rows.push({id:'plant.hedgerow',x,z:groveStart-d,yaw,params:{bushHeight,hedgeLength,seed}})
 }
 function stand(x,d,offset){
  tree('silver-birch',x,d,-.31,1)
  tree('pine',x-3.93,d+1.43,.04,1)
  tree('oak',x+4.54,d+2.95,-1.03,1)
  hedge(x-.56,d-offset,.13,1.45,5.43,823)
 }
 tree('silver-birch',-5.04,10.12,-.31,1)
 tree('pine',5.64,10.44,.04,1)
 hedge(-3.93,5.22,.13,1.45,5.43,823)
 hedge(4.47,5.91,-.42,1.16,4.65,711)
 hedge(-4.38,8.21,-.55,.77,4.5,718)
 hedge(5.48,8.15,.23,.91,4.86,904)

 stand(7.13,28.2,8.95)
 hedge(11.2,23.53,.38,1.48,5.24,109)
 hedge(3.22,24.92,.32,.86,3.52,604)
 hedge(2.97,21.76,.57,.51,2.74,89)
 hedge(-7.46,30.64,-.24,1.34,6.56,486)
 hedge(-12.46,29.87,.17,1.16,5.2,82)
 hedge(-3.61,31.36,-.34,.68,1.48,82)

 stand(-11.68,76.65,2.76)
 tree('black-pine',-5.21,80.21,1.83,1.06)
 tree('oak',-2.81,82.15,.58,.68)
 tree('spruce',-20.38,83.27,-.6,1.18)
 tree('oak',-21.01,79.32,.27,1.02)
 tree('spruce',-24.38,79.8,.27,.91)
 tree('black-pine',-27.4,80,.32,.86)
 tree('juniper',1.03,80.91,.27,.9)
 tree('oak',4.42,78,-1.25,.74)
 tree('fir',-4.93,81.53,.2,1.12)
 tree('juniper',-30.9,76.81,2.1,.65)
 hedge(-20.4,75.7,.05,1.96,8,2746)
 hedge(-28.41,75.18,-.27,1.41,6.04,244)
 hedge(-35.75,71.45,-.56,.92,7.67,36)
 hedge(-39.73,69.16,-.54,.78,3.91,91)
 hedge(-8.5,76.51,.054,1.54,5.54,209)
 hedge(-3,75.48,.25,1.54,7.91,142)
 hedge(3.77,74.3,-.18,1.58,6.83,700)
 hedge(8.92,75,-.57,1.1,3.7,898)
 hedge(13.61,74.52,-.17,.87,5.26,608)
 hedge(-30.46,57.38,-.12,.72,7.15,169)
 hedge(-21.3,55.32,.17,1.51,8,758)
 hedge(-14.21,55.24,-.27,.87,6.37,106)
 hedge(-7.53,55.86,-.42,.76,5.31,215)
 hedge(4.93,49.34,.41,1.04,7.78,98)
 hedge(11.11,48.85,.05,.78,5.43,827)
 return rows
}

export const scenes=[
 {id:'golden-field',name:'金穗原野',en:'Golden Fields',silent:true,startupTrees:true,
  refs:['tree.oak','tree.juniper','tree.apple','plant.hedgerow','nature.painted-ground','nature.painted-trail',
   'plant.golden-ears','plant.meadow-wash','plant.aster','plant.sorrel','plant.tuft','plant.rosette','nature.coast','sky.cumulus','sky.stratus','sky.fractus',
   'house.hilltown','house.farm','house.belfry','house.gate','house.chapel','house.barn'],
  note:'从麦田出发，沿着海边的土径走进红瓦山城。自由漫游或切换到沿途漫步。'},
 {id:'giants',name:'巨木森径',en:'Cathedral Pines',silent:true,
  refs:['tree.redwood','tree.sun-pine','tree.mist-fir','nature.fern-rock','plant.wind-grass','plant.sorrel','tree.spruce','tree.blue-spruce','tree.fir','plant.tuft','plant.fern','plant.rosette','nature.boulder'],
  note:'在高耸的松杉之间沿径漫步。拖动环顾，滚轮或 W / S 前后移动。'},
 {id:'coast',name:'长风海岸',en:'Windward Coast',silent:true,
  refs:['nature.coast'],note:'从远处走到浪线，观察涌浪与退潮。拖动环顾，滚轮或 W / S 前后移动。'},
 {id:'forest',name:'秋日森径',en:'Autumn Woodland',refs:[...new Set(planting.map(p=>p.id)),'plant.tuft','plant.sorrel','plant.fern','plant.rosette','animal.wolf','sky.cloud'],note:'沿小路漫步，跟随白狼探索昼夜变化的森林。'},
 {id:'camp',name:'溪畔营地',en:'Creekside Camp',refs:[...twins,...meadow,'plant.meadow-wash','camp.tent','camp.fire','sky.cloud'],note:'帐篷旁的篝火、树间的灯串与缓流的溪水。'},
 {id:'trees',name:'风格化的树',en:'Birch & Pine',refs:[...twins,'sky.cloud'],note:'旋转观察白桦与青松的枝层、叶色和迎风姿态。'},
 {id:'meadow',name:'溪石与草',en:'Stream Meadow',refs:[...meadow,'sky.cloud'],note:'沿溪岸观察草叶、苔石和水面笔触。'},
 {id:'shrine',name:'四季山门',en:'Four Seasons Gate',
  refs:[...new Set(shrinePlan().map(a=>a.id)),'shrine.paving','plant.fern','plant.tuft','plant.lupine','plant.aster'],
  note:'立在石阶前，看春花、夏荫、秋枫和冬雪。'},
 {id:'hedgerow',name:'麦田林缘',en:'Along the Hedgerow',silent:true,startupTrees:true,refs:[...new Set(hedgerowPlan().map(p=>p.id))],
  note:'从金色田坡出发，穿过灌木篱走到青松与橙叶白桦间。拖动进度条靠近，拖动画面环顾。'},
 {id:'grove',name:'麦坡林缘',en:'Grove Study',silent:true,comparison:true,startupTrees:true,
  refs:[...new Set(grovePlan().map(p=>p.id))],
  note:'在同一片麦坡对照近、中、远景。放大坡顶，拖动分隔线比较原件与精简后的树木和灌丛。'}
]
export const sceneById=Object.fromEntries(scenes.map(s=>[s.id,s]))
