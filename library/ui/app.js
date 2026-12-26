import {trailControls} from './trail-controls.js'
import {bindRecorder} from '../../src/ui/record-button.js'
import {recorderLibrary} from './recorder-library.js'
import {visit,viewed,captions} from '../views.js'
import {loadingScreen} from './loading.js'
import {assets,byId,categories,fields,recipe} from '../catalog.js'
import {scenes,sceneById} from '../scenes.js'
import {icon as I} from './icons.js'
import {songURL,scenePlayer} from '../music.js'
import {images,demo,comparisons} from 'virtual:art'
const $=s=>document.querySelector(s)
const query=$('#query'),entries=$('#entries'),inspect=$('#inspect'),world=$('#world')
const canvas=document.createElement('canvas')
canvas.setAttribute('aria-label','拖动旋转，滚轮缩放')
let previewStage,recentTake
const storage={
 get(key,otherwise){try{return JSON.parse(localStorage.getItem('grove.v1.'+key))??otherwise}catch{return otherwise}},
 set(key,val){try{localStorage.setItem('grove.v1.'+key,JSON.stringify(val));return true}catch{return false}}
}
const liked=new Set(storage.get('hearts',[]))
// Consolidate favourites saved before the seasonal views were merged.
if(liked.delete('shrine-green')){liked.add('shrine');storage.set('hearts',[...liked])}
let mode='scenes',cat='tree',group='',source='',layout=storage.get('view','grid'),sort='default',toastTimer,lastRoute='',cleanup
const tabs={scenes:['场景集','scenes'],assets:['素材库','grid'],saved:['我的收藏','heart']}
const assetUrl=id=>'#asset/'+id,sceneUrl=id=>'#scene/'+id
const key=(name,fallback)=>Object.hasOwn(categories,name)?name:fallback
const btn=(cmd,label,ico,sel='',sz=18)=>`<button type="button" data-cmd="${cmd}" class="${sel}" title="${label}" aria-label="${label}">${I(ico,sz)}</button>`
function notify(text){
 const e=$('#toast')
 ;(document.querySelector('dialog[open]')||document.body).append(e)
 e.textContent=text;e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),2100)
}
async function copy(str){
 try{await navigator.clipboard.writeText(str)}
 catch{
  const area=document.createElement('textarea')
  area.value=str;area.style='position:fixed;opacity:0;left:0;top:0'
  const parent=document.querySelector('dialog[open]')||document.body
  parent.append(area);area.select()
  const ok=document.execCommand('copy');area.remove()
  if(!ok){window.prompt('复制素材引用',str);return}
 }
 notify('已复制素材引用')
}
function heart(id){
 const v=liked.has(id),name=(byId[id]||sceneById[id]).name
 return btn('like:'+id,(v?'取消收藏':'收藏')+name,'heart',v?'heart on':'heart',18)
}
const tabLinks=()=>Object.entries(tabs).map(([id,[title,ic]])=>
 `<a href="#${id}${id==='assets'?'/tree':''}" class="${id===mode?'sel':''}" ${id===mode?'aria-current="page"':''}>${I(ic,19)}${title}</a>`).join('')
