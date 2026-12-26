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
export const scenes=[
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
  note:'立在石阶前，看春花、夏荫、秋枫和冬雪。'}
]
export const sceneById=Object.fromEntries(scenes.map(s=>[s.id,s]))
