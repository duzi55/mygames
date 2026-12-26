import {songs,songURL} from '../../library/music.js'
import {recordScene} from '../core/record.js'
import {liveMusic} from '../core/live-music.js'

// The toolbar sits outside the artwork canvas. The native camera, season,
// light, follow and path controls stay available throughout the take.
export function liveToolbar({live,config,title,view,season}){
 const node=document.createElement('div')
 node.id='liveTake'
 const root=node.attachShadow({mode:'open'})
 root.innerHTML=`<style>
 :host{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:100;max-width:95vw;pointer-events:auto}
 *{box-sizing:border-box}
 section{width:max-content;max-width:min(90vw,620px);background:#18392ff5;border:1px solid #fff4;color:#fffdf3;border-radius:18px;padding:9px 14px;box-shadow:0 4px 18px #0002;font:13px/1.4 system-ui,"Microsoft YaHei",sans-serif}
 div,label{display:flex;align-items:center;justify-content:center;gap:8px}
 div{flex-wrap:wrap}
 button,a,select{font:inherit;cursor:pointer;color:inherit;white-space:nowrap;padding:7px 12px;border:0;border-radius:10px;background:#ffffff20;text-decoration:none}
 button:hover,a:hover{filter:brightness(.9)}
 #start,a{background:#d4e8a5;color:#17372a;font-weight:600}#stop{background:#a54b38}
 small{text-align:center;display:block;font-size:12px;color:#d8e5d2}
 label{white-space:nowrap;cursor:pointer;gap:5px}input{vertical-align:middle;margin:0;accent-color:#d4e8a5}span{text-align:center}
 .sound{margin-top:8px;border-top:1px solid #fff2;padding-top:8px}
 .sound button,.sound select{padding:5px 9px;font-size:12px}
 .sound select{max-width:min(135px,100%);text-overflow:ellipsis}
 .sound option{background:#fff;color:#18392f}
 #listen{min-width:64px}#listen[aria-pressed=true]{color:#e8ffb7}
 input[type=range]{width:88px;cursor:pointer}output{font-variant-numeric:tabular-nums;width:34px;text-align:right}
 button:disabled,input:disabled{opacity:.55;cursor:default}
 [hidden]{display:none!important}
 @media(max-width:1150px){
  :host{left:10px;transform:none;top:12px}
  section{max-width:min(90vw,520px)}
 }
 @media(max-width:850px){
  section{width:clamp(146px,calc(100vw - 202px),340px);padding:9px;font-size:12px}
  div{gap:5px}small{font-size:11px}
  .sound{padding-top:6px;margin-top:6px}
  button,a{padding:5px 8px}
  input[type=range]{width:62px}output{width:31px}
 }
 @media(max-width:410px){.sound select{max-width:100%}.sound label{gap:3px}}
 </style><section>
 <div><span><span role="status" id="info">场景实录</span><small id="summary"></small></span>
 <label><input id="manual" type="checkbox">录到停止</label>
 <button id="start">开始实录</button><button id="stop" hidden>停止</button>
 <a id="download" download hidden>下载</a><button id="cancel">取消</button></div>
 <div class="sound"><select id="liveSong" aria-label="实录配乐"><option value="">无配乐</option></select>
 <input id="localMusic" type="file" accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac" hidden>
 <button id="listen" title="试听配乐，开始录制时从头播放">▶ 试听</button>
 <label>音量<input id="liveVolume" aria-label="实录音量" type="range" min="0" max="100"><output id="level"></output></label></div></section>`
 const get=id=>root.getElementById(id),info=get('info'),manual=get('manual')
 const start=get('start'),cancel=get('cancel'),stop=get('stop'),download=get('download')
 const summary=get('summary'),choice=get('liveSong'),volume=get('liveVolume'),listen=get('listen')
 const localFile=get('localMusic'),localItem=new Option('本机音乐','local')
 const score=liveMusic(config.volume)
 for(const song of songs)choice.add(new Option(song.name,song.id))
 choice.add(new Option('选本机音乐…','choose'))
 if(songs.some(song=>song.id===config.song))choice.value=config.song
 let current=choice.value,localURL
 volume.value=config.volume
 const lifetime=new AbortController()
 let controller,loading,recording=false,href,closed=false
 document.body.append(node)
 live.setActive(true,view,season)
 function selection(){
  if(choice.value==='local')return localURL
  const song=songs.find(s=>s.id===choice.value)
  return song&&songURL(song)
 }
 function sync(){
  const selected=!!choice.value
  summary.textContent='跟随场景画幅 · '+(manual.checked?'手动停止':config.duration+' 秒')
  choice.disabled=!!controller
  listen.disabled=!selected||!!loading||!!controller&&!recording
  listen.textContent=loading?'载入中…':score.playing?'Ⅱ 暂停':recording?'▶ 继续':'▶ 试听'
  listen.title=recording?'播放和暂停会同步录进视频':'试听配乐，开始录制时从头播放'
  listen.setAttribute('aria-pressed',String(score.playing))
  volume.disabled=!selected
  get('level').textContent=volume.value+'%'
 }
 function stopPreview(){
  loading?.abort()
  loading=null
  score.stop()
 }
 async function preview(){
  if(closed||controller)return
  const url=selection()
  if(!url)return
  const pending=loading=new AbortController()
  sync()
  try{
   await score.prepare(url,pending.signal)
   if(!pending.signal.aborted)score.play()
  }catch(e){
   if(!pending.signal.aborted)info.textContent='无法读取配乐，请换一首'
  }finally{
   if(loading===pending){loading=null;sync()}
  }
 }
 choice.onchange=()=>{
  if(choice.value==='choose'){
   choice.value=current
   localFile.click()
   return
  }
  stopPreview()
  current=choice.value
  choice.title=current==='local'?localItem.text+' · 仅本次实录使用，不上传':'配乐'
  if(!href)info.textContent='场景实录'
  sync()
  if(choice.value)preview()
 }
 // Keep a selected file local to this session. Never put its name, bytes or
 // object URL in an exported scene, stored recipe, or remote request.
 localFile.onchange=()=>{
  const file=localFile.files[0]
  localFile.value=''
  if(!file||closed||controller)return
  stopPreview()
  if(localURL)URL.revokeObjectURL(localURL)
  localURL=URL.createObjectURL(file)
  localItem.text=file.name
  if(!localItem.parentNode)choice.add(localItem,choice.length-1)
  choice.value='local'
  choice.onchange()
 }
 volume.oninput=()=>{score.setVolume(+volume.value);sync()}
 listen.onclick=()=>{
  if(score.playing)score.pause()
  else if(recording)score.play()
  else return preview()
  sync()
 }
 manual.onchange=sync
 sync()
 function close(){
  if(closed)return
  closed=true;controller?.abort('cancel');lifetime.abort()
  stopPreview();score.dispose()
  if(localURL)URL.revokeObjectURL(localURL)
  if(href)URL.revokeObjectURL(href)
  live.setActive(false);node.remove()
 }
 cancel.onclick=close
 stop.onclick=()=>{
  controller?.abort('stop');stop.disabled=true;info.textContent='正在保存…'
  recording=false;sync()
 }
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return
  if(controller)stop.click()
  else{stopPreview();sync()}
 },{signal:lifetime.signal})
 window.addEventListener('pagehide',close,{signal:lifetime.signal})
 start.onclick=async()=>{
  if(controller)return
  stopPreview()
  start.hidden=manual.parentElement.hidden=summary.hidden=download.hidden=true
  cancel.textContent='取消'
  stop.hidden=stop.disabled=false
  controller=new AbortController()
  const url=selection(),{signal}=controller
  info.textContent='正在准备…'
  sync()
  live.source.focus({preventScroll:true})
  try{
   if(url)await score.prepare(url,signal)
   signal.throwIfAborted()
   const result=await recordScene({...live,config:{...config,duration:manual.checked?0:config.duration},
    score:url?score:null,signal,progress({elapsed,rate,count}){
     if(!recording&&!signal.aborted){recording=true;sync()}
     info.textContent='● 实录 '+elapsed.toFixed(1)+' 秒 · '+count+' 帧 · '+rate.toFixed(1)+' fps'
    }})
   if(!result||closed)return
   const {blob,ext,count,rate,slow}=result
   if(href)URL.revokeObjectURL(href)
   download.href=href=URL.createObjectURL(blob)
   download.download=title+' · 场景实录.'+ext;download.hidden=false
   download.textContent='下载 '+ext.toUpperCase()
   info.textContent='成片 · '+count+' 帧 · '+rate.toFixed(1)+' fps'+(slow||rate<config.fps*.85?' · 有掉帧':'')
  }catch(e){
   if(!closed){
    info.textContent=signal.aborted?'有效画面不足，请重试':e.message
    download.hidden=!href
   }
  }finally{
   controller=null;recording=false;stop.hidden=true;cancel.textContent='完成'
   start.textContent=href?'再录一段':'重试'
   start.hidden=manual.parentElement.hidden=false
   summary.hidden=!!href
   sync()
  }
 }
 return close
}
