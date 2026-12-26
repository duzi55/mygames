// Optional on-demand single-file offline export into gitignored dist-offline/.
// Usage:
//   npm run build:offline                -> dist-offline/index.html (full gallery)
//   node scripts/offline.mjs shrine camp -> also emit dist-offline/scenes/<id>.html
import {build} from 'esbuild'
import {recorderTemplate} from './recorder.mjs'
import {mkdirSync,readFileSync as read,readdirSync,writeFileSync} from 'node:fs'
import {options} from './options.mjs'
import {writeManifest} from './manifest.mjs'
import {levelPlugin} from './prepare-levels.mjs'
import {impostorPlugin,embedImpostors} from './prepare-impostors.mjs'
import {renderSceneHTML,renderComparisonHTML} from './scene-template.mjs'

const outDir='dist-offline'
mkdirSync(outDir,{recursive:true})
const manifest=await writeManifest()
const atlases=await impostorPlugin({offline:true})

const source=async(entry,plugins=[])=>{
 const result=await build({...options,entryPoints:[entry],plugins})
 return result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
}
const notices=['node_modules/three/LICENSE','node_modules/meshoptimizer/LICENSE.md','node_modules/fflate/LICENSE','library/ui/OFL.txt','library/kaykit/LICENSE.txt'].map(file=>'<!--\n'+read(file,'utf8').replaceAll('--','—')+'\n-->')
const only=manifest.scenes.filter(s=>s.startupTrees).flatMap(s=>s.refs)
const compiled=await source('src/core/main.js',[await levelPlugin({only}),atlases])
const demo=renderSceneHTML({appScript:'<script>'+compiled+'</script>'})+notices.slice(0,3).join('\n')
const comparisons={}
for(const s of manifest.scenes.filter(s=>s.comparison)){
 const code=await source('src/scenes/'+s.id+'/compare.js',[await levelPlugin({only:s.refs}),atlases])
 comparisons[s.id]=renderComparisonHTML('<script>'+code+'</script>')+notices.slice(0,3).join('\n')
}
const tracks=Object.fromEntries(readdirSync('library/music').filter(f=>f.endsWith('.mp3')).map(f=>[
 'music.'+f.slice(0,-4),'data:audio/mpeg;base64,'+read('library/music/'+f,'base64')
]))
const embed=page=>page.replace('<head>',()=>'<head><script id="groveAudio" type="application/json">'+JSON.stringify(tracks)+'</script>')
const data=(file,type='image/webp')=>'data:'+type+';base64,'+read(file,'base64')
const thumbs=Object.fromEntries(readdirSync('library/thumbs').filter(f=>f.endsWith('.webp')).map(f=>[f.slice(0,-5),data('library/thumbs/'+f)]))
for(const a of manifest.assets)if(a.thumbnails){
 for(const tier of ['middle','far'])thumbs[tier+'/'+a.id]=data(a.thumbnails[tier])
}
thumbs.placeholder='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150"><text x="100" y="80" text-anchor="middle" fill="#40624a" font-size="12">点击预览 3D</text></svg>')
const art={name:'local-art',setup(b){
 b.onResolve({filter:/^virtual:art$/},()=>({path:'local-art',namespace:'atlas'}))
 b.onLoad({filter:/.*/,namespace:'atlas'},()=>({contents:'export const images='+JSON.stringify(thumbs)+',demo='+JSON.stringify(demo)+',comparisons='+JSON.stringify(comparisons)}))
}}
const app=await source('library/ui/app.js',[art,await levelPlugin(),atlases])
const css=read('library/ui/style.css','utf8')
 .replace('FOREST_FONT',data('library/ui/forest.woff','font/woff'))
 .replace('FOREST_COVER',data('library/ui/cover.webp'))
const page=read('library/ui/page.html','utf8')
 .replace('/*style*/',()=>css)
 .replace('/*app*/',()=>app)
const template=await recorderTemplate(manifest)
writeFileSync(outDir+'/recorder.html',template)
// Keep only one copy of the audio bank in the enclosing offline file.
const compact=template.replace(/<script id="groveAudio" type="application\/json">[^<]+<\/script>/,'<!--groveAudio-->')
const addTemplate=html=>html.replace('<head>',()=>'<head><script type="application/json" id="groveTemplate">'+JSON.stringify(compact).replaceAll('<','\\u003c')+'</script>')
writeFileSync(outDir+'/index.html',await embedImpostors(embed(addTemplate(page)))+'\n'+notices.join('\n'))
console.log('离线总包已生成',outDir+'/index.html')

const requested=process.argv.slice(2)
if(requested.length){
 const standalone=embed(addTemplate(demo))
 mkdirSync(outDir+'/scenes',{recursive:true})
 for(const id of requested){
  const scene=manifest.scenes.find(s=>s.id===id)
  if(!scene)throw Error('未知场景 '+id)
  if(comparisons[id]){
   writeFileSync(`${outDir}/scenes/${id}.html`,await embedImpostors(comparisons[id],scene.refs))
   console.log('离线对照场景已生成',`${outDir}/scenes/${id}.html`)
   continue
  }
  const take={kind:'scene',id,version:1,season:'autumn',settings:{motion:'still'}}
  const marker='<script id="groveTake" type="application/json">'+JSON.stringify(take)+'</script>'
  writeFileSync(`${outDir}/scenes/${id}.html`,standalone.replace('<body>',()=>`<body data-preset="${id}">`+marker))
  console.log('离线场景已生成',`${outDir}/scenes/${id}.html`)
 }
}
