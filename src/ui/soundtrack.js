import {scenePlayer,songs} from '../../library/music.js'

export function soundtrack(){
 const get=id=>document.getElementById(id)
 const player=window.frameElement?.grovePlayer||scenePlayer(get('score'))
 const {audio}=player,toggle=get('music'),panel=get('tracks'),list=get('songChoices')
 const volume=get('loudness'),play=get('playMusic'),seek=get('seekMusic')
 function progress(){
  if(!player.song)return
  const t=audio.currentTime||0
  seek.value=t/(audio.duration||player.song.seconds)*100
  seek.style.setProperty('--fill',seek.value+'%')
  get('elapsedMusic').textContent=Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
  seek.setAttribute('aria-valuetext',Math.floor(t)+' 秒')
 }
 function display(){
  const {song}=player
  if(!song)return
  const label=audio.paused?'播放音乐':'暂停音乐'
  play.setAttribute('aria-label',label)
  play.title=label
  get('player').classList.toggle('playing',!audio.paused)
  get('songTitle').textContent=song.name
  for(const b of list.children)b.setAttribute('aria-pressed',String(song.id===b.dataset.id))
  volume.value=Math.round(audio.volume*100)
  volume.style.setProperty('--fill',volume.value+'%')
  progress()
 }
 function show(open){
  panel.hidden=!open
  toggle.setAttribute('aria-label',open?'收起音乐播放器':'展开音乐播放器')
  toggle.setAttribute('aria-expanded',String(open))
 }
 window.addEventListener('grove-ui',()=>show(false))
 toggle.onclick=()=>show(panel.hidden)
 get('closeMusic').onclick=()=>show(false)
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!get('player').contains(e.target))show(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')show(false)})
 // A direct link may lack a user gesture. Retry only after autoplay was
 // denied, so an intentional pause survives all other scene interactions.
 function resume(e){
  if(audio.dataset.blocked&&!get('player').contains(e.target))player.play()
 }
 document.addEventListener('click',resume)
 document.addEventListener('keydown',resume)
 function choose(song){player.choose(song);display()}
 for(const t of songs){
  const b=document.createElement('button')
  b.dataset.id=t.id;b.textContent=t.name
  b.onclick=()=>choose(t)
  list.appendChild(b)
 }
 function skip(n){choose(songs[(songs.findIndex(t=>t.id===player.song.id)+n+songs.length)%songs.length])}
 get('prevMusic').onclick=()=>skip(-1)
 get('nextMusic').onclick=()=>skip(1)
 play.onclick=()=>{audio.paused?player.play():player.pause();display()}
 volume.oninput=()=>player.volume(+volume.value/100)
 seek.oninput=()=>{if(Number.isFinite(audio.duration))audio.currentTime=audio.duration*seek.value/100}
 audio.onplay=audio.onpause=display
 audio.ontimeupdate=audio.onloadedmetadata=progress
 return (id,silent)=>{show(false);player.enter(id,silent);display()}
}
