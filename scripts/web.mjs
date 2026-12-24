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
const art={name:'web-art',setup(b){
 b.onResolve({filter:/^virtual:art$/},()=>({path:'art',namespace:'web'}))
 b.onLoad({filter:/.*/,namespace:'web'},()=>({contents:'export const images='+JSON.stringify(images)+',demo=null'}))
}}
const result=await build({...options,entryPoints:{gallery:'library/ui/app.js',scene:'src/main.js'},
 plugins:[art],outdir:dir,write:true,metafile:true,format:'esm',splitting:true,
 entryNames:'js/[name]-[hash]',chunkNames:'js/part-[hash]'})
function script(entry){
 const [file]=Object.entries(result.metafile.outputs).find(([,info])=>info.entryPoint===entry)
 return '<script type="module" src="./'+relative(dir,file).replaceAll('\\','/')+'"></script>'
}
const css=read('library/ui/style.css')
 .replace('FOREST_FONT',copy('library/ui/forest.woff'))
 .replace('FOREST_COVER',copy('library/ui/cover.webp'))
save('index.html',read('library/ui/page.html')
 .replace('/*style*/',()=>css)
 .replace('<script>/*app*/</script>',()=>script('library/ui/app.js')))
const selectScene=`<script>
const params=new URLSearchParams(location.search)
document.body.dataset.preset=params.get('preset')||'forest'
if(params.get('season')==='summer')document.body.dataset.season='summer'
</script>`
save('scene.html',read('src/page.html').replace('<!--app-->',()=>selectScene+script('src/main.js')))
save('licenses.txt',['node_modules/three/LICENSE','library/ui/OFL.txt','library/kaykit/LICENSE.txt'].map(read).join('\\n'))
