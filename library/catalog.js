import {trailStyles} from '../src/environment/trail-styles.js'
// Stable references are independent of labels and gallery order. Shared by
// the HTML catalogue, Three.js builders, scene plans and offline exports.
export const categories = {
 tree:'树木', plant:'花草', animal:'动物', nature:'地形与山水', camp:'露营', sky:'天气',shrine:'山门建筑',house:'山城建筑',music:'音乐'
}
export const fields = {
 pathStyle:['路径样式',0,trailStyles.length-1,1,undefined,trailStyles.map(({name,key})=>({name,key}))],
 trailWidth:['路宽',.35,3,.05,'m'],leftGrass:['左侧草密度',0,100,1,'%'],rightGrass:['右侧草密度',0,100,1,'%'],
 groundStyle:['地表色板',0,1,1,undefined,[{key:'woodland',name:'林间草坡'},{key:'harvest',name:'金色旷野'}]],
 plotSize:['样地跨度',8,160,4,'m'],shortGrass:['短草点缀',0,100,1,'%'],
 strokeScale:['笔触大小',.45,2,.05,'×'],ochre:['土色占比',0,100,1,'%'],
 cloudSpan:['云带跨度',.4,16,.1,' km'],billow:['云团起伏',.5,1.5,.05],opticalDepth:['云层厚度',.4,1.8,.05],cloudCover:['云量',0,1,.01],
 cloudShade:['阴影浓度',0,1,.05],
 roofHeight:['屋脊高度',.65,1.45,.05],
 bushHeight:['灌丛高度',.5,1.9,.05,'m'],hedgeLength:['篱带长度',2,8,.1,'m'],
 earHeight:['穗高',.14,.48,.01],grassHeight:['草高',.14,.48,.01],sowing:['播种密度',.5,1.4,.05],
 fusion:['连片程度',.1,1,.05],
 bladeHeight:['草叶高度',.045,.23,.005],
 cover:['苔藓覆盖',.12,.92,.01],
 stature:['树高',6,32,.1,'m'],spread:['冠幅半径',.7,4.8,.01,'m'],
 girth:['主干半径',.06,.94,.001,'m'],skirt:['起枝高度占比',.18,.65,.01],
 canopy:['树梢高度',8,16,.1,'m'],green:['青绿叶色',0,1,1],
 seed:['生成种子',1,999999,1], height:['树高',1.2,9,.01,'m'], radius:['冠幅半径',.25,2.8,.01,'m'],
 density:['枝叶密度',.45,1.45,.05], fruit:['挂果量',0,72,1,'颗'],
 width:['横向比例',.6,1.45,.05], tall:['纵向比例',.6,1.4,.05], count:['簇数',1,45,1],
 tail:['尾巴长度',.72,1.22,.02], ears:['耳朵大小',.75,1.35,.05], pace:['动作速度',.25,1.8,.05],
 swell:['浪高倍率',.25,1.5,.05],speed:['流速',0,2,.05], wind:['风力',0,1,.05], tone:['叶色明度',.3,.88,.02],
 lightPower:['灯光强度',0,2,.05],depth:['纵深比例',.6,1.5,.05],flame:['火焰高度',.5,1.6,.05]
}
const all=[]
function add(id,name,en,group,kind,defaults,extra={}){
 const category=id.split('.')[0]
 all.push({id,category,name,en,group,kind,defaults,version:1,...extra})
}
function tree(key,name,en,group,height,radius,seed,form,extra={}){
 add('tree.'+key,name,en,group,'tree',{height,radius,density:1,...extra,seed,wind:.3},{form})
}
const needle='针叶树',ornamental='观赏树'
for(const [id,name,en,defaults] of [
 ['redwood','巨杉','Giant Redwood',{stature:26,spread:3.6,girth:.55,skirt:.36,seed:712}],
 ['sun-pine','金芽松','Sunlit Pine',{stature:9.4,spread:1.84,girth:.112,seed:892}],
 ['mist-fir','雾蓝冷杉','Mist Fir',{stature:15.7,spread:2.42,girth:.23,seed:96}]
])add('tree.'+id,name,en,needle,'highland',{...defaults,wind:.3},{source:'presets/风格化的树/highland.js'})
add('tree.pine','青松','Pine',needle,'signature',{width:1,tall:1,seed:369621,wind:.3},{part:1})
add('tree.silver-birch','橙叶白桦','Autumn Birch',ornamental,'signature',{width:1,tall:1,seed:369621,wind:.3},{part:0})
tree('ginkgo','银杏','Ginkgo',ornamental,5.9,1.8,115,'broad')
tree('spruce','云杉','Spruce',needle,7,1.51,386,'spire')
tree('maple','红枫','Red Maple',ornamental,4.9,2.16,162,'broad')
tree('blue-spruce','蓝杉','Blue Spruce',needle,6.5,1.48,414,'spire')
tree('cherry','山樱','Wild Cherry',ornamental,4.2,1.64,296,'broad')
tree('apple','苹果树','Apple Tree','果树',3.7,1.7,891,'broad',{fruit:38})
tree('oak','栎树','Oak','阔叶树',4.9,2.05,552,'broad')
tree('fir','冷杉','Fir',needle,6.6,1.34,879,'spire')
tree('birch','白桦','Birch','阔叶树',5.6,1.24,680,'broad')
tree('larch','落叶松','Larch',needle,6.32,1.24,288,'spire')
tree('juniper','圆柏','Juniper',needle,4.3,.73,772,'column')
tree('black-pine','黑松','Black Pine',needle,4.7,1.84,389,'umbrella')
for(const [id,name,en,group,count,tone] of [
 ['fern','林下蕨','Fern','地被植物',5,.58],['sorrel','酢浆草','Wood Sorrel','地被植物',16,.66],
 ['tuft','细叶草','Meadow Grass','地被植物',32,.66],['rosette','阔叶草','Rosette','地被植物',7,.58],
 ['aster','金色野菊','Golden Aster','野花',19,.62],['lupine','紫花羽扇豆','Lupine','野花',15,.64]
]) add('plant.'+id,name,en,group,'plant',{count,tone,seed:461,wind:.3})
add('plant.hedgerow','田埂灌丛','Field Hedgerow','灌木','hedgerow',{bushHeight:1.25,hedgeLength:4.6,density:1,seed:318,wind:.3},{source:'library/models/hedgerow.js'})
add('plant.golden-ears','金穗长草甸','Golden Ears','地被','grassland',{earHeight:.21,sowing:1,seed:932,wind:.25},{source:'src/environment/golden-ears.js'})
add('plant.golden-awns','金芒野草','Golden Wild Grass','地被','grassland',{grassHeight:.29,sowing:1,seed:407,wind:.25},{source:'src/environment/golden-awns.js'})
add('plant.wind-grass','风草地','Windswept Grass','地被','grassland',{density:1,bladeHeight:.115,tone:.5,seed:961,wind:.3},{source:'src/environment/grassland.js'})
add('plant.meadow-wash','连绵草甸','Painted Meadow','地被','grassland',{fusion:.85,density:1,bladeHeight:.115,tone:.58,seed:961,wind:.3},{source:'src/environment/grassland.js'})
add('animal.wolf','白狼','White Wolf','林地动物','wolf',{tail:1,ears:1,pace:1})
add('nature.painted-trail','手绘土径','Painted Footpath','地形刷','trail',{pathStyle:0,trailWidth:1.2,leftGrass:63,rightGrass:84,seed:712,wind:.25},{source:'src/environment/painted-trail.js'})
add('nature.painted-ground','手绘地表','Painted Ground','地形刷','terrain',{groundStyle:1,plotSize:72,strokeScale:1,ochre:43,shortGrass:58,seed:712,wind:0},{source:'src/environment/terrain.js'})
add('nature.fern-rock','蕨苔岩','Fern & Moss Rock','山石','rock',{cover:.63,seed:232,wind:.3},{source:'src/environment/fern-rock.js'})
add('nature.boulder','覆苔岩','Mossy Boulder','山石','rock',{width:1,tall:1,seed:92})
add('nature.shale','溪边碎石','River Stones','山石','rock',{width:1,tall:1,seed:687})
add('nature.coast','潮汐海岸','Tidal Shore','水体','coast',{swell:1,speed:1,seed:7321},{source:'src/environment/coast.js'})
add('nature.brook','浅溪','Brook','水体','water',{width:1,speed:1})
add('camp.tent','暖光帐篷','Canvas Tent','营地装备','tent',{width:1,tall:1,lightPower:1,seed:278})
add('camp.fire','篝火','Campfire','营地装备','fire',{flame:1,pace:1,seed:462})
for(const [id,name,en,file] of [
 ['barrow','独轮车','Wheelbarrow','wheelbarrow'],['barrel','橡木桶','Barrel','barrel'],
 ['logs','木柴堆','Lumber','resource_lumber'],['pail','小水桶','Water Bucket','bucket_water']
]) add('camp.'+id,name,en,'木制道具','gltf',{width:1,tall:1,depth:1},{file,license:'CC0 1.0',author:'Kay Lousberg'})
add('sky.cloud','流云','Drifting Cloud','云雾','cloud',{width:1,tall:1,seed:21973})
for(const [form,name,en,seed,cloudSpan,cloudShade] of [
 ['cumulus','晴日积云','Sunlit Cumulus',4729,3.6,.75],
 ['swept','阔笔积云','Broad Stroke Cumulus',1307,4.8,.95],
 ['stratus','天际层云','Horizon Stratus',578,7.2,.7],
 ['fair','素白浮云','Fair Weather Cloud',2108,1.8,0],
 ['fractus','随风碎云','Drifting Fractus',6132,3.2,.35],
 ['cirrus','羽状卷云','Feather Cirrus',1827,6.4,.2]
])add('sky.'+form,name,en,'云雾','cloudBank',
 {cloudSpan,tall:1,depth:1,billow:1,cloudShade,opticalDepth:1,cloudCover:1,seed,wind:.3},
 {form,source:'src/environment/cloud-bank.js'})
