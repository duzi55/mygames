import {assets,byId,categories,recipe} from '../catalog.js'
import {sceneById,scenes} from '../scenes.js'
import {icon} from './icons.js'

const models=assets.filter(a=>a.kind!=='audio')
const modelCategories=Object.entries(categories).filter(([id])=>models.some(m=>m.category===id))

// The picker uses existing thumbnails. Only a deliberate choice loads the
// recorder, in its own document with an independent camera and renderer.
export function recorderLibrary(dialog,{images,category,query,initialId,recent,remember,enterScene}){
 const lifetime=new AbortController(),{signal}=lifetime
 const get=s=>dialog.querySelector(s)
 let busy=false
 dialog.className='record-library'
 dialog.setAttribute('aria-labelledby','recordHeading')
 dialog.innerHTML=`<div class="record-heading">
  <h2 id="recordHeading">${icon('camera',24)}通用录制器</h2>
  <button data-cmd="close" aria-label="关闭通用录制器">${icon('x',21)}</button>
 </div>
 <button class="record-import" type="button">${icon('upload',22)}<span><strong>导入 HTML</strong><small>也可拖入林间集导出的场景或预览文件，仅在本机读取</small></span>${icon('right',18)}</button>
 <input type="file" accept=".html,.htm,text/html" hidden>
 <div class="record-tools">
  <select aria-label="录制分类"><option value="all">全部场景与素材</option>
   <option value="scenes">场景 · ${scenes.length}</option><option value="assets">3D 素材 · ${models.length}</option>
   <optgroup label="素材分类">${modelCategories.map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</optgroup>
  </select>
  <label>${icon('search',17)}<input type="search" placeholder="搜索场景或素材" aria-label="搜索录制内容"></label>
 </div>
 <div role="status" class="record-status"></div>
 <div class="record-grid"></div>`
 const file=get('[type=file]'),search=get('[type=search]'),filter=get('select'),grid=get('.record-grid'),status=get('[role=status]')
 const all=[...scenes,...models]
 if(recent)all.sort((a,b)=>Number(b.id===recent.id)-Number(a.id===recent.id))
 filter.value=query?'all':category
 if(!filter.value)filter.value='all'
 search.value=query
 function render(){
  const k=filter.value,term=search.value.toLowerCase().trim()
  const items=all.filter(a=>(k==='all'||(a.category?k==='assets'||a.category===k:k==='scenes'))&&
    [a.name,a.id,a.en,a.group,categories[a.category]].join(' ').toLowerCase().includes(term))
  grid.innerHTML=items.map(a=>`<button type="button" data-take="${a.id}">
   <img src="${images[a.id]||images.placeholder}" loading="lazy" alt="">
   <span>${a.name}<small>${recent?.id===a.id?'最近使用':categories[a.category]||'场景'}</small></span>
  </button>`).join('')
  grid.scrollTop=0
  status.textContent=items.length?'选择场景或素材，预览并录制视频':'没有匹配的内容，请换个关键词或分类'
 }
 async function launch(id,source,preset){
  if(busy||signal.aborted)return
  busy=true
  status.textContent='正在打开录制面板…'
  try{
   const {readTakeFile,previewTake}=await import('../../src/ui/record-file.js')
   let data
   if(source)data=await readTakeFile(source,status,choice=>launch(choice.id,null,choice))
   else if(preset)data=preset
   else if(recent?.id===id)data=recent
   else if(Object.hasOwn(sceneById,id))data={kind:'scene',id,version:1,season:'autumn',settings:{motion:'still'}}
   else data=recipe(id,byId[id].defaults)
   if(!data||signal.aborted)return
   await previewTake(data,signal,enterScene)
   if(!signal.aborted){
    recent=data
    remember(data)
    status.textContent='选择场景或素材，预览并录制视频'
   }
  }catch(e){
   if(!signal.aborted)status.textContent=source?e.message:'暂时无法打开录制器，请重试'
  }finally{busy=false}
 }
 filter.onchange=render
 search.oninput=()=>{
  if(search.value.trim())filter.value='all'
  render()
 }
 grid.onclick=e=>{
  const item=e.target.closest('[data-take]')
  if(item)launch(item.dataset.take)
 }
 get('.record-import').onclick=()=>file.click()
 file.onchange=()=>{
  if(file.files.length)launch(null,file.files[0])
  file.value=''
 }
 dialog.addEventListener('dragover',e=>{
  e.preventDefault()
  dialog.classList.add('dragging')
  e.dataTransfer.dropEffect='copy'
 },{signal})
 dialog.addEventListener('dragleave',e=>{
  if(!dialog.contains(e.relatedTarget))dialog.classList.remove('dragging')
 },{signal})
 dialog.addEventListener('drop',e=>{
  e.preventDefault()
  dialog.classList.remove('dragging')
  const source=e.dataTransfer.files[0]
  if(source)launch(null,source)
 },{signal})
 render()
 dialog.showModal()
 if(initialId&&all.some(item=>item.id===initialId))launch(initialId)
 return ()=>{
  lifetime.abort()
  dialog.removeAttribute('aria-labelledby')
 }
}
