import {validShot,validTrack} from '../camera/record-rig.js'
import {recipe,byId,hasImpostor} from '../../library/catalog.js'
import {sceneById} from '../../library/scenes.js'

// An imported document is never mounted, evaluated or uploaded. Only a small
// JSON recipe is read. Preview code, models and tracks come from this build.
const marker=/<script id="groveTake" type="application\/json">([^<]+)<\/script>/
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6)
function validCamera(v){
 return v&&vector(v.position,3)&&vector(v.quaternion,4)&&
  (!v.pivot||vector(v.pivot,3))&&(!v.shift||vector(v.shift,2))&&
  (v.ortho?vector(v.ortho,4):Number.isFinite(v.fov)&&v.fov>0&&v.fov<180)&&
  vector([v.near,v.far,v.zoom,v.elapsed,v.wind],5)&&v.near>0&&v.far>v.near&&v.zoom>0
}
export function readTake(text){
 const data=text.match(marker)?.[1]
 if(!data||data.length>1500000)throw Error('未识别录制接口，仅支持含 groveTake 的林间集 HTML')
 const {kind,id,params,view,settings,version,season,depth,close,paths}=JSON.parse(data)
 if(settings?.shot!==undefined&&!validShot(settings.shot))throw Error('机位数据无效')
 if(settings?.track!==undefined&&!validTrack(settings.track))throw Error('镜头轨迹无效')
 if(paths!==undefined){
  let points=0
  if(id!=='nature.painted-trail'||!Array.isArray(paths)||paths.some(line=>
   !Array.isArray(line)||line.length<2||(points+=line.length)>8192||line.some(p=>!vector(p,2))))throw Error('路径参数无效')
 }
 if(typeof id!=='string')throw Error('缺少素材编号')
 if(view?.lighting&&(!vector(view.lighting.beam,3)||!vector(view.lighting.sky,3)))throw Error('光照参数不完整')
 if(kind==='scene'){
  if(version!==1||!Object.hasOwn(sceneById,id)||(view!==undefined&&!validCamera(view))||
   !['spring','summer','autumn','winter'].includes(season))throw Error('场景或镜头版本不兼容')
  return {kind,id,view,settings,version,season,depth:Number.isFinite(depth)?Math.max(0,Math.min(1,depth)):0,close:close===true}
 }
 if(!Object.hasOwn(byId,id)||byId[id].kind==='audio'||version!==byId[id].version)throw Error('素材版本不兼容')
 if(view?.level!==undefined&&!['near','middle','far'].includes(view.level)&&
  !(view.level==='impostor'&&hasImpostor(byId[id])))throw Error('未知素材缩略层级')
 return {...recipe(id,params),view,settings,...(paths?{paths}:{})}
}

// Some old previews contain a canvas and a title, but no data contract.
// Offer a separate catalogue copy only after an explicit click. Never assume
// it represents custom geometry, camera code or parameters in the old file.
export function legacyMatch(source,filename){
 if(/<script\b[^>]*\bid\s*=\s*['"]?groveTake\b/i.test(source))return
 if(!/<canvas\b|createElement\(\s*['"]canvas['"]/i.test(source))return
 const title=source.match(/<title(?:\s[^>]*)?>([^<>]{1,150})<\/title>/i)?.[1]
 const names=title?.split(/[·｜|]/).map(t=>t.trim())||[]
 const base=filename.replace(/\.html?$/i,'').trim()
 const matches=[...Object.values(byId),...Object.values(sceneById)].filter(a=>
  a.kind!=='audio'&&(names.includes(a.name)||a.name===base&&source.includes(a.name)))
 if(matches.length!==1)return
 const {id,name,defaults}=matches[0]
 const data=Object.hasOwn(sceneById,id)?
  {kind:'scene',id,version:1,season:'autumn',settings:{motion:'still'}}:recipe(id,defaults)
 return {name,data}
}

export async function readTakeFile(file,status,open){
 const source=await file.text()
 if(marker.test(source))return readTake(source)
 const match=legacyMatch(source,file.name)
 if(!match)return readTake(source)
 const button=document.createElement('button')
 button.type='button'
 button.textContent='使用库中「'+match.name+'」'
 button.onclick=()=>open(match.data)
 status.replaceChildren('旧文件没有录制接口。同名默认版不含自定义修改。',button)
}

let template
export function rememberTemplate(){
 // Cache only our own trusted runtime, before the first dialog is added.
 template='<!doctype html>'+document.documentElement.outerHTML
}
async function compile(data){
 if(!template){
  const embedded=document.getElementById('groveTemplate')||window.frameElement?.ownerDocument.getElementById('groveTemplate')
  if(embedded){
   const audio=embedded.ownerDocument.getElementById('groveAudio')
   template=JSON.parse(embedded.textContent).replace('<!--groveAudio-->',()=>audio.outerHTML)
  }
  else{
   const response=await fetch('recorder.html')
   if(!response.ok)throw Error('无法读取预览模板')
   template=await response.text()
  }
 }
 if(!marker.test(template))throw Error('预览模板缺失')
 const payload=JSON.stringify(data).replaceAll('<','\\u003c')
 return template.replace(marker,()=>'<script id="groveTake" type="application/json">'+payload+'</script>')
}

export async function exportTake(data){
 const html=await compile(data)
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
 a.download=(data.kind==='scene'?sceneById:byId)[data.id].name+' · 录制预览.html'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}

// Imported takes run in an isolated instance of the trusted player. This
// keeps the live gallery's shader uniforms, camera, clock and music intact.
export async function previewTake(data,signal,enterScene){
 const source=await compile(data)
 if(signal?.aborted)return
 const modal=document.createElement('dialog'),frame=document.createElement('iframe')
 modal.setAttribute('aria-label','录制预览')
 modal.style.cssText='border:0;padding:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:#203b30'
 frame.style.cssText='border:0;display:block;width:100%;height:100%'
 frame.title='录制预览'
 modal.append(frame);document.body.append(modal)
 const close=()=>modal.close()
 signal?.addEventListener('abort',close,{once:true})
 modal.onclose=()=>{signal?.removeEventListener('abort',close);modal.remove()}
 modal.showModal()
 frame.groveClose=close
 frame.groveLive=enterScene
 frame.srcdoc=source
}
