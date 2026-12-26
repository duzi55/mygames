// The shared entry point is lazy: importing it does not load an encoder or
// allocate a renderer. Acquire a fresh capture adapter on every open.
export function bindRecorder(button,acquire){
 let close,pending=false,released=false
 async function open(){
  if(pending||close||released)return
  pending=true
  let adapter
  try{
   const {openRecorder}=await import('./recorder.js')
   if(released)return
   const session=acquire()
   if(!session)return
   adapter=session.adapter
   close=openRecorder(adapter,{...session,onClose(){
    close=null
    session.onClose?.()
   }})
  }catch(e){
   adapter?.restore()
   console.error(e)
   alert('录制面板加载失败，请重试')
  }finally{pending=false}
 }
 button.addEventListener('click',open)
 return ()=>{
  released=true
  button.removeEventListener('click',open)
  close?.()
 }
}
