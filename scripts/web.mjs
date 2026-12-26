// Build the modular, categorized GitHub Pages distribution in dist/.
// Every scene and every 3D asset category is code-split into its own chunk
// with build-time dependency isolation checks.
import {build,transform} from 'esbuild'
import {createHash} from 'node:crypto'
import {copyFileSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {options} from './options.mjs'
import {recorderTemplate} from './recorder.mjs'
import {writeManifest} from './manifest.mjs'
import {levelPlugin,prepareLevels} from './prepare-levels.mjs'
import {renderSceneHTML,renderComparisonHTML} from './scene-template.mjs'

const dir='dist'
const read=file=>readFileSync(file,'utf8')
const save=(file,data)=>{
 mkdirSync(dirname(dir+'/'+file),{recursive:true})
 writeFileSync(dir+'/'+file,data)
}
function copy(file){
 mkdirSync(dirname(dir+'/'+file),{recursive:true})
 copyFileSync(file,dir+'/'+file)
 return './'+file
}
async function emitStyle(name,css){
 const {code}=await transform(css,{loader:'css',minify:true})
 const hash=createHash('sha256').update(code).digest('hex').slice(0,8)
 const file=`styles/${name}-${hash}.css`
 save(file,code)
 return './'+file
}

export async function buildWeb(){
 const manifest=await writeManifest()
 rmSync(dir,{recursive:true,force:true})
 mkdirSync(dir,{recursive:true})

 save('recorder.html',await recorderTemplate(manifest))
 const images={}
 for(const a of manifest.assets)if(a.thumbnails){
  for(const tier of ['middle','far'])images[tier+'/'+a.id]=copy(a.thumbnails[tier])
 }
 for(const file of readdirSync('library/thumbs').filter(x=>x.endsWith('.webp'))){
  images[file.slice(0,-5)]=copy('library/thumbs/'+file)
 }
 for(const file of readdirSync('library/music').filter(x=>x.endsWith('.mp3')))copy('library/music/'+file)
 copy('library/manifest.json')
 images.placeholder='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg"/>')

 const scenes=manifest.scenes
 const categories=Object.keys(manifest.categories).filter(id=>id!=='music')
 const plans=Object.fromEntries(scenes.map(({id})=>['scenes/'+id,'src/scenes/'+id+'/index.js']))
 const comparisons=Object.fromEntries(scenes.filter(s=>s.comparison).map(({id})=>['comparisons/'+id,'src/scenes/'+id+'/compare.js']))
 const builders=Object.fromEntries(categories.map(id=>['assets/'+id,'library/builders/'+id+'.js']))
 const {ids,file}=await prepareLevels()
 const thumbnails=Object.fromEntries(ids.flatMap(id=>['middle','far'].map(k=>['levels/'+id+'.'+k,file(id,k)])))

 const art={name:'web-art',setup(b){
  // Keep the static registry in offline exports only.
  b.onLoad({filter:/[\\/]src[\\/]scenes[\\/]registry\.js$/},()=>({contents:'export const plans=null'}))
  b.onResolve({filter:/^virtual:art$/},()=>({path:'art',namespace:'web'}))
  b.onLoad({filter:/.*/,namespace:'web'},()=>({contents:'export const images='+JSON.stringify(images)+',demo=null,comparisons=null'}))
 }}

 const result=await build({
  ...options,
  entryPoints:{gallery:'library/ui/app.js',scene:'src/core/main.js',...plans,...comparisons,...builders,...thumbnails},
  plugins:[art,await levelPlugin()],
  outdir:dir,
  write:true,
  metafile:true,
  format:'esm',
  splitting:true,
  entryNames:'js/[dir]/[name]-[hash]',
  chunkNames:'js/chunks/part-[hash]'
 })
 const outputs=result.metafile.outputs
 // Keep the shared runtime independent of individual scenes. A scene
 // entry can import runtime helpers, but not another scene's implementation.
 for(const [file,info] of Object.entries(result.metafile.inputs)){
  if(!file.startsWith('src/'))continue
  for(const {path} of info.imports){
   if(path.startsWith('src/scenes/')&&!file.startsWith('src/scenes/')&&path!=='src/scenes/registry.js')
    throw Error(file+' depends on a scene: '+path)
  }
 }
 function filesFor(entry){
  const match=Object.entries(outputs).find(([,info])=>info.entryPoint===entry)
  if(!match)throw Error('Missing build output for '+entry)
  const files=new Set()
  function visit(path){
   if(files.has(path))return
   files.add(path)
   for(const dep of outputs[path].imports)if(dep.kind==='import-statement')visit(dep.path)
  }
  visit(match[0])
  return [...files]
 }
 const url=file=>'./'+relative(dir,file).replaceAll('\\','/')

 // Verify the home gallery entry remains free of 3D code and Three.js.
 const galleryFiles=filesFor('library/ui/app.js')
 for(const chunk of galleryFiles){
  for(const input of Object.keys(outputs[chunk].inputs)){
   if(input.includes('node_modules/three/')||input.startsWith('src/scenes/')||input.startsWith('library/builders/')||input.startsWith('library/levels/')){
    throw Error('gallery unexpectedly imports '+input)
   }
  }
 }
 for(const chunk of filesFor('library/stage.js')){
  for(const input of Object.keys(outputs[chunk].inputs)){
   if(input.includes('/grove-levels/')||input.startsWith('library/levels/')||input.includes('node_modules/meshoptimizer/'))
    throw Error('Original preview eagerly loads '+input)
  }
 }

 for(const entry of Object.values(builders)){
  if(!Object.values(outputs).some(chunk=>chunk.imports.some(dep=>
   dep.kind==='dynamic-import'&&outputs[dep.path]?.entryPoint===entry)))
   throw Error('Missing category loader for '+entry)
 }
 const shared=filesFor('src/core/main.js')
 const registry={shared:shared.map(url),scenes:{}}

 // Check actual bundled dependencies for every scene, including indirect imports.
 const sceneOwners={
  'src/environment/coast.js':['coast','golden-field'],
  'src/environment/grain-stands.js':['golden-field'],'src/materials/grain-stand.js':['golden-field'],
  'src/environment/wheat-field.js':['golden-field'],'src/environment/vegetation.js':['hedgerow','grove','golden-field'],
  'src/environment/painted-trail.js':['golden-field'],'src/environment/cloud-bank.js':['golden-field'],
  'library/models/hamlet/settlement.js':['golden-field'],
  'src/scenes/giants/index.js':['giants'],'presets/风格化的树/highland.js':['giants'],
  'src/scenes/forest/grove.js':['forest'],'src/camera/roam.js':['forest'],'library/models/wolf.js':['forest'],
  'library/models/camp.js':['camp'],'library/models/canvas.js':['camp'],'src/environment/water.js':['camp','meadow'],
  'library/models/shrine-kit.js':['shrine'],'src/scenes/shrine/shrine-seasons.js':['shrine'],
  'library/stage.js':[],'library/create.js':[],'library/kaykit/load.js':[]
 }
 for(const {id,name,en} of scenes){
  const entry='src/scenes/'+id+'/index.js'
  const files=filesFor(entry).filter(path=>!shared.includes(path))
  registry.scenes[id]={id,name,en,files:files.map(url)}
  const chunks=[...shared,...files]
  const comparison=comparisons['comparisons/'+id]
  const dependencies=comparison?new Set([...chunks,...filesFor(comparison)]):chunks
  for(const chunk of dependencies)for(const input of Object.keys(outputs[chunk].inputs)){
   const allowed=sceneOwners[input]
   if(allowed&&!allowed.includes(id))throw Error('scene '+id+' unexpectedly imports '+input)
   if(input.startsWith('src/scenes/')&&!input.startsWith('src/scenes/'+id+'/')&&input!=='src/scenes/registry.js')
    throw Error('scene '+id+' also loads '+input)
  }
  console.log('scene',id,chunks.reduce((sum,path)=>sum+outputs[path].bytes,0),'JS bytes')
 }

 // Check actual bundled dependencies for every categorized asset builder.
 const categoryOwners={
  'src/environment/coast.js':['nature'],
  'presets/风格化的树/highland.js':['tree'],'presets/风格化的树/longleaf.js':['tree'],'presets/风格化的树/forest.js':['tree'],
  'src/environment/grassland.js':['plant'],'src/environment/understory.js':['plant','nature'],
  'library/models/wolf.js':['animal'],
  'src/environment/terrain.js':['nature'],'src/environment/field-grass.js':['nature'],'src/environment/painted-trail.js':['nature'],
  'src/environment/trail-field.js':['nature'],'src/materials/trail-paint.js':['nature'],
  'src/materials/dry-stroke.js':['nature'],'src/materials/slope-wash.js':['nature'],'src/materials/terrain.js':['nature'],
  'src/environment/fern-rock.js':['nature'],'src/environment/water.js':['nature'],
  'library/models/camp.js':['camp'],'library/models/canvas.js':['camp'],'library/kaykit/load.js':['camp'],
  'src/environment/cloud.js':['sky'],'src/environment/cloud-bank.js':['sky'],
  'src/environment/cloud-weather.js':['sky'],'src/materials/cloud-paint.js':['sky'],
  'library/models/hamlet/settlement.js':['house'],'src/materials/house-paint.js':['house'],
  'library/models/shrine-kit.js':['shrine'],'library/models/shrine-stone.js':['shrine']
 }
 for(const id of categories){
  const chunks=filesFor('library/builders/'+id+'.js')
  for(const chunk of chunks)for(const input of Object.keys(outputs[chunk].inputs)){
   if(input.startsWith('src/scenes/'))throw Error('asset category '+id+' loads scene '+input)
   const allowed=categoryOwners[input]
   if(allowed&&!allowed.includes(id))throw Error('asset category '+id+' unexpectedly imports '+input)
   for(const other of categories){
    if(input==='library/builders/'+other+'.js'&&other!==id)throw Error('asset category '+id+' also loads '+other)
   }
  }
  console.log('asset',id,chunks.reduce((sum,path)=>sum+outputs[path].bytes,0),'JS bytes')
 }

 // Emit external content-hashed stylesheets (paths inside dist/styles/ use ../).
 copy('library/ui/forest.woff')
 copy('library/ui/cover.webp')
 const galleryCss=await emitStyle('gallery',read('library/ui/style.css')
  .replace('FOREST_FONT','../library/ui/forest.woff')
  .replace('FOREST_COVER','../library/ui/cover.webp'))
 const sceneCss=await emitStyle('scene',read('src/ui/scene.css'))

 // Gallery home page
 save('index.html',read('library/ui/page.html')
  .replace('<style>/*style*/</style>',()=>`<link rel="stylesheet" href="${galleryCss}">`)
  .replace('<script>/*app*/</script>',()=>`<script type="module" src="${url(galleryFiles[0])}"></script>`))

 // Shared scene loader module (reused by scene.html and every scenes/<id>.html)
 const loaderBuild=await build({
  ...options,
  entryPoints:{'scene-loader':'src/core/web-loader.js'},
  define:{__SCENE_FILES__:JSON.stringify(registry)},
  outdir:dir,
  write:true,
  metafile:true,
  format:'esm',
  entryNames:'js/[name]-[hash]'
 })
 const loaderUrl=url(Object.keys(loaderBuild.metafile.outputs)[0])
 const loaderTag=`<script type="module" src="${loaderUrl}"></script>`

 // Generic scene iframe / deep-link player (?preset=<id>)
 save('scene.html',renderSceneHTML({styleHref:sceneCss,appScript:loaderTag}))

 // Direct categorized standalone scene pages (dist/scenes/<id>.html)
 for(const s of scenes){
  if(s.comparison){
   const script=url(filesFor(comparisons['comparisons/'+s.id])[0]).slice(2)
   const tag=`<script type="module" src="../${script}" onerror="document.querySelector('#loading em').textContent='场景加载失败。';document.getElementById('retry').hidden=false"></script>`
   save('scenes/'+s.id+'.html',renderComparisonHTML(tag))
   continue
  }
  const html=renderSceneHTML({preset:s.id,baseHref:'../',styleHref:sceneCss,appScript:loaderTag})
   .replace(/<title>.*?<\/title>/,`<title>${s.name} · 林间集</title>`)
  save(`scenes/${s.id}.html`,html)
 }

 save('licenses.txt',['node_modules/three/LICENSE','node_modules/meshoptimizer/LICENSE.md','node_modules/fflate/LICENSE','library/ui/OFL.txt','library/kaykit/LICENSE.txt'].map(read).join('\n'))
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 await buildWeb()
}