add('tree.longleaf','高干羽叶树','High Canopy', '阔叶树','longleaf',
 {canopy:11,radius:2.4,density:1,green:0,seed:4141,wind:.3},{source:'presets/风格化的树/longleaf.js'})
for(const [key,name,en,group] of [
 ['gate','唐破风山门','Gabled Gate','门楼'],['paving','苔青石地板','Mossy Flagstones','铺地'],['stairs','双层苔石阶','Mossy Steps','铺地'],
 ['lantern','木格石灯','Path Lantern','灯具'],['fox','石狐','Fox Guardian','石雕']
]) add('shrine.'+key,name,en,group,'shrine',{width:1,tall:1,depth:1,...(['gate','lantern'].includes(key)?{lightPower:1}:{}),...(['gate','stairs','paving'].includes(key)?{seed:219}:{})},{source:['stairs','paving'].includes(key)?'library/models/shrine-stone.js':'library/models/shrine-kit.js'})
for(const [id,name,en,group,seed,source] of [
 ['hilltown','赤瓦山城','Hilltop Village','建筑群',568,'settlement'],
 ['farm','红瓦石屋','Farmhouse','民居',115,'farm'],
 ['barn','木板谷仓','Timber Barn','民居',671,'dwelling'],
 ['belfry','尖顶钟塔','Bell Tower','城堡',281,'belfry'],
 ['chapel','石砌礼堂','Stone Chapel','城堡',163,'belfry'],
 ['gate','拱券城门','Vaulted Gate','城堡',354,'curtain']
])add('house.'+id,name,en,group,'house',{width:1,tall:1,depth:1,...(id==='farm'?{roofHeight:1}:{}),seed},
 {source:'library/models/hamlet/'+source+'.js'})
