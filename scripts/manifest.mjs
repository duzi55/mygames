// Emit a plain-data index usable from another tool without Three.js / WebGL.
import {writeFileSync,existsSync,readdirSync,readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {writeFarSet,prepareLevels,loadCatalogue} from './prepare-levels.mjs'
import {prepareImpostors} from './prepare-impostors.mjs'

export async function writeManifest(){
 const {categories,fields,assets,byId,recipe,scenes,planting}=await loadCatalogue()
 assert.equal(new Set([...assets,...scenes].map(a=>a.id)).size,assets.length+scenes.length,'Duplicate ID')
 // A misplaced source should fail the build, not the first visit to the scene.
 const sections=['camera','core','environment','lighting','materials','scenes','ui']
 assert.deepEqual(readdirSync('src').filter(name=>!name.startsWith('.')).sort(),sections,'Unexpected src root entry')
 const sceneDirs=readdirSync('src/scenes',{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name)
 assert.deepEqual(sceneDirs.sort(),scenes.map(s=>s.id).sort(),'Scene directories differ from catalogue')
 for(const {id} of scenes)assert.ok(existsSync('src/scenes/'+id+'/index.js'),id+' 缺少入口')
 const preview=a=>'library/thumbs/'+a.id+'.webp'
 const thumbnails=a=>({near:preview(a),middle:'library/thumbs/middle/'+a.id+'.webp',far:'library/thumbs/far/'+a.id+'.webp'})
 const previous=existsSync('library/manifest.json')?JSON.parse(readFileSync('library/manifest.json','utf8')).assets:[]
 const {revision}=await prepareLevels()
 const {metadata}=await prepareImpostors()
 const changes=assets.filter(a=>{
  if(a.kind==='audio')return false
  const old=previous.find(b=>b.id===a.id)
  return old?.thumbnailRevision!==revision(a)||Object.values(thumbnails(a)).some(path=>!existsSync(path))
 })
 if(changes.length)execFileSync(process.execPath,['scripts/thumbs.mjs',...changes.map(a=>a.id)],{stdio:'inherit'})
 for(const a of [...assets,...scenes]){
  if(!existsSync(preview(a)))console.warn('缺少预览图，请执行 node scripts/thumbs.mjs '+a.id)
  if(a.refs){
   assert.equal(new Set(a.refs).size,a.refs.length)
   for(const key of a.refs)assert.ok(byId[key],a.id+' 引用了不存在的素材 '+key)
  }else{
   if(a.source?.endsWith('.js'))assert.ok(existsSync(a.source),a.id+' 缺少源码 '+a.source)
   assert.ok(categories[a.category])
   assert.deepEqual(recipe(a.id).params,recipe(a.id,a.defaults).params)
   if(a.kind==='audio'){
    assert.ok(existsSync(a.source))
    for(const key of a.scenes)assert.ok(scenes.some(s=>s.id===key))
   }else{
    assert.ok(existsSync('library/builders/'+a.category+'.js'),'缺少分类生成器 library/builders/'+a.category+'.js')
   }
   if(a.license){
    assert.ok(a.author)
    for(const ext of ['.gltf','.bin'])assert.ok(existsSync('library/kaykit/'+a.file+ext))
   }
  }
 }
 assert.ok(planting.length<=32,'Increase the transmission uniform capacity in light.js before planting more trees')
 for(const scene of scenes)if(scene.startupTrees){
  await writeFarSet(scene.refs.filter(id=>byId[id].category==='tree'),'src/scenes/'+scene.id+'/canopies.json')
 }
 const output={
  schemaVersion:1,
  entry:'index.html',
  pages:'https://duzi55.github.io/mygames/',
  guide:'AGENTS.md',
  architecture:'ARCHITECTURE.md',
  factory:'library/create.js',
  thumbnailFactory:'library/create.js#createThumbnail',
  builders:'library/builders',
  categories,
  parameters:Object.fromEntries(Object.entries(fields).map(([id,[label,min,max,step,unit,choices]])=>[id,{label,min,max,step,unit,choices}])),
  assets:assets.map(a=>({...a,thumbnail:preview(a),...(a.kind==='audio'?{}:{thumbnails:thumbnails(a),thumbnailRevision:revision(a)}),
   ...(metadata[a.id]?{impostor:metadata[a.id]}:{}),
   usedBy:a.scenes??scenes.filter(s=>s.refs.includes(a.id)).map(s=>s.id)})),
  scenes:scenes.map(s=>({...s,page:'scenes/'+s.id+'.html',thumbnail:preview(s)})),
  planting
 }
 writeFileSync('library/manifest.json',JSON.stringify(output,null,2)+'\n')
 console.log('索引已校验',assets.length,'件素材',scenes.length,'个场景',planting.length,'个种植位置')
 return output
}