const sceneList=[sceneById.shrine,...scenes.filter(s=>s.id!=='shrine')]
function header(){
 $('#tabs').innerHTML=tabLinks()+'<a href="#recorder" class="record-link" aria-haspopup="dialog">'+I('camera',20)+'通用录制器</a>'
 const n=mode==='scenes',f=mode==='saved'
 $('h1').textContent=f?'我的收藏':n?'微缩场景集':'自然素材库'
 $('#eyebrow').textContent=f?'FAVORITES':n?'SCENE COLLECTION':'ASSET LIBRARY'
 $('#stats').innerHTML=f?`${assets.filter(a=>liked.has(a.id)).length} 件素材<i></i>${scenes.filter(a=>liked.has(a.id)).length} 个场景`:n?`${scenes.length} 个场景<i></i><span data-views="site">实时三维漫游</span>`:`${assets.length} 件素材<i></i>${Object.keys(categories).length} 个分类`
 document.title='林间集 · '+$('h1').textContent
}
function side(){
 const counts=cat=>assets.filter(a=>(cat==='all'||cat===a.category)&&matchSource(a)).length
 $('aside').innerHTML='<h2>素材分类</h2><div class="kinds">'+Object.entries({all:'全部素材',...categories}).map(([id,name])=>
  `<a href="#assets/${id}" class="${cat===id?'sel':''}">${I(id)}${name}<small>${counts(id)}</small></a>`).join('')+'</div>'+
  '<div class="sources"><h2>素材来源</h2>'+[['own','程序化生成'],['cc0','CC0 开放素材'],['audio','Sound 音乐']].map(([k,v])=>`<label><input type="checkbox" value="${k}" ${source===k?'checked':''}>${v}</label>`).join('')+'</div>'
}
function matchSource(a){return !source||(source==='audio'?a.kind==='audio':source==='cc0'?!!a.license:!a.license&&a.kind!=='audio')}
const sortMap={default:'默认排序',name:'名称排序',new:'最近收录'}
function card(a){
 const isScene=!!a.refs
 return `<article class="card ${isScene?'landscape':''}">
  <a class="hit" href="${isScene?sceneUrl(a.id):assetUrl(a.id)}">
   <span class="picture${a.kind==='cloudBank'?' cloud-sky':''}"><img loading="lazy" decoding="async" alt="${a.name}" src="${images[a.id]||images.placeholder}" draggable="false">${a.license?'<span class="mark">CC0</span>':''}</span>
   <span class="caption" data-group="${isScene?'':categories[a.category]+'  /  '+a.group}"><strong>${a.name}${isScene?'<span class="view-count" data-views="scene-'+a.id+'"></span>':''}</strong><small>${a.en}</small>${isScene?'<p>'+a.note+'</p>':''}</span>
  </a>
  ${heart(a.id)}
  ${isScene?`<button class="related" data-cmd="refs:${a.id}">${a.refs.length} 件素材 ${I('right',14)}</button>`:btn('copy:'+a.id,'复制引用 · '+a.id,'copy','ref',17)}
 </article>`
}
function render(){
 const term=query.value.trim().toLowerCase(),searching=term.length>0
 const explore=mode==='assets'&&!searching,onlyScenes=mode==='scenes'&&!searching
 $('#content').className='wrap'+(explore?'':' full')
 let list,heading,groups=[]
 if(explore){
  side()
  list=assets.filter(a=>(cat==='all'||cat===a.category)&&matchSource(a))
  heading=categories[cat]||'全部素材'
  if(cat!=='all')groups=[...new Set(list.map(a=>a.group))]
 }else{
  list=searching?[...assets,...scenes].filter(a=>[a.id,a.name,a.en,a.id==='shrine'?'枫影山门 青荫山门 春夏秋冬':'',a.group,a.license,categories[a.category],a.author].join(' ').toLowerCase().includes(term)):onlyScenes?sceneList.slice():[...assets,...scenes].filter(a=>liked.has(a.id))
  heading=searching?'搜索结果':onlyScenes?'全部场景':'已收藏'
 }
 if(!groups.includes(group))group=''
 if(group)list=list.filter(a=>a.group===group)
 if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'zh-Hans-CN'))
 if(sort==='new')list.reverse()
 $('.bar').innerHTML=`<h2>${heading}<b>${list.length}</b></h2>
 <div class="filters">${groups.length>1?['',...groups].map(g=>`<button data-cmd="filter:${g}" class="${g===group?'sel':''}" aria-pressed="${g===group}">${g||'全部'}</button>`).join(''):''}</div>
 <div class="tools"><label class="sort">${sortMap[sort]}${I('down',15)}<select aria-label="排序">${Object.entries(sortMap).map(([k,v])=>`<option value="${k}" ${sort===k?'selected':''}>${v}</option>`).join('')}</select></label>
 <div class="layout">${btn('grid','网格视图','grid',layout==='grid'?'sel':'')}${btn('list','列表视图','list',layout==='list'?'sel':'')}</div></div>`
 entries.className=(onlyScenes?'onlyScenes ':'')+layout
 const fav=mode==='saved'&&!searching
 entries.innerHTML=list.map(card).join('')||`<div class="empty">${I(fav?'heart':'search',32)}<h3>${fav?'还没有收藏':'没有匹配的素材或场景'}</h3>${fav?'点击卡片上的心形图标，收藏喜欢的素材和场景。':'换个关键词，或者查看全部素材。'}<br><button data-cmd="all">浏览全部素材</button></div>`
 if(!demo)captions()
}
function closeDialogs(){
 world.classList.remove('photo')
 document.body.append($('#toast'))
 const stop=cleanup;cleanup=null
 stop?.() // Capture the current scene and season before detaching its iframe.
 for(const d of [world,inspect])if(d.open){d.close();d.replaceChildren()}
 document.body.classList.remove('modal')
}
// about:blank / srcdoc can inherit a different base URL. Neither pushState
// nor a fragment navigation is safe there. Keep the dialog stack in memory.
let localNavigation=window.self!==window.top||!['https:','http:','file:'].includes(location.protocol)
const trail=[]
let current=location.hash||'#scenes'
function navigate(to,inside=false,live){
 if(!localNavigation&&current!==to){
  try{history.pushState({inside},'',to)}
  catch(e){
   if(e.name!=='SecurityError')throw e
   localNavigation=true
  }
 }
 if(localNavigation){
  if(inside)trail.push(current)
  else trail.length=0
 }
 route(to,live)
}
function open(to,live){navigate(to,true,live)}
function dismiss(){
 if(localNavigation){route(trail.pop()||lastRoute);return}
 if(history.state?.inside){
  closeDialogs()
  history.back()
 }else navigate(lastRoute)
}
function route(path,live){
 current=path||'#scenes'
 const [page,keyId]=current.slice(1).split('/')
 const summerLink=keyId==='shrine-green'
 const slug=summerLink?'shrine':keyId
 closeDialogs()
 if(page==='recorder'){
  if(!lastRoute){lastRoute='#scenes';header();render()}
  document.body.classList.add('modal')
  cleanup=recorderLibrary(inspect,{
   images,query:query.value,category:mode==='assets'&&cat!=='music'?cat:'all',
   initialId:keyId,recent:recentTake,remember:data=>{recentTake=data},
   enterScene({id,season,config,view}){
    if(!Object.hasOwn(sceneById,id))return
    open('#scene/'+id,{season,config,view})
   }
  })
  return
 }
 if((page==='asset'&&Object.hasOwn(byId,slug))||(['scene','refs'].includes(page)&&Object.hasOwn(sceneById,slug))){
  if(!lastRoute){
   mode=page==='asset'?'assets':'scenes'
   if(mode==='assets')cat=byId[slug].category
   lastRoute=mode==='assets'?'#assets/'+cat:'#scenes'
   header();render()
  }
  document.body.classList.add('modal')
  if(page==='asset')details(byId[slug])
  else if(page==='refs')related(sceneById[slug])
  else launch(sceneById[slug],summerLink,live)
  return
 }
 const next=Object.hasOwn(tabs,page)?page:'scenes'
 if(lastRoute!==current){
  if(mode!==next)source=''
  mode=next;cat=slug==='all'?'all':key(slug,'tree')
  group='';query.value=''
  if(source&&!assets.some(a=>a.category===cat&&matchSource(a))&&cat!=='all')source=''
  lastRoute=current
  window.scrollTo(0,0)
 }
 header();render()
}
function related(s){
 inspect.className='references'
 inspect.innerHTML=`<div class="line"><h2>${s.name} · 场景素材</h2>${btn('close','关闭','x')}</div>
 <div class="links">${s.refs.map(k=>`<a href="${assetUrl(k)}"><img src="${images[k]||images.placeholder}" alt=""><span>${byId[k].name}<small>${k}</small></span>${I('right',15)}</a>`).join('')}</div><a class="primary" href="${sceneUrl(s.id)}">进入场景 ${I('arrow',18)}</a>`
 inspect.showModal()
}
function launch(s,summerLink=false,live){
 // Comparison pages have their own fixed canvas. Use the registered 3D
 // player for takes so the live camera can move and keep its starting pose.
 const comparison=s.comparison&&!live
 world.innerHTML=`<div class="worldbar"><button data-cmd="close">${I('left',18)} 返回目录</button><b>${s.name}</b><button id="used">${I('all',17)} 场景素材</button></div><iframe title="${s.name}"></iframe>`
 if(comparison){
  const button=document.createElement('button')
  button.id='recordScene'
  button.title='打开可自由取景的场景录制器'
  button.innerHTML=I('camera',17)+' 录制'
  button.onclick=()=>open('#recorder/'+s.id)
  $('#used').before(button)
 }
 const frame=world.querySelector('iframe')
 const screen=loadingScreen(world,id=>images[id])
 frame.groveLoading=screen
 if(!demo)frame.groveViewed=id=>{
  if(frame.isConnected&&Object.hasOwn(sceneById,id))viewed(id)
 }
 screen.start(s)
 const player=scenePlayer(new Audio())
 frame.grovePlayer=player
 if(live){
  frame.groveStart={...live,muted:player.audio.muted}
  player.audio.muted=true
 }
 player.enter(s.id,s.silent)
 cleanup=()=>{
  const doc=frame.contentDocument
  const id=doc?.getElementById('mode')?.value||s.id
  const season=doc?.querySelector('#seasons :checked')?.value||(summerLink?'summer':'autumn')
  recentTake={kind:'scene',id,version:1,season,settings:{motion:'still'}}
  player.dispose()
 }
 if(comparison){
  if(demo)frame.srcdoc=comparisons[s.id]
  else frame.src='./scenes/'+s.id+'.html'
 }else if(demo)frame.srcdoc=demo.replace('<body>',`<body data-preset="${s.id}"${summerLink?' data-season="summer"':''}>`)
 else frame.src='./scene.html?preset='+encodeURIComponent(s.id)+(summerLink?'&season=summer':'')
 frame.onload=()=>{
  const doc=frame.contentDocument
  if(comparison&&doc?.getElementById('frame')){
   screen.finish()
   frame.contentWindow.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();dismiss()}
   })
   frame.focus()
   return
  }
  if(!doc?.getElementById('mode')){
   screen.fail(()=>route(current,live))
   return
  }
  frame.contentWindow.addEventListener('grove-ui',()=>world.classList.toggle('photo',doc.body.classList.contains('clean')))
  const update=()=>$('.worldbar b').textContent=sceneById[doc.getElementById('mode').value].name
  doc.getElementById('mode')?.addEventListener('change',update)
  frame.contentWindow.addEventListener('keydown',e=>{
   if(doc.body.classList.contains('live-take')||e.composedPath().some(el=>el.matches?.('dialog[open]')))return
   if(e.key==='Escape'&&!doc.body.matches('.walking:not(.giants),.following,.clean,.flying')&&doc.getElementById('weatherPanel')?.hidden&&doc.getElementById('finishLight')?.hidden&&doc.getElementById('tracks')?.hidden&&doc.getElementById('panel').hidden){e.preventDefault();dismiss()}
  },true)
  frame.focus()
 }
 $('#used').onclick=()=>open('#refs/'+(frame.contentDocument?.getElementById('mode')?.value||s.id))
 world.showModal()
}
function save(name,content,type){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}))
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function listen(a){
 inspect.className='album info'
 inspect.innerHTML=`<div class="line"><span class="crumb">音乐　/　${a.group}</span>${btn('close','关闭','x','close',22)}</div>
 <img alt="" src="${images[a.id]}">
 <div class="line name"><h2>${a.name}</h2>${heart(a.id)}</div>
 <div class="ids"><code>${a.id}</code>${btn('copy:'+a.id,'复制素材编号','copy','',15)}<span>Sound · ${a.seconds} 秒</span></div>
 <p>${a.description}</p><audio controls loop preload="metadata"></audio>
 <div class="usage">默认选曲　${a.scenes.map(id=>`<a href="${sceneUrl(id)}">${sceneById[id].name}${I('right',15)}</a>`).join('')}</div>
 <div class="actions"><a class="primary" download="${a.name}.mp3">${I('download',18)}下载 MP3</a></div>`
 const player=inspect.querySelector('audio')
 player.src=inspect.querySelector('[download]').href=songURL(a)
 player.volume=.45
 cleanup=()=>{player.pause();player.removeAttribute('src');player.load()}
 inspect.showModal()
}
function details(a){
 if(a.kind==='audio')return listen(a)
 const params={...a.defaults}
 const parents=scenes.filter(s=>s.refs.includes(a.id))
 inspect.className='details'
 inspect.innerHTML=`<div class="preview"><img src="${images[a.id]||images.placeholder}" alt="${a.name}">
  <div class="controls">${btn('turn','自动旋转','rotate','',22)}${btn('recenter','视角复位','reset')}<button id="capture" disabled>录制</button><span>拖动旋转 · 滚轮缩放</span></div>
  <div class="levels" role="group" aria-label="素材缩略预览">
   <button data-level="near" aria-pressed="true" title="近景 · 原素材">近景</button>
   <button data-level="middle" aria-pressed="false" title="中景缩略">中景</button>
   <button data-level="far" aria-pressed="false" title="远景缩略">远景</button>
  </div>
  <div class="loading">载入模型中…</div>
 </div>
 <div class="info">
 <div class="line"><span class="crumb">${categories[a.category]}　/　${a.group}</span>${btn('close','关闭','x','close',22)}</div>
 <div class="line name"><h2>${a.name}</h2>${heart(a.id)}</div>
 <div class="ids"><code>${a.id}</code>${btn('copy:'+a.id,'复制素材编号','copy','',15)}<span>${a.license||'程序化生成'}</span></div>
 <div class="line paramTitle"><h3>${a.license?'模型参数':'生成参数'}</h3><button id="restore">${I('reset',15)}恢复默认</button></div>
 <div id="params">${Object.entries(params).map(([key,value])=>{
  const [title,min,max,step,,choices]=fields[key]
  const label=a.kind==='grassland'&&key==='density'?'草叶密度':a.kind==='coast'&&key==='speed'?'浪速':title
  if(choices)return `<label class="row preset"><span>${label}</span><select data-key="${key}" aria-label="${label}">${choices.map(({name},i)=>`<option value="${i}" ${i===value?'selected':''}>${name}</option>`).join('')}</select></label>`
  if(key==='seed')return `<div class="row"><label for="seed">${label}</label><input type="number" min="1" max="999999" id="seed" data-key="seed" value="${value}"><button id="random">${I('dice',17)}换一组</button></div>`
  return `<label class="row"><span>${label}</span><input aria-label="${label}" type="range" min="${min}" max="${max}" step="${step}" data-key="${key}" value="${value}"><output></output></label>`
 }).join('')}</div>
 ${a.license?`<p class="credit">营地手绘风格 · 原模型来自 ${a.author} 的 <a href="https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0" target="_blank" rel="noopener">KayKit</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0 1.0</a></p>`:''}
 ${parents.length?`<div class="usage">引用场景　${parents.map(s=>`<a href="${sceneUrl(s.id)}">${s.name} ${I('right',13)}</a>`).join('')}</div>`:''}
 <div class="actions"><button id="config" class="primary">${I('copy',16)}复制参数引用</button><button id="download" title="下载 JSON 配方">${I('download',17)}下载配方</button></div></div>`
 const box=$('.preview'),hint=$('.loading')
 const bank=a.kind==='cloudBank'
 if(bank){
  box.classList.add('cloud-sky')
  box.querySelector('.controls').insertAdjacentHTML('beforeend','<button id="cycle" aria-pressed="false" title="预览整片云的生成与消散">自动聚散</button>')
  box.insertAdjacentHTML('beforeend','<output class="cycle-note" hidden></output>')
 }
 const cycle=box.querySelector('#cycle'),note=box.querySelector('.cycle-note')
 canvas.style.opacity=0
 box.querySelector('img').after(canvas)
 let solar,level='near'
 function showPoster(){
  const poster=box.querySelector('img')
  poster.src=images[level+'/'+a.id]||images[a.id]||images.placeholder
  poster.hidden=false
 }
 inspect.showModal()
 let recording,stage,disposed=false,frame,timer,start,spin=false,generation=0,ready=false
 const trail=a.kind==='trail'?trailControls(box,canvas,()=>stage,schedule,{
  params,notify,update(){clearTimeout(timer);display()}
 }):null
 function display(){
  for(const el of inspect.querySelectorAll('[data-key]')){
   const key=el.dataset.key,v=params[key]
   el.value=v
   if(key==='seed'||el.tagName==='SELECT')continue
   if(key==='opticalDepth'){
    el.disabled=params.cloudShade===0
    el.parentElement.title=el.disabled?'纯色时不计算阴影，提高阴影浓度后可调节厚度':''
   }
   const [,lo,hi,,unit]=fields[key]
   el.style.setProperty('--value',(v-lo)*100/(hi-lo)+'%')
   const percent=['wind','density','cloudCover','cloudShade'].includes(key)
   const output=percent?Math.round(v*100)+'%':v+(unit||'')
   el.nextElementSibling.textContent=key==='cloudShade'&&!v?'纯色 0%':output
  }
 }
 function read(){
  const normalized=recipe(a.id,params).params
  return {id:a.id,version:a.version,params:normalized,...(trail?{paths:trail.paths??stage?.examplePaths}:{})}
 }
 const resize=()=>{
  if(recording)return
  const d=Math.min(1.7,devicePixelRatio)
  stage.resize(Math.round(box.clientWidth*d),Math.round(box.clientHeight*d))
 }
 function schedule(){
  if(!disposed&&ready&&!frame&&!recording)frame=requestAnimationFrame(draw)
 }
 function draw(t){
  frame=0
  if(disposed)return
  const event=stage.draw(start?Math.min(.12,(t-start)/1000):0)
  if(note){
   note.hidden=!event
   if(event){
    const state=!params.wind?'风停':!params.cloudCover||!event.coverage?'晴空':event.coverage===1?'成云':event.age<event.duration*.5?'凝聚中':'消散中'
    const text=state+' · '+Math.round(params.cloudCover*event.coverage*100)+'%'
    if(note.textContent!==text)note.textContent=text
   }
  }
  solar?.sync(stage.yaw)
  start=t
  let animated=bank?params.wind>0&&params.cloudCover>0:
   'wind' in params?params.wind>0:a.kind==='coast'?params.speed>0:a.kind==='water'||level==='near'&&['wolf','fire'].includes(a.kind)
  if(a.kind==='terrain')animated=params.wind>0&&params.shortGrass>0
  if(trail) animated=params.wind>0&&!trail.drawing&&trail.paths?.length!==0&&(params.leftGrass||params.rightGrass)
  if(spin||animated)schedule()
 }
 async function refresh(first=false){
  if(!stage||disposed)return
  $('#capture').disabled=true
  const current=++generation
  try{
   await stage.show(a.id,params,ready&&!first,level,trail?.paths)
   if(disposed||current!==generation)return
   trail?.ready(level==='near')
   if(a.kind==='coast')stage.setTide(params)
   if(bank)for(const k of ['opticalDepth','cloudCover','cloudShade'])stage.setCloud(k,params[k])
   if('wind' in params)stage.setWind(params.wind)
   if('lightPower' in params)stage.power(params.lightPower)
   ready=true;$('#capture').disabled=false
   canvas.style.opacity=1;box.querySelector('img').hidden=true;hint.hidden=true
   schedule()
  }catch(e){if(current===generation)fallback(e)}
 }
 const observer=new ResizeObserver(()=>{if(stage){resize();schedule()}})
 let retried=false
 function fallback(error){
  if(disposed)return
  console.warn('预览载入失败',error)
  ready=false;$('#capture').disabled=true
  cancelAnimationFrame(frame);frame=0
  hint.hidden=false
  hint.textContent='暂时无法载入三维预览。'
  const retry=document.createElement('button')
  retry.type='button'
  retry.textContent=retried?'刷新页面':'重试'
  retry.onclick=()=>{
   if(retried){location.reload();return}
   retried=true
   hint.textContent='正在重新载入…'
   if(stage)refresh(true)
   else startPreview()
  }
  hint.append(retry)
  canvas.style.opacity=0;showPoster()
 }
 async function startPreview(){
  try{
   const {stage:make,sunHandle}=await import('../stage.js')
   if(disposed)return
   stage=previewStage??=make(canvas)
   solar=sunHandle(box,schedule,true)
   stage.spin(spin);resize();observer.observe(box);refresh(true)
  }catch(error){fallback(error)}
 }
 startPreview()
 const unbind=bindRecorder($('#capture'),()=>{
  if(!ready||recording||disposed)return
  cancelAnimationFrame(frame);frame=0
  recording=true
  return {
   title:a.name,asset:read(),adapter:stage.capture(),settings:{motion:'still'},
   onClose(){recording=false;start=0;if(!disposed){resize();schedule()}}
  }
 })
 cleanup=()=>{
  recentTake=read()
  unbind()
  disposed=true;generation++
  clearTimeout(timer);cancelAnimationFrame(frame);observer.disconnect()
  canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=canvas.onwheel=null
  canvas.onpointerup=canvas.onpointercancel=null
  trail?.dispose()
  points.clear()
  stage?.release()
 }
 display()
 $('.levels').onclick=e=>{
  const value=e.target.dataset.level
  if(!value||value===level)return
  level=value
  trail?.ready(false)
  clearTimeout(timer)
  if(!ready)showPoster()
  for(const b of box.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',String(b.dataset.level===value))
  hint.textContent='载入中…'
  hint.hidden=false
  refresh()
 }
 function change(){
  $('#capture').disabled=true;display();clearTimeout(timer)
  timer=setTimeout(()=>{
   if(trail&&ready&&level==='near'){stage.tuneTrail(params);$('#capture').disabled=false;schedule()}
   else refresh()
  },95)
 }
 $('#restore').onclick=()=>{
  Object.assign(params,a.defaults)
  solar?.reset();stage?.reset();trail?.reset()
  if(trail&&ready&&level==='near'){
   clearTimeout(timer);stage.paintTrail(null,false,params);display();schedule()
  }else if(bank){cycle.setAttribute('aria-pressed','false');clearTimeout(timer);display();refresh(true)}
  else change()
 }
 if(cycle)cycle.onclick=()=>{
  if(!ready)return
  const active=cycle.getAttribute('aria-pressed')!=='true'
  cycle.setAttribute('aria-pressed',active)
  stage.setCloud('cycle',active)
  schedule()
 }
 if($('#random'))$('#random').onclick=()=>{params.seed=(params.seed+Math.floor(Math.random()*999998))%999999+1;change()}
 $('#params').oninput=e=>{
  const input=e.target,k=input.dataset.key
  if(!k||input.value==='')return
  params[k]=recipe(a.id,{[k]:+input.value}).params[k]
  if(a.kind==='coast'&&ready&&(k==='swell'||k==='speed')){
   stage.setTide(params);display();schedule();return
  }
  if(bank&&['opticalDepth','cloudCover','cloudShade'].includes(k)&&ready){stage.setCloud(k,params[k]);display();schedule();return}
  if(k==='wind'&&ready){stage.setWind(params[k]);display();schedule();return}
  if(k==='lightPower'&&ready){stage.power(params[k]);display();schedule();return}
  if(k==='seed'&&!trail){$('#capture').disabled=true;clearTimeout(timer);timer=setTimeout(()=>refresh(),300)}else change()
 }
 $('#params').onchange=()=>display()
 $('#config').onclick=()=>copy(JSON.stringify(read()))
 $('#download').onclick=()=>save(a.id+'.json',JSON.stringify(read(),null,2),'application/json')
 $('[data-cmd=turn]').onclick=e=>{spin=!spin;stage?.spin(spin);schedule();e.currentTarget.classList.toggle('on',spin)}
 $('[data-cmd=recenter]').onclick=()=>{stage?.reset();schedule();spin=false;stage?.spin(false);$('[data-cmd=turn]').classList.remove('on')}
 const points=new Map()
 canvas.onpointerdown=e=>{
  if(ready&&trail?.down(e))return
  canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e)
 }
 const distance=()=>{const [u,v]=points.values();return Math.hypot(u.clientX-v.clientX,u.clientY-v.clientY)||1}
 canvas.onpointermove=e=>{
  if(trail?.move(e))return
  const old=points.get(e.pointerId)
  if(!old)return
  schedule()
  const d=points.size>1?distance():0
  points.set(e.pointerId,e)
  if(d)stage?.zoom(distance()/d)
  else stage?.rotate((old.clientX-e.clientX)*.012,(e.clientY-old.clientY)*.007)
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{trail?.end(e);points.delete(e.pointerId)}
 canvas.onwheel=e=>{e.preventDefault();stage?.zoom(Math.exp(-e.deltaY*.0016));schedule()}
}
$('#find').innerHTML=I('search',18)
document.addEventListener('click',e=>{
 const a=e.target.closest('a'),button=e.target.closest('button')
 const href=a?.getAttribute('href')
 if(href?.startsWith('#')&&(localNavigation||(!e.ctrlKey&&!e.metaKey&&!e.shiftKey))){
  e.preventDefault()
  if(href==='#recorder'||/^#(asset|scene|refs)\//.test(href)){open(href);return}
  if(a.closest('nav,.brand'))source=''
  group='';query.value=''
  navigate(href)
  return
 }
 if(!button?.dataset.cmd)return
 const [cmd,id]=button.dataset.cmd.split(':')
 if(cmd==='copy'){copy(id);return}
 if(cmd==='grid'||cmd==='list'){layout=cmd;storage.set('view',cmd);render()}
 if(cmd==='filter'){group=id;render()}
 if(cmd==='all'){source=group=query.value='';navigate('#assets/all')}
 if(cmd==='refs')open('#refs/'+id)
 if(cmd==='close')dismiss()
 if(cmd==='like'){
  if(liked.has(id))liked.delete(id);else liked.add(id)
  if(!storage.set('hearts',[...liked]))notify('当前浏览器仅支持本次收藏')
  if(inspect.open)button.outerHTML=heart(id)
  header();render()
 }
})
for(const d of [inspect,world]){
 d.oncancel=e=>{e.preventDefault();dismiss()}
 d.onclick=e=>{if(e.target===d&&d===inspect)dismiss()}
}
document.addEventListener('change',e=>{
 const v=e.target.value
 if(e.target.matches('.sort select')){sort=v;render()}
 if(e.target.matches('.sources input')){
  source=e.target.checked?v:''
  group=''
  if(source&&cat!=='all'&&!assets.some(a=>a.category===cat&&matchSource(a))){navigate('#assets/all');return}
  render()
 }
})
document.addEventListener('keydown',e=>{
 if(inspect.open||world.open)return
 if(e.key==='/'&&document.activeElement!==query){e.preventDefault();query.focus()}
 if(e.key==='Escape'){query.value='';query.blur();render()}
})
query.oninput=()=>{group='';render()}
window.addEventListener('hashchange',()=>{if(!localNavigation)route(location.hash)})
route(current)
if(!demo)visit()
