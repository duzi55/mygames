import {recipe} from '../catalog.js'

// Validate the complete file before changing the current paths or controls.
function fromJSON(text){
 const {id,version,params,paths=null}=JSON.parse(text)
 if(id!=='nature.painted-trail'||!params||Array.isArray(params)||typeof params!=='object')throw Error()
 const ref=recipe(id,params)
 if(version!==ref.version||Object.keys(params).some(k=>ref.params[k]!==params[k]))throw Error()
 if(paths!==null){
  if(!Array.isArray(paths))throw Error()
  let points=0
  for(const line of paths){
   if(!Array.isArray(line)||line.length<2||(points+=line.length)>8192)throw Error()
   for(const p of line){
    if(!Array.isArray(p)||p.length!==2||!p.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e6))throw Error()
   }
  }
 }
 return {paths,params:ref.params}
}

export function trailControls(box,canvas,view,schedule,{params,notify,update}){
 const panel=document.createElement('div')
 panel.className='trail-tools'
 panel.innerHTML=`<button disabled aria-pressed="false">刷路</button><button disabled>撤回</button><button disabled>清空</button>
  <button disabled title="导入手绘土径 JSON 配方">导入</button><input type="file" hidden accept=".json,application/json">`
 box.append(panel)
 const [mode,undo,clear,load]=panel.querySelectorAll('button'),file=panel.querySelector('input')
 const hint=box.querySelector('.controls span'),original=hint.textContent
 let paths=null,stroke,pointer,frame,revision=0
 const history=[]
 function toggle(active){
  box.classList.toggle('painting',active)
  mode.setAttribute('aria-pressed',String(active))
  mode.textContent=active?'完成':'刷路'
  hint.textContent=active?'沿坡面拖动，左右随落笔方向':original
  if(active&&box.querySelector('[data-cmd=turn]').classList.contains('on'))
   box.querySelector('[data-cmd=turn]').click()
 }
 mode.onclick=()=>toggle(!box.classList.contains('painting'))
 function paint(next,values){
  revision++
  view().paintTrail(next,false,values)
  if(values){Object.assign(params,values);update()}
  paths=next
  undo.disabled=!history.length
  clear.disabled=paths?.length===0
  schedule()
 }
 function commit(next,values){
  history.push({paths,values:values?{...params}:null})
  if(history.length>24)history.shift()
  paint(next,values)
 }
 undo.onclick=()=>{
  if(stroke||!history.length)return
  const last=history.pop()
  paint(last.paths,last.values)
 }
 clear.onclick=()=>{if(!stroke)commit([])}
 load.onclick=()=>{if(!stroke)file.click()}
 file.onchange=async()=>{
  const source=file.files[0],current=++revision
  file.value=''
  if(!source)return
  if(source.size>1024*1024)return notify('配方文件过大')
  let ref
  try{ref=fromJSON(await source.text())}
  catch{if(current===revision)notify('请选择有效的手绘土径 JSON 配方');return}
  if(current!==revision||stroke)return
  commit(ref.paths,ref.params)
  notify('已导入路径和参数')
 }
 function add(e){
  const p=view()?.terrainPoint(e.clientX,e.clientY)
  if(!p)return
  const end=stroke.at(-1)
  if(end&&Math.hypot(p[0]-end[0],p[1]-end[1])<.075)return
  stroke.push(p)
  if(stroke.length<2||frame)return
  frame=requestAnimationFrame(()=>{
   frame=0
   view().paintTrail([...(paths||[]),stroke],true)
   schedule()
  })
 }
 function down(e){
  if(!box.classList.contains('painting'))return false
  if(pointer===undefined&&e.button===0){
   pointer=e.pointerId
   canvas.setPointerCapture(pointer)
   stroke=[]
   add(e)
  }
  return true
 }
 function move(e){
  if(e.pointerId!==pointer)return false
  add(e)
  return true
 }
 function end(e){
  if(e.pointerId!==pointer)return
  if(e.type==='pointerup')add(e)
  cancelAnimationFrame(frame);frame=0
  if(stroke.length>1){
   if(e.type==='pointerup')commit([...(paths||[]),stroke])
   else paint(paths)
  }
  stroke=pointer=undefined
 }
 function ready(editable=true){
  panel.hidden=!editable
  if(!editable)toggle(false)
  mode.disabled=load.disabled=!editable;clear.disabled=paths?.length===0
 }
 function reset(){
  revision++
  cancelAnimationFrame(frame);frame=0
  paths=null;history.length=0;stroke=pointer=undefined
  undo.disabled=true;clear.disabled=mode.disabled
  toggle(false)
 }
 return {down,move,end,reset,ready,get paths(){return paths},
  get drawing(){return stroke?.length>1},
  dispose(){revision++;cancelAnimationFrame(frame)}}
}
