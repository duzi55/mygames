import {assets,byId} from './catalog.js'
// The gallery and its scene iframe share one offline copy of each track.
let bank
export function songURL(track){
 if(!bank){
  const node=document.getElementById('groveAudio')||window.frameElement?.ownerDocument.getElementById('groveAudio')
  bank=node?JSON.parse(node.textContent):{}
 }
 return bank[track.id]||track.source
}
export function audioAsset(track){
 const element=new Audio(songURL(track))
 element.preload='none'
 return {element,recipe:{id:track.id,version:track.version,params:{}},dispose(){
  element.pause();element.removeAttribute('src');element.load()
 }}
}

// Start in the document that receives the scene-card click. The player
// stays alive while the iframe loads and is released with the scene.
const memory=new Map()
export const songs=assets.filter(a=>a.kind==='audio')
export function scenePlayer(audio){
 audio.loop=true
 let scene,key,song,attempt=0
 function save(){
  const state={id:song.id,volume:Math.round(audio.volume*100)}
  memory.set(key,state)
  try{localStorage.setItem(key,JSON.stringify(state))}catch{}
 }
 function play(track=song){
  if(song?.id!==track.id){
   song=track
   audio.dataset.track=track.id
   audio.src=songURL(track)
  }
  const token=++attempt
  audio.play().catch(error=>{
   if(token===attempt&&error.name==='NotAllowedError')audio.dataset.blocked='true'
  })
 }
 function pause(){attempt++;delete audio.dataset.blocked;audio.pause()}
 audio.onplaying=()=>{delete audio.dataset.blocked}
 return {audio,get song(){return song},play,pause,
  enter(id,silent=false){
   if(scene===id)return
   scene=id;key='grove.v1.music.'+id
   if(silent){pause();return}
   let state=memory.get(key)
   try{state??=JSON.parse(localStorage.getItem(key))}catch{}
   const saved=byId[state?.id]
   audio.volume=Number.isFinite(state?.volume)?Math.max(0,Math.min(1,state.volume/100)):.45
   play(saved?.kind==='audio'?saved:songs.find(t=>t.scenes.includes(id))||songs[0])
  },
  choose(track){play(track);save()},
  volume(value){audio.volume=value;save()},
  dispose(){pause();audio.onplay=audio.onpause=audio.ontimeupdate=audio.onloadedmetadata=audio.onplaying=null;audio.removeAttribute('src');audio.load()}
 }
}
