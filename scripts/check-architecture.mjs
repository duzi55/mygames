// Exercise the offline registry and every factory without a DOM or an active
// renderer. Importing a scene must not start a game or allocate a canvas.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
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
for(const {category,kind,id} of assets){
 if(kind==='audio')continue
 const factory=modules[category]
 const create=kind==='gltf'?factory.loadModel:factory.builders[kind]
 assert.equal(typeof create,'function',id+' has no builder for '+kind)
}
console.log('Scene registry and categorized builders match the manifest')
