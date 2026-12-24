import {assets,byId} from '../library/catalog.js'
import {songURL} from '../library/music.js'

export function soundtrack(){
 const tracks=assets.filter(a=>a.kind==='audio')
 const audio=document.getElementById('score'),toggle=document.getElementById('music')
 const panel=document.getElementById('tracks'),list=document.getElementById('songChoices')
 const volume=document.getElementById('loudness'),play=document.getElementById('playMusic')
 const host=window.frameElement?.ownerDocument||document
 const memory=host.groveMusic??=new Map()
 let key,state,generation=0
 audio.loop=true
 function persist(){
  memory.set(key,state)
  try{localStorage.setItem(key,JSON.stringify(state))}catch{}
 }
 function display(){
  const on=!audio.paused
  play.textContent=on?'暂停':'播放'
  toggle.setAttribute('aria-pressed',String(on))
  toggle.title=(on?'正在播放 · ':'场景音乐 · ')+byId[state.id].name
  for(const b of list.children)b.setAttribute('aria-pressed',String(state.id===b.dataset.id))
  volume.value=state.volume
  volume.style.setProperty('--fill',state.volume+'%')
  audio.volume=state.volume/100
 }
 function start(){
  const n=++generation
  if(audio.dataset.track!==state.id){
   audio.dataset.track=state.id;audio.src=songURL(byId[state.id])
  }
  state.on=true;persist()
  audio.play().catch(()=>{
   if(n===generation){display();toggle.title='点击播放音乐'}
  })
 }
 function stop(){
  generation++;audio.pause()
  state.on=false;persist();display()
 }
 function show(open){
  panel.hidden=!open
  toggle.setAttribute('aria-expanded',String(open))
 }
 toggle.onclick=()=>show(panel.hidden)
 document.getElementById('closeMusic').onclick=()=>show(false)
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!toggle.contains(e.target))show(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')show(false)})
 for(const t of tracks){
  const b=document.createElement('button')
  b.dataset.id=t.id;b.textContent=t.name
  b.onclick=()=>{state.id=t.id;start();display()}
  list.appendChild(b)
 }
 play.onclick=()=>audio.paused?start():stop()
 volume.oninput=()=>{state.volume=+volume.value;persist();display()}
 audio.onplay=audio.onpause=display
 return id=>{
  show(false);generation++;audio.pause()
  key='grove.v1.music.'+id
  let saved=memory.get(key)
  try{saved??=JSON.parse(localStorage.getItem(key))}catch{}
  state={id:tracks.find(t=>t.scenes.includes(id))?.id||tracks[0].id,volume:45,on:false}
  if(saved&&byId[saved.id]?.kind==='audio'){
   state.id=saved.id;state.on=saved.on===true
   if(saved.volume>=0&&saved.volume<=100)state.volume=+saved.volume
  }
  display()
  if(state.on)start()
 }
}
