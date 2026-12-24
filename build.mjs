import {build} from 'esbuild'
import {readFileSync as read,writeFileSync,readdirSync} from 'node:fs'
import {options} from './scripts/options.mjs'
const source=async (entry,plugins=[])=>{
 const result=await build({...options,entryPoints:[entry],plugins})
 return result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
}
const notices=['node_modules/three/LICENSE','library/ui/OFL.txt','library/kaykit/LICENSE.txt'].map(file=>'<!--\n'+read(file,'utf8').replaceAll('--','—')+'\n-->')
const html=read('src/page.html','utf8')
const compiled=await source('src/main.js')
const demo=html.replace('<!--app-->',()=>'<script>'+compiled+'</script>')+notices[0]
writeFileSync('demo.html',demo)
writeFileSync('presets/风格化的树/风格化的树.html',demo.replace('<body>','<body data-preset="trees">'))
const data=(file,type='image/webp')=>'data:'+type+';base64,'+read(file,'base64')
const thumbs=Object.fromEntries(readdirSync('library/thumbs').filter(f=>f.endsWith('.webp')).map(f=>[f.slice(0,-5),data('library/thumbs/'+f)]))
const art={name:'local-art',setup(b){
 b.onResolve({filter:/^virtual:art$/},()=>({path:'local-art',namespace:'atlas'}))
 b.onLoad({filter:/.*/,namespace:'atlas'},()=>({contents:'export const images='+JSON.stringify(thumbs)+',demo='+JSON.stringify(demo)}))
}}
const app=await source('library/ui/app.js',[art])
const css=read('library/ui/style.css','utf8').replace('FOREST_FONT',data('library/ui/forest.woff','font/woff')).replace('FOREST_COVER',data('library/ui/cover.webp'))
const page=read('library/ui/page.html','utf8').replace('/*style*/',()=>css).replace('/*app*/',()=>app)
writeFileSync('index.html',page+'\n'+notices.join('\n'))
