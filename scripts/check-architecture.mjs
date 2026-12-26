// Exercise the offline registry and every factory without a DOM or an active
// renderer. Importing a scene must not start a game or allocate a canvas.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {options} from './options.mjs'

const {assets,scenes,categories}=JSON.parse(readFileSync('library/manifest.json','utf8'))
const groups=Object.keys(categories).filter(id=>id!=='music')
const bundle=await build({...options,format:'esm',stdin:{resolveDir:process.cwd(),contents:[
 "export {plans} from './src/scenes/registry.js'",
 ...groups.map(id=>"export * as "+id+" from './library/builders/"+id+".js'")
].join('\n')}})
const modules=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
assert.deepEqual(Object.keys(modules.plans).sort(),scenes.map(s=>s.id).sort())
for(const {id} of scenes){
 const plan=modules.plans[id]
 assert.equal(typeof plan.build,'function',id+' needs build()')
 if(plan.view?.immersive){
  assert.equal(typeof plan.pathCamera,'function',id+' needs a route')
  assert.equal(typeof plan.floorY,'function',id+' needs ground height')
 }
}
const levels=readdirSync('dist/js/levels').filter(file=>file.endsWith('.js'))
const atlases=readdirSync('dist/js/impostors').filter(file=>file.endsWith('.js'))
for(const {category,kind,id,thumbnail,thumbnails,thumbnailRevision,impostor} of assets){
 const foliage=category==='tree'||kind==='hedgerow'
 assert.equal(Boolean(impostor),foliage,id+' unexpected atlas declaration')
 assert.equal(atlases.filter(file=>file.startsWith(id+'-')).length,Number(foliage),id+' missing or duplicate atlas')
 if(impostor){
  assert.equal(impostor.level,'impostor')
  assert(impostor.views>=25&&impostor.tileSize>=48&&impostor.variants>0)
  assert.match(impostor.revision,/^[a-f0-9]{16}$/)
 }
 if(kind==='audio'){assert(!thumbnails);continue}
 assert.equal(thumbnails.near,thumbnail)
 assert.match(thumbnailRevision,/^[a-f0-9]{16}$/)
 assert.equal(new Set(Object.values(thumbnails)).size,3)
 for(const level of ['near','middle','far']){
  const path=thumbnails[level]
  if(level!=='near')assert.equal(levels.filter(file=>file.startsWith(id+'.'+level+'-')).length,1,id+' missing or duplicate '+level+' model')
  assert.ok(existsSync(path),id+' missing '+level)
  assert.ok(existsSync('dist/'+path),id+' missing web preview '+level)
  assert.ok(readFileSync('dist/'+path).equals(readFileSync(path)),id+' stale preview '+level)
 }
 const factory=modules[category]
 const create=kind==='gltf'?factory.loadModel:factory.builders[kind]
 assert.equal(typeof create,'function',id+' has no builder for '+kind)
}
assert.equal(levels.length,assets.filter(a=>a.kind!=='audio').length*2,'Unexpected thumbnail model')
console.log('Scene registry and categorized builders match the manifest')
