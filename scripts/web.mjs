// Pages and offline exports share the same UI and scene code. Only the packaging differs.
import {build} from 'esbuild'
import {copyFileSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {relative} from 'node:path'
import {options} from './options.mjs'
const dir='dist'
const read=file=>readFileSync(file,'utf8')
const save=(file,data)=>writeFileSync(dir+'/'+file,data)
function copy(file){
 mkdirSync(dir+'/'+file.slice(0,file.lastIndexOf('/')),{recursive:true})
 copyFileSync(file,dir+'/'+file)
 return './'+file
}
const images={}
for(const file of readdirSync('library/thumbs').filter(x=>x.endsWith('.webp'))){
 images[file.slice(0,-5)]=copy('library/thumbs/'+file)
}
for(const file of readdirSync('library/music').filter(x=>x.endsWith('.mp3')))copy('library/music/'+file)
images.placeholder='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg"/>')
const scenes=JSON.parse(read('library/manifest.json')).scenes
const plans=Object.fromEntries(scenes.map(({id})=>[id,'src/plans/'+id+'.js']))
const art={name:'web-art',setup(b){
 // Keep the static registry in offline exports only.
 b.onLoad({filter:/[\\/]src[\\/]plans\.js$/},()=>({contents:'export const plans=null'}))
 b.onResolve({filter:/^virtual:art$/},()=>({path:'art',namespace:'web'}))
 b.onLoad({filter:/.*/,namespace:'web'},()=>({contents:'export const images='+JSON.stringify(images)+',demo=null'}))
}}
const result=await build({...options,entryPoints:{gallery:'library/ui/app.js',scene:'src/main.js',...plans},
 plugins:[art],outdir:dir,write:true,metafile:true,format:'esm',splitting:true,
 entryNames:'js/[name]-[hash]',chunkNames:'js/part-[hash]'})
const outputs=result.metafile.outputs
function filesFor(entry){
 const [file]=Object.entries(outputs).find(([,info])=>info.entryPoint===entry)
 const files=new Set()
 function visit(path){
  if(files.has(path))return
  files.add(path)
  for(const dep of outputs[path].imports)if(dep.kind==='import-statement')visit(dep.path)
 }
 visit(file)
 return [...files]
}
const url=file=>'./'+relative(dir,file).replaceAll('\\','/')
const shared=filesFor('src/main.js')
const registry={shared:shared.map(url),scenes:{}}
// Check actual bundled dependencies, including indirect imports through helpers.
const owners={
 'src/plans/giants.js':['giants'],'presets/风格化的树/highland.js':['giants'],
 'src/grove.js':['forest'],'src/roam.js':['forest'],'src/wolf.js':['forest'],
 'src/camp.js':['camp'],'src/canvas.js':['camp'],'src/water.js':['camp','meadow'],
 'src/shrine-kit.js':['shrine'],'src/shrine-seasons.js':['shrine'],
 'library/stage.js':[],'library/kaykit/load.js':[]
}
for(const {id,name,en} of scenes){
 const files=filesFor(plans[id]).filter(path=>!shared.includes(path))
 registry.scenes[id]={id,name,en,files:files.map(url)}
 const chunks=[...shared,...files]
 for(const chunk of chunks)for(const input of Object.keys(outputs[chunk].inputs)){
  const allowed=owners[input]
  if(allowed&&!allowed.includes(id))throw Error(id+' unexpectedly imports '+input)
  for(const [other,path] of Object.entries(plans)){
   if(input===path&&other!==id)throw Error(id+' also loads the '+other+' entry')
  }
 }
 console.log(id,chunks.reduce((sum,path)=>sum+outputs[path].bytes,0),'JS bytes')
}
const css=read('library/ui/style.css')
 .replace('FOREST_FONT',copy('library/ui/forest.woff'))
 .replace('FOREST_COVER',copy('library/ui/cover.webp'))
save('index.html',read('library/ui/page.html')
 .replace('/*style*/',()=>css)
 .replace('<script>/*app*/</script>',()=>'<script type="module" src="'+url(filesFor('library/ui/app.js')[0])+'"></script>'))
const bootstrap=await build({...options,entryPoints:['src/web-loader.js'],define:{__SCENE_FILES__:JSON.stringify(registry)}})
save('scene.html',read('src/page.html').replace('<!--app-->',()=>'<script>'+bootstrap.outputFiles[0].text+'</script>'))
save('licenses.txt',['node_modules/three/LICENSE','library/ui/OFL.txt','library/kaykit/LICENSE.txt'].map(read).join('\\n'))
