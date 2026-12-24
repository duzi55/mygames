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
