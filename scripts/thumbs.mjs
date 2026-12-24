// Run from the project root. Only needed when art or definitions change.
import {build} from 'esbuild'
import {options} from './options.mjs'
import {createRequire} from 'node:module'
import {writeFileSync,readFileSync,existsSync,mkdirSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
const filter=process.argv.slice(2)
const want=id=>!filter.length||filter.includes(id)
mkdirSync('library/thumbs',{recursive:true})
function save(id,data){
 const bytes=Buffer.from(data.split(',')[1],'base64')
 writeFileSync('library/thumbs/'+id+'.webp',bytes)
 console.log(id,bytes.length)
}
try{
 const page=await browser.newPage({viewport:{width:1000,height:750}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e);console.error(e)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,750))}})
 const bundle=await build({...options,stdin:{resolveDir:process.cwd(),contents:`
 import {stage} from './library/stage.js'
 import {assets} from './library/catalog.js'
 import {scenes} from './library/scenes.js'
 const el=document.createElement('canvas'),view=stage(el)
 view.resize(564,466)
 window.list=assets.map(a=>a.id)
 window.scenes=scenes.map(s=>s.id)
 window.thumb=async id=>{
  await view.show(id);view.draw(.1)
  return el.toDataURL('image/webp',.94)
 }`}})
 await page.setContent('<!doctype html><body></body>')
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const {ids,sceneIds}=await page.evaluate(()=>({ids:window.list,sceneIds:window.scenes}))
 for(const id of ids.filter(want)){
  save(id,await page.evaluate(id=>thumb(id),id))
  if(errors.length)throw errors[0]
 }
 for(const id of sceneIds.filter(want)){
  const html=readFileSync('demo.html','utf8').replace('<body>','<body data-preset="'+id+'">').replace('<head>','<head><script>window.framesToDraw=[];requestAnimationFrame=f=>framesToDraw.push(f)</script>')
  await page.goto('about:blank')
  await page.setContent(html)
  save(id,await page.evaluate(()=>{
   framesToDraw.splice(0).forEach(f=>f(240))
   return document.querySelector('#view').toDataURL('image/webp',.94)
  }))
  if(errors.length)throw errors[0]
 }
}finally{await browser.close()}
