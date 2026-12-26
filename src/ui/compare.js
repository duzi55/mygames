export function startComparison(createRenderer,onReady){
 const $=id=>document.getElementById(id)
 const output=$('frame'),original=$('original'),curtain=$('compare')
 const main=document.createElement('canvas')
 main.addEventListener('webglcontextlost',()=>fail('显卡连接已中断。'))
 const compareAtlases=location.hash==='#impostor'
 let draw,level=compareAtlases?'impostor':'auto',hour=9,split=compareAtlases,zoom=false,labels=true,ratio=.405
 const reference=()=>level==='impostor'?'auto':'near'
 const cache=new Map()
 const modes=[...document.querySelectorAll('[data-level]')]
 const disable=on=>{
  for(const element of document.querySelectorAll('#tiers button,select'))element.disabled=on
  if(!on){
   $('ab').disabled=level==='near'
   $('tag').disabled=zoom||split||level!=='auto'
  }
  $('save').hidden=on
  curtain.inert=on
 }
 function fail(text){
  $('loading').hidden=false
  $('loading').firstElementChild.textContent=text
  $('viewport').setAttribute('aria-busy','false')
  $('retry').hidden=false
  disable(true)
 }
 function showLoading(active){
  $('loading').hidden=!active
  $('viewport').setAttribute('aria-busy',String(active))
  disable(active)
 }
 const tick=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 async function get(mode){
  if(cache.has(mode))return cache.get(mode)
  draw??=createRenderer(main)
  const meta=await draw(mode,hour)
  const image=document.createElement('canvas')
  image.width=1920;image.height=1080
  image.getContext('2d',{alpha:false}).drawImage(main,0,0)
  const item={image,meta}
  cache.set(mode,item)
  return item
 }
 // A 4x crop of the displayed frame never triggers a higher tier.
 const crop=()=>zoom?[538,252,480,270]:[0,0,1920,1080]
 const selected=()=>modes.find(e=>e.dataset.level===level).textContent
 function paint(target,mode){
  const ctx=target.getContext('2d',{alpha:false})
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(cache.get(mode).image,...crop(),0,0,target.width,target.height)
 }
 // Keep each still intact. During a drag only the clipping edge moves.
 function moveDivider(){
  curtain.style.setProperty('--ratio',ratio*100+'%')
  curtain.setAttribute('aria-valuenow',Math.round(ratio*100))
 }
 function refresh(){
  paint(output,level)
  if(split)paint(original,reference())
  moveDivider()
  const textured=level==='impostor'
  $('before').textContent=textured?'原远景模型':'原件'
  $('after').textContent=textured?'多角度贴图':selected()
  $('ab').textContent=textured?'远景对照':'原件对照'
  curtain.setAttribute('aria-label',$('before').textContent+'与'+$('after').textContent+'的分隔线')
  curtain.hidden=!split
  $('labels').hidden=!labels||zoom||split||level!=='auto'
  for(const button of modes)button.setAttribute('aria-pressed',button.dataset.level===level)
  $('ab').setAttribute('aria-pressed',split)
  $('tag').setAttribute('aria-pressed',!$('labels').hidden)
  $('zoom').setAttribute('aria-pressed',zoom)
  $('zoom').textContent=zoom?'返回全景':'放大坡顶'
  const {trees,shrubs}=cache.get(level).meta
  const expl=textured?(split?'拖动白线，左侧是原远景，右侧是贴图。':'')+'仅替换远处的 '+trees+' 棵树和 '+shrubs+' 丛灌木，近景和中景保持不变。':
   split?'拖动白线。左侧是原件，右侧是'+selected()+'。':level==='auto'?'三棵橙叶白桦距镜头 11.8、29.2 和 77.6 米，种子相同。':'已将全部树木和灌丛切换为'+selected()+'。'
  $('note').textContent=expl+(zoom?' 坡顶放大 4 倍，机位保持不变。':'')
  output.dataset.mode=level
  output.dataset.light=String(hour)
  output.dataset.zoom=String(zoom)
  Object.assign(output.dataset,cache.get(level).meta)
  showLoading(false)
 }
 async function update(){
  const wait=!cache.has(level)||split&&!cache.has(reference())
  if(wait){showLoading(true);await tick()}
  try{
   await get(level)
   if(split)await get(reference())
   refresh()
   onReady?.()
   onReady=null
  }catch(e){
   console.error(e)
   fail(main.getContext('webgl2')?'场景没有加载完成，请重试。':'需要支持 WebGL 2 的浏览器，请开启硬件加速。')
  }
 }
 for(const button of modes)button.addEventListener('click',()=>{
  if(level==='impostor')split=false
  level=button.dataset.level
  if(level==='impostor'){split=true;ratio=zoom ? .5 : .405}
  if(level==='near')split=false
  update()
 })
 $('sun').onchange=()=>{
  hour=+$('sun').value
  for(const {image} of cache.values()){image.width=image.height=1}
  cache.clear()
  update()
 }
 $('zoom').onclick=()=>{zoom=!zoom;ratio=zoom ? .5 : .405;refresh()}
 $('tag').onclick=()=>{labels=!labels;refresh()}
 $('ab').onclick=()=>{split=!split;ratio=zoom ? .5 : .405;update()}
 let drag=false
 function slide(e){const rect=curtain.getBoundingClientRect();ratio=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width));moveDivider()}
 curtain.onpointerdown=e=>{if(e.button!==0)return;drag=true;curtain.setPointerCapture(e.pointerId);slide(e)}
 curtain.onpointermove=e=>{if(drag)slide(e)}
 curtain.onpointerup=curtain.onpointercancel=curtain.onlostpointercapture=()=>{drag=false}
 curtain.onkeydown=e=>{
  const pos=({ArrowLeft:ratio-.02,ArrowRight:ratio+.02,Home:0,End:1})[e.key]
  if(pos===undefined)return
  e.preventDefault();ratio=Math.max(0,Math.min(1,pos));moveDivider()
 }
 $('save').onclick=e=>{
  const link=e.currentTarget
  const cv=document.createElement('canvas')
  cv.width=1920;cv.height=1080
  const g=cv.getContext('2d');g.drawImage(output,0,0)
  if(split){
   const x=Math.round(ratio*cv.width)
   if(x>0)g.drawImage(original,0,0,x,cv.height,0,0,x,cv.height)
   g.fillStyle='#fffde9'
   g.fillRect(x-1,0,2,cv.height)
  }
  link.href=cv.toDataURL('image/png')
  link.download='麦坡林缘-'+selected()+(zoom?'-坡顶':'')+(split?'-对照':'')+'-'+hour+'时.png'
 }
 update()
}
