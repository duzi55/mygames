// Automatically prepare the catalogue's two display levels. Cache on
// the generator inputs and each recipe, without a species list to maintain.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {deflateRawSync} from 'node:zlib'
import {mkdirSync,writeFileSync,readFileSync,existsSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {options} from './options.mjs'

const runtime=resolve('library/levels/prepared.js')
const compileSource=`
 import {createAsset} from './library/create.js'
 import {compileLevels} from './library/levels/compile.js'
 window.prepare=async id=>{
  const source=await createAsset(id,{},{preview:true})
  try{return await compileLevels(source)}
  finally{source.dispose()}
 }`

// A single build calls the manifest writer, the web bundler and its
// import plugin. All three use the same immutable catalogue snapshot.
let compiling,catalogue
export function loadCatalogue(){
 return catalogue??=build({bundle:true,write:false,format:'esm',stdin:{
  resolveDir:process.cwd(),
  contents:"export * from './library/catalog.js';export * from './library/scenes.js'"
 }}).then(result=>import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64')))
}

export function prepareLevels(){
 return compiling??=compileCatalogue().catch(error=>{compiling=null;throw error})
}

// Changes to a painter should also refresh the small WebPs, even when
// the recipe stays identical. Follow the category's real source imports.
// Catalogue entries themselves are compared independently, so adding
// one birch doesn't repaint every tree or unrelated preview.
function revisions(inputs){
 const cache=new Map()
 return asset=>{
  const {category}=asset
  if(!cache.has(category)){
   const paths=new Set(['library/stage.js','src/lighting/shadows.js','scripts/thumbs.mjs'])
   function visit(path){
    // esbuild resolves linked dependencies outside the project as well.
    // Hash the lock file, never a workspace-dependent node_modules path.
    if(paths.has(path)||/(^|\/)node_modules\//.test(path)||path==='library/catalog.js'||path==='library/scenes.js')return
    if(path==='library/levels/crowns.js'&&category!=='tree')return
    if(path==='library/levels/clouds.js'&&category!=='sky')return
    paths.add(path)
    for(const dep of inputs[path]?.imports||[])if(!dep.external&&dep.kind!=='dynamic-import')visit(dep.path)
   }
   visit('library/builders/'+category+'.js')
   visit('library/create.js')
   visit('library/levels/compile.js')
   visit('library/levels/restore.js')
   if(category==='sky')visit('library/levels/cloud-view.js')
   if(category==='tree'||category==='plant')visit('library/models/tree-distance.js')
   const hash=createHash('sha256').update(readFileSync('package-lock.json','utf8').replaceAll('\r\n','\n'))
   for(const path of [...paths].sort()){
    const source=readFileSync(path)
    hash.update(path).update(path.endsWith('.js')?source.toString().replaceAll('\r\n','\n'):source)
   }
   cache.set(category,hash.digest('hex'))
  }
  return createHash('sha256').update(cache.get(category)).update(JSON.stringify(asset)).digest('hex').slice(0,16)
 }
}

async function compileCatalogue(){
 const [result,{assets,byId}]=await Promise.all([
  build({...options,metafile:true,stdin:{resolveDir:process.cwd(),contents:compileSource}}),
  loadCatalogue()
 ])
 const revision=revisions(result.metafile.inputs)
 const code=result.outputFiles[0].text
 const ids=assets.filter(a=>a.kind!=='audio').map(a=>a.id)
 const cache=id=>resolve('node_modules/.cache/grove-levels/'+revision(byId[id]))
 const file=(id,k)=>cache(id)+'/'+id+'.'+k+'.json'
 const missing=ids.filter(id=>!['middle','far'].every(k=>existsSync(file(id,k))))
 if(!missing.length)return {file,ids,revision}
 return runPainter(code,async page=>{
  for(const id of missing){
   try{
    const pair=await page.evaluate(id=>window.prepare(id),id)
    mkdirSync(cache(id),{recursive:true})
    for(const k of ['middle','far']){
     const path=file(id,k),temp=path+'.'+process.pid+'.tmp'
     writeFileSync(temp,JSON.stringify(pair[k]))
     renameSync(temp,path)
    }
   }catch(err){throw Error('无法生成缩略图 '+id,{cause:err})}
  }
  console.log('生成三维缩略数据',missing.length,'件 × 中景、远景')
  return {file,ids,revision}
 })
}

export async function runPainter(code,paint){
 const executablePath=process.env.CHROME_BIN||['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/chromium-browser'].find(existsSync)
 const browser=await chromium.launch({executablePath,args:['--disable-accelerated-2d-canvas']})
 try{
  const page=await browser.newPage({offline:true})
  await page.setContent('<!doctype html>')
  await page.addScriptTag({content:code})
  return await paint(page)
 }finally{await browser.close()}
}

// Send each texture once across materials, assets and offline exports.
// Heavy meshes use a JSON header followed by their packed buffers.
// Consecutive triangle indices often differ by one even on a large mesh.
function encodeLevel(raw,textures){
 const record=JSON.parse(raw),buffers=[],imports=[],images=[]
 let offset=0
 function store(data,indexWidth){
  const buffer=Buffer.from(data,'base64')
  if(indexWidth){
   const Type=[,Uint8Array,Uint16Array,,Uint32Array][indexWidth]
   const indices=new Type(buffer.buffer,buffer.byteOffset,buffer.length/indexWidth)
   for(let i=indices.length-1;i>0;i--)indices[i]-=indices[i-1]
  }
  buffers.push(buffer)
  const start=offset
  offset+=buffer.length
  return [start,offset]
 }
 for(const mesh of record.meshes||[]){
  for(const attr of Object.values(mesh.attributes))attr[2]=store(attr[2])
  if(mesh.index)mesh.index[1]=store(mesh.index[1],mesh.index[0])
 }
 for(const m of record.materials||[]){
  for(const tex of [m.map,...Object.values(m.uniforms||{})]){
   if(!tex?.url)continue
   const id='grove-texture:'+createHash('sha256').update(tex.url).digest('hex')
   textures.set(id,tex.url)
   const local='tex'+images.length
   imports.push('import '+local+' from "'+id+'"')
   tex.url=images.push(local)-1
  }
 }
 const header=Buffer.from(JSON.stringify(record)+'\0')
 const payload=deflateRawSync(Buffer.concat([header,...buffers])).toString('base64')
 if(!images.length&&payload.length>raw.length*.89)return
 return {contents:[...imports,'import {unpack} from "./library/levels/inflate.js"',
  'export default unpack("'+payload+'",['+images.join(',')+'])'].join(';'),resolveDir:process.cwd(),loader:'js'}
}

// A single dynamic import fetches only the chosen asset and level.
// Offline exports embed the same records, with lazy instantiation.
export async function levelPlugin({only}={}){
 const {ids,file}=await prepareLevels()
 const get=(id,k)=>k+':()=>import('+JSON.stringify(file(id,k))+').then(m=>m.default)'
 const loaders=ids.filter(id=>!only||only.includes(id)).map(id=>JSON.stringify(id)+':{'+get(id,'middle')+','+get(id,'far')+'}')
 return {name:'asset-levels',setup(b){
  const textures=new Map()
  b.onResolve({filter:/^grove-texture:/},args=>({path:args.path,namespace:'grove-texture'}))
  b.onLoad({filter:/.*/,namespace:'grove-texture'},args=>({contents:textures.get(args.path),loader:'text'}))
  b.onLoad({filter:/[\\/]grove-levels[\\/].*\.json$/},args=>{
   const raw=readFileSync(args.path)
   if(raw.length<20000)return
   return encodeLevel(raw,textures)
  })
  b.onLoad({filter:/[\\/]levels[\\/]prepared\.js$/},args=>{
   if(args.path===runtime)return {contents:'export const prepared={'+loaders.join(',')+'}',resolveDir:process.cwd()}
  })
 }}
}

// A scene can elect to draw a small set synchronously in its first frame.
// Use exactly the same far records as the individual catalogue entries.
export async function writeFarSet(ids,path){
 const {file}=await prepareLevels()
 const values=ids.map(id=>JSON.stringify(id)+':'+readFileSync(file(id,'far'),'utf8'))
 const contents='{\n'+values.join(',\n')+'\n}\n'
 if(!existsSync(path)||readFileSync(path,'utf8')!==contents)writeFileSync(path,contents)
}

if(process.argv[1]===fileURLToPath(import.meta.url))await prepareLevels()
