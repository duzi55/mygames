import {build} from 'esbuild'
import {readFileSync,readdirSync} from 'node:fs'
import {options} from './options.mjs'

// Loaded only on explicit HTML export. The offline edition embeds the same runtime.
export async function recorderTemplate(manifest){
 const {outputFiles}=await build({...options,entryPoints:['library/ui/standalone.js']})
 const songs=Object.fromEntries(readdirSync('library/music').filter(f=>f.endsWith('.mp3')).map(f=>[
  'music.'+f.slice(0,-4),'data:audio/mpeg;base64,'+readFileSync('library/music/'+f,'base64')
 ]))
 const {id,version}=manifest.assets.find(a=>a.id==='shrine.gate')
 const media=JSON.parse(readFileSync('node_modules/mediabunny/package.json','utf8'))
 const notice=['node_modules/three/LICENSE','node_modules/mediabunny/LICENSE','node_modules/meshoptimizer/LICENSE.md','node_modules/fflate/LICENSE','library/kaykit/LICENSE.txt']
  .map(path=>readFileSync(path,'utf8')).join('\n')+'\nMediabunny source: https://registry.npmjs.org/mediabunny/-/mediabunny-'+media.version+'.tgz'
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>林间集 · 录制</title>
<script id="groveTake" type="application/json">${JSON.stringify({id,version,params:{},settings:{sun:'day',song:'music.leaves'}})}</script>
<script id="groveAudio" type="application/json">${JSON.stringify(songs)}</script></head>
<body style="background:#203b30"><!--${notice.replaceAll('--','—')}--><script>${outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script></body></html>`
}
