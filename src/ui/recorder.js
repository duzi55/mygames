import {bindTakeView} from './record-view.js'
import {liveToolbar} from './scene-live.js'
import {songs,songURL} from '../../library/music.js'
import {sampleTake} from '../camera/take.js'
import {runTake} from '../core/record.js'
import {readTakeFile,exportTake,previewTake} from './record-file.js'
import {style} from './recorder-style.js'

const number=(name,label,value,min,max)=>`<label>${label}<input type="number" name="${name}" min="${min}" max="${max}" step="any" value="${value}" required></label>`
const select=(name,label,items)=>`<label>${label}<select name="${name}">${items.map(([id,text])=>`<option value="${id}">${text}</option>`).join('')}</select></label>`
const seasons=[['spring','春'],['summer','夏'],['autumn','秋'],['winter','冬']]
const seasonName=Object.fromEntries(seasons)
const markup=`<style>${style}</style><dialog><main>
<section>
<header><strong id="title"></strong><small id="size"></small></header>
<div id="viewTools" hidden>
<button id="rigToggle" title="切换取景方式">环绕视角</button>
<button id="markIn">设为起点</button><button id="markOut">设为终点</button>
<button id="resetView">复位</button>
</div>
<figure><canvas></canvas></figure>
<small id="viewTip" hidden></small>
<div id="status" role="status">本机录制 · 仅保存画面与所选配乐</div>
<div class="row"><input type="range" aria-label="时间轴" min="0" max="1" step=".001" value="0" id="seek"><small id="time"></small></div>
<footer><button id="trace" title="在预览里操作镜头，先记下动作再录制">记下运镜</button><button id="preview">▷ 预览</button><button id="record">● 开始录制</button><button id="stop" hidden>停止</button><a hidden id="takeDownload" download>下载</a><label id="repeatLabel"><input id="repeat" type="checkbox">循环预览</label></footer>
</section>
<aside>
<header><strong>林间集 · 录制</strong><button id="close" aria-label="关闭录制">×</button></header>
<button id="live" title="回到场景，录下实际移动、换季和光照操作">回到场景实录</button>
<form><fieldset>
<div class="row">${select('motion','镜头',[['back','往返'],['one','单向'],['loop','持续旋转'],['still','固定机位']])}${number('duration','时长 / 秒',14,1,180)}</div>
<div class="row" id="angles">${number('start','起始角度 °',30,-360000,360000)}${number('end','终点角度 °',60,-360000,360000)}${number('turns','圈数（负数反转）',1,-50,50)}</div>
<div class="row" id="rates">${number('speed','平均速度 °/秒',1,0,36000)}${number('period','每圈 / 秒',14,.01,36000)}</div>
<div id="seasonTools">
${select('seasonMode','季节',[['keep','跟随当前季节'],['fixed','固定季节'],['range','两季渐变'],['year','四季流转'],['cycle','四季循环']])}
<div class="row" id="seasonEnds">${select('seasonFrom','开始季节',seasons)}${select('seasonTo','结束季节',[...seasons].reverse())}</div>
</div>
${select('sun','光照',[['keep','保持当前光照'],['day','完整昼夜'],['range','起止时间'],['fixed','固定时间']])}
<div class="row" id="hours">${number('hour','起始时刻 / 时',9,0,23.99)}${number('until','结束时刻 / 时',19,0,23.99)}</div>
<div class="row">${select('ratio','画幅',[['3:4','3:4'],['9:16','9:16'],['16:9','16:9']])}${select('size','短边',[720,540,1080].map(n=>[n,n+' px']))}${select('fps','帧率',[[30,30],[24,24]])}</div>
<div class="row">${select('song','配乐',[['','无音乐'],...songs.map(a=>[a.id,a.name])])}${number('volume','音量 %',60,0,100)}</div>
<button type="button" id="save">导出预览 HTML</button>
<button type="button" id="load">导入或拖入预览 HTML</button><input type="file" accept=".html,.htm" hidden id="file">
</fieldset></form>
</aside></main></dialog>`