for(const [key,name,en,scenes,description] of [
 ['steps','山门小调','Temple Steps',['shrine'],'拨弦、竹笛与轻巧的木拍'],
 ['brook','溪畔晴日','Sunny Brook',['camp','meadow'],'指弹吉他、手鼓与清脆的钟琴'],
 ['leaves','叶间圆舞','Leaf Waltz',['trees','forest'],'钢琴、拨奏弦乐与单簧管'],
 ['wheat-steps','麦田小步','Wheatfield Steps',[],'长笛、尼龙弦吉他与轻快的拨弦'],
 ['shells','拾贝小曲','Seashell Tune',[],'马林巴、单簧管与明亮的钟琴'],
 ['pine-wind','松林晚风','Evening in the Pines',[],'钢琴、中音长笛与温暖的弦乐']
])add('music.'+key,name,en,'轻快纯音乐','audio',{},
 {source:'library/music/'+key+'.mp3',author:'Sound',seconds:36,scenes,description})
export const assets=all
export const byId=Object.fromEntries(all.map(a=>[a.id,a]))
// New tree presets and hedge recipes opt in through their existing builder.
export const hasImpostor=asset=>asset?.category==='tree'||asset?.kind==='hedgerow'
export function recipe(id,overrides={}){
 const a=byId[id]
 if(!a || !a.defaults)throw Error('未知素材 '+id)
 const params={...a.defaults}
 for(const [k,v] of Object.entries(overrides)){
  if(!Object.hasOwn(params,k)||!Number.isFinite(v))throw Error('参数无效 '+k)
  const [,lo,hi,step]=fields[k]
  params[k]=+Math.min(hi,Math.max(lo,lo+Math.round((v-lo)/step)*step)).toFixed(4)
 }
 return {id,version:a.version,params}
}
