import {changeRig,clamp,moveShot,validShot,validTrack} from '../camera/record-rig.js'
import {sampleTake} from '../camera/take.js'
import {viewCursor} from './view-cursor.js'

// Own only numeric camera data. Originals, the scene's input handlers and
// its animation loop are never used for an edit in the recorder.
export function bindTakeView({canvas,dialog,get,fields,rig,settings,config,refresh,editable,signal}){
 const seek=get('seek'),mode=fields.motion,tip=get('viewTip')
 const keys=new Set(),points=new Map()
 let frame=0,last=0,working,samples
 const supports=s=>validShot(s)&&(!s.free||rig.canFly)
 let shot=supports(settings.shot)?settings.shot:rig.home
 let track=validTrack(settings.track)&&settings.track.every(supports)?settings.track:null
 const pathOption=new Option('运镜脚本','path')
 mode.add(pathOption)
 if(settings.motion==='path'&&track)mode.value='path'
 const n=(name,x)=>{fields[name].value=+x.toFixed(6)}
 if(settings.start===undefined&&settings.motion==='still'){n('start',shot.yaw);n('end',shot.yaw+30)}
 const current=()=>working||sampleTake({...config(),shot,track},+seek.value).shot
 let mark={...current()}
 viewCursor(canvas)
 canvas.tabIndex=0
 canvas.setAttribute('aria-label','拖动取景，滚轮推拉，右键拖动平移，WASD 移动，Q 降 E 升')
 get('viewTools').hidden=tip.hidden=false
 get('rigToggle').hidden=!rig.canFly
 function sync(){
  const free=!!current().free
  pathOption.disabled=!track
  get('rigToggle').textContent=free?'自由视角 ✓':'自由视角'
  get('rigToggle').setAttribute('aria-pressed',String(free))
  get('rigToggle').title=free?'切换为环绕视角':'切换为自由视角'
  tip.textContent=free?'拖动环顾 · 滚轮前后 · WASD 移动 · Q 降 E 升':'拖动旋转 · 右键平移 · 滚轮缩放 · 双指推拉'
  if(!get('live').hidden)get('live').title=free?'带上当前自由机位，在原场景边操作边录':'用原场景镜头，实录移动、换季和光照操作'
 }
 function align(next){
  const delta=+fields.end.value-+fields.start.value
  shot=next
  n('start',next.yaw);n('end',next.yaw+delta)
 }
 function adjust(next){
  if(!editable()||!supports(next))return
  if(working){working=next;return}
  if(mode.value==='path')mode.value='still'
  align(next)
  seek.value=0
  refresh()
 }
 function stop(){
  cancelAnimationFrame(frame);frame=0;keys.clear();points.clear()
 }
 function reset(){
  if(!editable()||working)return
  stop()
  mark={...rig.home}
  adjust(mark)
  canvas.focus({preventScroll:true})
 }
 get('resetView').onclick=reset
 get('rigToggle').onclick=()=>{
  const now=current(),next=changeRig(now,!now.free,rig)
  mark=changeRig(mark,next.free,rig)
  adjust(next)
  canvas.focus({preventScroll:true})
 }
 get('markIn').onclick=()=>{
  mark={...current()}
  adjust(mark)
  get('status').textContent='已设起点 · 调整画面后点「设为终点」'
 }
 get('markOut').onclick=()=>{
  const end=current()
  const start=changeRig(mark,end.free,rig)
  track=[{...start,t:0},{...end,t:1}]
  mode.value='path';align(start);seek.value=1
  refresh()
  get('status').textContent='已保存起点和终点 · 可预览运镜'
 }
 const size=()=>Math.max(1,Math.min(canvas.clientHeight,canvas.clientWidth))
 function pan(p,dx,dy){return moveShot(p,-dx*rig.span/p.zoom,dy*rig.span/p.zoom,0)}
 function zoom(p,delta){
  return p.free?moveShot(p,0,0,delta*rig.span*.32/p.zoom):
   {...p,zoom:clamp(p.zoom*Math.exp(-delta),.15,12)}
 }
 const distance=()=>{
  const [a,b]=points.values()
  return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
 }
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointerdown=e=>{
  if(!editable())return
  canvas.focus({preventScroll:true})
  canvas.setPointerCapture(e.pointerId)
  points.set(e.pointerId,e)
 }
 canvas.onpointermove=e=>{
  const old=points.get(e.pointerId)
  if(!old||!editable())return
  const dx=(e.clientX-old.clientX)/size(),dy=(e.clientY-old.clientY)/size()
  const d=points.size>1?distance():0
  points.set(e.pointerId,e)
  const p=current()
  if(d)adjust(zoom(pan(p,dx*.5,dy*.5),Math.log(d/distance())))
  else if(e.buttons===2||e.shiftKey||e.buttons===4)adjust(pan(p,dx,dy))
  else adjust({...p,yaw:p.yaw-dx*(p.free?130:205),tilt:clamp(p.tilt+dy*130,-89,89)})
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>points.delete(e.pointerId)
 canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  if(editable())adjust(zoom(current(),clamp(e.deltaY*(e.deltaMode?18:1),-220,220)*.0019))
 },{passive:false,signal})
 const down=code=>Number(keys.has('Key'+code))
 function step(now){
  frame=0
  if(!editable()||![...keys].some(k=>k.startsWith('Key')))return
  const dt=clamp((now-last)/1000,.008,.12)
  last=now
  const p=current(),u=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?1.4:.36)
  const f=u*rig.span/p.zoom,x=down('D')-down('A'),y=down('E')-down('Q'),z=down('S')-down('W')
  let next=moveShot(p,x*f,0,p.free?z*f:0)
  next.y+=y*f
  if(z&&!p.free)next=zoom(next,z*u*2)
  adjust(next)
  frame=requestAnimationFrame(step)
 }
 dialog.addEventListener('keydown',e=>{
  if(!editable()||e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.code==='Home'){e.preventDefault();reset();return}
  if(!/^(Key[WASDQE]|ShiftLeft|ShiftRight)$/.test(e.code))return
  keys.add(e.code)
  if(e.key==='Shift')return
  e.preventDefault()
  if(!frame){last=performance.now()-16;step(performance.now())}
 })
 window.addEventListener('keyup',e=>keys.delete(e.code),{signal})
 window.addEventListener('blur',stop,{signal})
 signal.addEventListener('abort',stop,{once:true})
 return {sync,stop,
  adopt(pose){
   if(mode.value!=='path')align(pose)
  },
  configure(c){
   c.shot=shot
   if(c.motion==='path'&&track)c.track=track
  },
  begin(){
   working={...current()};samples=[]
   canvas.focus({preventScroll:true})
  },
  sample(t){
   const prev=samples.at(-1)
   if(!prev||t>prev.t){
    // Preserve the first and final times of each stationary hold.
    const same=p=>p&&['x','y','z','yaw','tilt','zoom'].every(k=>p[k]===working[k])
    if(same(prev)&&same(samples.at(-2)))samples.pop()
    samples.push({...working,t})
   }
   return working
  },
  finish(duration,keep){
   stop();working=null
   const end=samples.at(-1)?.t
   if(!keep||!end)return
   track=samples.map(p=>({...p,t:p.t/end}))
   mark=track[0];align(mark)
   mode.value='path'
   n('duration',Math.max(1,duration*end))
   seek.value=1
   return true
  }
 }
}