export function openRecorder(adapter,{title,asset,settings={},onClose,replace,choices,standalone=false,live,enterScene}){
 const host=document.createElement('div')
 document.body.append(host)
 const root=host.attachShadow({mode:'open'})
 root.innerHTML=markup
 const get=id=>root.getElementById(id),dialog=root.querySelector('dialog'),canvas=root.querySelector('canvas')
 const form=root.querySelector('form'),fields=form.elements,ctx=canvas.getContext('2d',{alpha:false})
 const seek=get('seek'),download=get('takeDownload'),status=get('status')
 const lifetime=new AbortController()
 let editor,shown,rehearsing=false
 get('title').textContent=title
 get('seasonTools').hidden=!adapter.season
 get('trace').hidden=!adapter.rig
 get('live').hidden=!live&&!enterScene
 if(enterScene)get('live').textContent='进入场景实录'
 if(!adapter.season)settings={...settings,seasonMode:'keep'}
 const picker=document.createElement('select')
 if(choices){
  picker.setAttribute('aria-label','切换场景或素材')
  for(const item of choices)picker.add(new Option(item.name,item.id))
  picker.value=asset.id
  picker.onchange=()=>{
   const next=choices.find(a=>a.id===picker.value)
   if(!next||busy)return
   const settings=config()
   delete settings.shot;delete settings.track
   if(next.kind==='scene'||settings.motion==='path')settings.motion='still'
   if(next.kind==='scene'){delete settings.start;delete settings.end}
   dispose(true)
   replace({...next,settings})
  }
  get('title').replaceChildren(picker)
 }
 get('close').hidden=standalone
 dialog.setAttribute('aria-label','本机录制')
 get('save').hidden=!asset
 get('load').hidden=!asset
 if(adapter.lightEnabled===false){
  fields.sun.parentNode.hidden=true
  settings={...settings,sun:'keep'}
 }
 dialog.showModal()
 form.onsubmit=e=>e.preventDefault()
 for(const el of form.querySelectorAll('[name]')){
  const v=settings?.[el.name]
  if(v!==undefined){
   const old=el.value
   el.value=v
   if(!el.validity.valid||el.selectedIndex===-1)el.value=old
  }
 }
 function config(){
  const c=Object.fromEntries(Array.from(form.querySelectorAll('[name]'),el=>[el.name,el.type==='number'||['size','fps'].includes(el.name)?+el.value:el.value]))
  if(!adapter.season)c.seasonMode='keep'
  editor?.configure(c)
  return c
 }
 let busy=false,controller,frame,url,closed=false,closing=false
 function draw(c,p){
  const pose=sampleTake(c,p)
  const [a,b]=c.ratio.split(':').map(Number),unit=c.size/Math.min(a,b)
  const w=Math.round(a*unit/2)*2,h=Math.round(b*unit/2)*2
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  adapter.render(pose,w,h)
  shown=pose
  // CSS backgrounds of transparent asset previews are outside the WebGL canvas.
  if(adapter.background){
   const fill=ctx.createLinearGradient(0,0,0,h)
   for(const [at,color] of adapter.background)fill.addColorStop(at,color)
   ctx.fillStyle=fill
  }else ctx.fillStyle='#f7f7ef'
  ctx.fillRect(0,0,w,h)
  ctx.drawImage(adapter.canvas,0,0,w,h)
  const time=pose.hour===null?'':' · '+[Math.floor(pose.hour),Math.floor(pose.hour*60)%60].map(n=>String(n).padStart(2,'0')).join(':')
  const weather=pose.season
  const selected=weather?weather.mix===0?weather.from:weather.mix===1?weather.to:null:adapter.season
  const season=selected?' · '+seasonName[selected]:weather?' · '+seasonName[weather.from]+'→'+seasonName[weather.to]:''
  get('size').textContent=w+' × '+h+' · '+(pose.angle??adapter.angle).toFixed(1)+'°'+time+season
  get('time').textContent=pose.seconds.toFixed(1)+' / '+c.duration+' s'
  seek.value=p
 }
 function update(event){
  const changed=event?.target.name
  if(changed==='motion'&&shown?.shot)editor?.adopt(shown.shot)
  const c=config(),loop=c.motion==='loop',still=c.motion==='still'
  get('angles').hidden=get('rates').hidden=still||c.motion==='path'
  get('seasonEnds').hidden=c.seasonMode==='keep'
  fields.seasonTo.parentNode.hidden=c.seasonMode!=='range'
  editor?.sync()
  fields.end.parentNode.hidden=loop
  fields.turns.parentNode.hidden=fields.period.parentNode.hidden=!loop
  get('hours').hidden=c.sun==='keep'
  fields.until.parentNode.hidden=c.sun!=='range'
  const distance=loop?360*Math.abs(c.turns):Math.abs(c.end-c.start)*(c.motion==='back'?2:1)
  const set=(name,v)=>{if(Number.isFinite(v))fields[name].value=+v.toFixed(4)}
  if(changed==='speed'&&c.speed>0&&(distance>0||loop)){
   if(loop)set('turns',Math.sign(c.turns||1)*c.speed*c.duration/360)
   else set('duration',distance/c.speed)
  }else if(changed==='period'&&loop)set('duration',Math.abs(c.turns)*c.period)
  else set('speed',distance/c.duration)
  const next=config()
  if(changed==='period')set('speed',360/c.period)
  if(changed!=='period'&&loop)set('period',next.duration/Math.abs(next.turns))
  fields.turns.setCustomValidity(next.turns===0?'请填写非零圈数':'')
  for(const el of form.querySelectorAll('[name]'))el.disabled=!!el.closest('[hidden]')
  if(changed){
   download.hidden=true
   status.textContent='本机录制 · 仅保存画面与所选配乐'
   if(changed==='motion')seek.value=0
  }
  if(!busy&&form.checkValidity()){
   cancelAnimationFrame(frame)
   frame=requestAnimationFrame(()=>{
    try{draw(next,+seek.value)}catch(e){error(e)}
   })
  }
 }
 if(adapter.rig)editor=bindTakeView({
  canvas,dialog,get,fields,rig:adapter.rig,settings,config,signal:lifetime.signal,
  refresh:()=>update({target:{name:'camera'}}),editable:()=>!busy||rehearsing
 })
 form.onchange=update
 seek.oninput=update
 function lock(active){
  picker.disabled=active
  editor?.stop()
  for(const btn of get('viewTools').querySelectorAll('button'))btn.disabled=active
  get('viewTools').hidden=active||!editor
  get('trace').hidden=active||!editor
  get('live').disabled=active
  get('repeatLabel').hidden=active
  canvas.classList.toggle('locked',active&&!rehearsing)
  if(!active)editor?.sync()
  else if(!rehearsing)get('viewTip').textContent='按时间轴播放 · 停止后可调整镜头'
  busy=active;root.querySelector('fieldset').disabled=seek.disabled=active
  get('record').hidden=get('preview').hidden=active
  get('stop').hidden=!active
 }
 function dispose(replacing=false){
  if(closed)return
  closed=true;lifetime.abort();cancelAnimationFrame(frame)
  if(url)URL.revokeObjectURL(url)
  dialog.close();host.remove();adapter.restore();onClose?.(replacing)
  document.removeEventListener('visibilitychange',visibility)
 }
 function close(){
  if(busy){closing=true;controller.abort('cancel')}
  else dispose()
 }
 function stop(){controller?.abort('stop')}
 function visibility(){if(document.hidden&&busy)stop()}
 document.addEventListener('visibilitychange',visibility)
 dialog.oncancel=e=>{e.preventDefault();if(!standalone)close();else stop()}
 dialog.onkeydown=e=>e.stopPropagation()
 get('close').onclick=close
 get('stop').onclick=stop
 function error(e){status.textContent=e.message||String(e)}
 async function loadData(data){
  if(!data||closed||busy)return
  try{
   if(replace){dispose(true);await replace(data)}
   else await previewTake(data)
  }catch(e){error(e)}
 }
 async function importFile(file){
  if(!file||busy||!asset)return
  try{await loadData(await readTakeFile(file,status,loadData))}catch(e){error(e)}
 }
 get('file').onchange=e=>{importFile(e.target.files[0]);e.target.value=''}
 dialog.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect=busy?'none':'copy'}
 dialog.ondrop=e=>{e.preventDefault();importFile(e.dataTransfer.files[0])}
 get('load').onclick=()=>get('file').click()
 get('save').onclick=async()=>{
  if(!form.reportValidity())return
  try{await exportTake({...asset,view:adapter.view,settings:config()})}catch(e){error(e)}
 }
 get('live').onclick=()=>{
  if(!(live||enterScene)||busy||!form.reportValidity())return
  const c=config()
  cancelAnimationFrame(frame)
  try{draw(c,+seek.value)}catch(e){error(e);return}
  const view=adapter.freeView?.()
  const season=shown.season&&(shown.season.mix<.5?shown.season.from:shown.season.to)
  dispose()
  if(enterScene)enterScene({id:asset.id,season:season||asset.season,config:c,view})
  else liveToolbar({live,config:c,title,view,season})
 }
 async function play(record,trace=false){
  if(busy||!form.reportValidity())return
  const c=config(),song=songs.find(a=>a.id===c.song)
  cancelAnimationFrame(frame)
  controller=new AbortController()
  rehearsing=trace
  lock(true)
  if(trace)editor.begin()
  status.textContent='正在准备…'
  if(record||trace)download.hidden=true
  let tracked=false
  try{
   let result
   do{
    result=await runTake({
    canvas,config:c,url:song&&songURL(song),record,signal:controller.signal,
    draw:p=>draw(trace?{...c,motion:'still',shot:editor.sample(p)}:c,p),
    progress({count,rate,total,exact}){
     const task=trace?'正在记下运镜 · 拖动或移动镜头':exact?'逐帧录制':record?'实时录制':'预览'
     status.textContent=task+' · '+count+(exact?' / '+total:'')+' 帧 · 渲染 '+rate.toFixed(1)+' fps'+(count>8&&rate<c.fps*.8?' · 可降低分辨率':'')
    }
    })
   }while(!record&&!trace&&!controller.signal.aborted&&get('repeat').checked)
   if(closing||!result)return
   if(trace){
    tracked=editor.finish(c.duration,true)
    status.textContent=tracked?'运镜已记下 · 点预览回放，或开始录制':'运镜过短，请重试'
    return
   }
   const {blob,ext,count,rate,slow}=result
   if(blob){
    if(url)URL.revokeObjectURL(url)
    download.href=url=URL.createObjectURL(blob)
    download.download=title+'.'+ext
    download.textContent='下载 '+ext.toUpperCase()
    download.hidden=false
   }
   const warning=slow||rate<c.fps*.85?' · 有掉帧，建议降低分辨率':''
   status.textContent=(record?'成片':'预览')+' · '+count+' 帧 · '+rate.toFixed(1)+' fps'+warning
  }catch(e){
   if(controller.signal.aborted)status.textContent='已停止'
   else error(e)
  }finally{
   if(trace&&!tracked)editor.finish(c.duration,false)
   rehearsing=false
   lock(false);controller=null
   if(closing)dispose()
   else if(trace)update()
  }
 }
 get('trace').onclick=()=>play(false,true)
 get('preview').onclick=()=>play(false)
 get('record').onclick=()=>play(true)
 update()
 return close
}
