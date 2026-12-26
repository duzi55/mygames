// Run from the project root. Only needed when art or definitions change.
import {build} from 'esbuild'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'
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
 // The sleeve reuses an actual scene render. Audio never enters the 3D stage.
 const albums={'music.steps':['shrine','#a44d2c'],'music.brook':['camp','#3f7481'],'music.leaves':['forest','#59734b']}
 for(const id of ids.filter(want)){
  if(albums[id])continue
  save(id,await page.evaluate(id=>thumb(id),id))
  if(errors.length)throw errors[0]
 }
 const wantedScenes=sceneIds.filter(want)
 if(wantedScenes.length){
  const sceneBundle=await build({...options,entryPoints:['src/core/main.js']})
  const sceneScript='<script>'+sceneBundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>'
  for(const id of wantedScenes){
   const html=renderSceneHTML({preset:id,transparent:true,appScript:sceneScript})
    .replace('<head>','<head><script>window.framesToDraw=[];requestAnimationFrame=f=>framesToDraw.push(f)</script>')
   await page.goto('about:blank')
   await page.setContent(html)
   save(id,await page.evaluate(id=>{
    if(id==='coast'){
     const distance=document.getElementById('distance')
     distance.value=978
     distance.dispatchEvent(new Event('input'))
    }
    framesToDraw.splice(0).forEach(f=>f(240))
    return document.querySelector('#view').toDataURL('image/webp',.94)
   },id))
   if(errors.length)throw errors[0]
  }
 }
 for(const id of Object.keys(albums).filter(want)){
  const [cover,accent]=albums[id]
  const src='data:image/webp;base64,'+readFileSync('library/thumbs/'+cover+'.webp','base64')
  save(id,await page.evaluate(async({src,accent})=>{
   const img=new Image();img.src=src;await img.decode()
   const c=document.createElement('canvas');c.width=564;c.height=466
   const g=c.getContext('2d')
   g.translate(346,231)
   g.fillStyle='#243f36';g.beginPath();g.arc(0,0,178,0,2*Math.PI);g.fill()
   for(let i=82;i<174;i+=6){
    g.strokeStyle='#ffffff20';g.beginPath();g.arc(0,0,i,0,2*Math.PI);g.stroke()
   }
   g.fillStyle=accent;g.beginPath();g.arc(0,0,79,0,2*Math.PI);g.fill()
   g.fillStyle='#fff8ea';g.beginPath();g.arc(0,0,11,0,2*Math.PI);g.fill()
   g.translate(-163,0);g.rotate(-.09)
   g.fillStyle='#fffef6';g.strokeStyle='#d0d1bd';g.lineWidth=2
   g.fillRect(-147,-160,294,320);g.strokeRect(-147,-160,294,320)
   g.drawImage(img,-146,-108,292,219)
   g.fillStyle=accent;g.fillRect(-146,114,292,32)
   g.fillStyle=accent;g.font='bold 14px Georgia';g.letterSpacing='4px';g.fillText('G R O V E',-118,-123)
   return c.toDataURL('image/webp',.94)
  },{src,accent}))
 }
}finally{await browser.close()}
