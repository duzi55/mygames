// Build the modular, categorized GitHub Pages distribution in dist/.
// Every scene and every 3D asset category is code-split into its own chunk
// with build-time dependency isolation checks.
import {build,transform} from 'esbuild'
import {createHash} from 'node:crypto'
import {copyFileSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {options} from './options.mjs'
import {writeManifest} from './manifest.mjs'
import {renderSceneHTML} from './scene-template.mjs'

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

 const images={}
 for(const file of readdirSync('library/thumbs').filter(x=>x.endsWith('.webp'))){
  images[file.slice(0,-5)]=copy('library/thumbs/'+file)
 }
 for(const file of readdirSync('library/music').filter(x=>x.endsWith('.mp3')))copy('library/music/'+file)
 copy('library/manifest.json')
 images.placeholder='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg"/>')

 const scenes=manifest.scenes
 const categories=Object.keys(manifest.categories).filter(id=>id!=='music')
 const plans=Object.fromEntries(scenes.map(({id})=>['scenes/'+id,'src/plans/'+id+'.js']))
 const builders=Object.fromEntries(categories.map(id=>['assets/'+id,'library/builders/'+id+'.js']))

 const art={name:'web-art',setup(b){
  // Keep the static registry in offline exports only.
  b.onLoad({filter:/[\\/]src[\\/]plans\.js$/},()=>({contents:'export const plans=null'}))
  b.onResolve({filter:/^virtual:art$/},()=>({path:'art',namespace:'web'}))
  b.onLoad({filter:/.*/,namespace:'web'},()=>({contents:'export const images='+JSON.stringify(images)+',demo=null'}))
 }}

 const result=await build({
  ...options,
  entryPoints:{gallery:'library/ui/app.js',scene:'src/main.js',...plans,...builders},
  plugins:[art],
  outdir:dir,
  write:true,
  metafile:true,
  format:'esm',
  splitting:true,
  entryNames:'js/[dir]/[name]-[hash]',
  chunkNames:'js/chunks/part-[hash]'
 })
 const outputs=result.metafile.outputs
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
   if(input.includes('node_modules/three/')||input.startsWith('src/plans/')||input.startsWith('library/builders/')){
    throw Error('gallery unexpectedly imports '+input)
   }
  }
 }

 const shared=filesFor('src/main.js')
 const registry={shared:shared.map(url),scenes:{}}

 // Check actual bundled dependencies for every scene, including indirect imports.
 const sceneOwners={
  'src/plans/giants.js':['giants'],'presets/风格化的树/highland.js':['giants'],
  'src/grove.js':['forest'],'src/roam.js':['forest'],'src/wolf.js':['forest'],
  'src/camp.js':['camp'],'src/canvas.js':['camp'],'src/water.js':['camp','meadow'],
  'src/shrine-kit.js':['shrine'],'src/shrine-seasons.js':['shrine'],
  'library/stage.js':[],'library/create.js':[],'library/kaykit/load.js':[]
 }
 for(const {id,name,en} of scenes){
  const entry='src/plans/'+id+'.js'
  const files=filesFor(entry).filter(path=>!shared.includes(path))
  registry.scenes[id]={id,name,en,files:files.map(url)}
  const chunks=[...shared,...files]
  for(const chunk of chunks)for(const input of Object.keys(outputs[chunk].inputs)){
   const allowed=sceneOwners[input]
   if(allowed&&!allowed.includes(id))throw Error('scene '+id+' unexpectedly imports '+input)
   for(const other of scenes){
    if(input==='src/plans/'+other.id+'.js'&&other.id!==id)throw Error('scene '+id+' also loads '+other.id)
   }
  }
  console.log('scene',id,chunks.reduce((sum,path)=>sum+outputs[path].bytes,0),'JS bytes')
 }

 // Check actual bundled dependencies for every categorized asset builder.
 const categoryOwners={
  'presets/风格化的树/highland.js':['tree'],'presets/风格化的树/longleaf.js':['tree'],'presets/风格化的树/forest.js':['tree'],
  'src/grassland.js':['plant'],'src/understory.js':['plant','nature'],
  'src/wolf.js':['animal'],
  'src/fern-rock.js':['nature'],'src/water.js':['nature'],
  'src/camp.js':['camp'],'src/canvas.js':['camp'],'library/kaykit/load.js':['camp'],
  'src/cloud.js':['sky'],
  'src/shrine-kit.js':['shrine'],'src/shrine-stone.js':['shrine']
 }
 for(const id of categories){
  const chunks=filesFor('library/builders/'+id+'.js')
  for(const chunk of chunks)for(const input of Object.keys(outputs[chunk].inputs)){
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
  entryPoints:{'scene-loader':'src/web-loader.js'},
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
  const html=renderSceneHTML({preset:s.id,baseHref:'../',styleHref:sceneCss,appScript:loaderTag})
   .replace(/<title>.*?<\/title>/,`<title>${s.name} · 林间集</title>`)
  save(`scenes/${s.id}.html`,html)
 }

 save('licenses.txt',['node_modules/three/LICENSE','library/ui/OFL.txt','library/kaykit/LICENSE.txt'].map(read).join('\n'))
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 await buildWeb()
}
