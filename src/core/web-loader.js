import {sceneOptions} from '../ui/scene-options.js'
import {visit,viewed} from '../../library/views.js'
import {loadingScreen} from '../../library/ui/loading.js'

// The build supplies the static dependency closure of each scene. Importing
// these URLs in parallel reuses the browser's native ES module cache.
const {shared,scenes}=__SCENE_FILES__
const params=new URLSearchParams(location.search)
const preset=params.get('preset')||document.body.dataset.preset
const initial=Object.hasOwn(scenes,preset)?preset:'forest'
if(params.get('season')==='summer')document.body.dataset.season='summer'
const resolve=path=>new URL(path,document.baseURI).href
const screen=window.frameElement?.groveLoading||loadingScreen(document.body,id=>resolve('./library/thumbs/'+id+'.webp'))
const select=document.getElementById('mode')
const ui=document.querySelector('.interface')
const paint=()=>new Promise(resolvePaint=>requestAnimationFrame(()=>requestAnimationFrame(resolvePaint)))
let generation=0,shown
if(window===window.top)visit()

async function open(id){
 const token=++generation
 const plan=scenes[id]
 select.value=id
 ui.inert=true
 screen.start(plan)
 try{
  const files=[...new Set([...shared,...plan.files])]
  let count=0
  screen.update(5,'加载画笔与素材')
  const modules=await Promise.all(files.map(async url=>{
   const module=await import(resolve(url))
   if(token===generation)screen.update(5+Math.round(65*++count/files.length))
   return module
  }))
  if(token!==generation)return
  screen.update(74,'铺设地形与植被')
  await paint()
  if(token!==generation)return
  const runtime=modules[0],scene=modules[files.indexOf(plan.files[0])]
  await runtime.loadScene(id,scene)
  if(token!==generation)return
  screen.update(92,'绘制光影')
  // loadScene queues the first draw. Let it reach the compositor before revealing it.
  await paint()
  if(token!==generation)return
  ui.inert=false
  screen.finish()
  if(shown!==id){
   shown=id
   if(window===window.top)viewed(id)
   else window.frameElement?.groveViewed?.(id)
  }
  document.getElementById('view').focus()
 }catch(error){
  if(token!==generation)return
  console.error(error)
  screen.fail(()=>{
   params.set('preset',id)
   location.replace(location.pathname+'?'+params)
  })
 }
}
sceneOptions(select,scenes)
select.onchange=()=>open(select.value)
open(initial)
