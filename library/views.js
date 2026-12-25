// Public page views, not unique visitors. Never send offline, preview or test
// traffic to the production counters. No cookies, user identifiers or polling.
const endpoint='https://countapi.mileshilliard.com/api/v1/'
const prefix='duzi55-mygames-v1-'
export const live=location.origin==='https://duzi55.github.io'&&location.pathname.startsWith('/mygames/')
const values=new Map(),requested=new Set()

function display(el){
 const id=el.dataset.views
 const count=values.get(id)
 if(count===undefined)return
 const number=count.toLocaleString('zh-CN')
 el.textContent=id==='site'?'全站访问 '+number+' 次':number+' 次浏览'
 el.title='由 CountAPI 统计，重复访问会累计'
}
async function count(id,increment){
 if(!live)return
 requested.add(id)
 const key=prefix+id
 const control=new AbortController()
 const timer=setTimeout(()=>control.abort(),5000)
 try{
  const response=await fetch(endpoint+(increment?'hit/':'get/')+key,{
   method:increment?'POST':'GET',credentials:'omit',cache:'no-store',
   referrerPolicy:'no-referrer',signal:control.signal,priority:'low'
  })
  const data=await response.json()
  let value=data.value
  if(!increment&&response.status===404&&data.error==='Key not found')value=0
  else if(!response.ok||data.key!==key||!Number.isSafeInteger(value)||value<0)return
  // A delayed read should never undo a newer hit.
  values.set(id,Math.max(values.get(id)??0,value))
  document.querySelectorAll('[data-views]').forEach(display)
 }catch{
  // Leave the original caption intact if the counter service is unavailable.
 }finally{clearTimeout(timer)}
}
export function visit(){return count('site',true)}
export function viewed(id){return count('scene-'+id,true)}
export function captions(){
 if(!live)return
 for(const el of document.querySelectorAll('[data-views]')){
  display(el)
  const id=el.dataset.views
  if(id!=='site'&&!requested.has(id))count(id,false)
 }
}
