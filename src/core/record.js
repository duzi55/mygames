import {frameProgress} from '../camera/take.js'

// Capture only the artwork canvas. The only audio input is a selected local
// soundtrack. User media, tabs and desktop capture are never requested.
export async function decodeMusic(url,signal){
 const response=await fetch(url,{signal})
 if(!response.ok)throw Error('配乐读取失败')
 const decoder=new OfflineAudioContext(2,1,48000)
 return decoder.decodeAudioData(await response.arrayBuffer())
}

async function chooseFormat(media,canvas,c,music){
 if(!globalThis.VideoEncoder||music&&!globalThis.AudioEncoder)return
 const video={width:canvas.width,height:canvas.height,frameRate:c.fps}
 const audio=music&&{numberOfChannels:music.numberOfChannels,sampleRate:music.sampleRate}
 if(await media.canEncodeVideo('avc',video)&&(!music||await media.canEncodeAudio('aac',audio)))
  return {format:new media.Mp4OutputFormat(),video:'avc',audio:'aac'}
 if(!music||await media.canEncodeAudio('opus',audio)){
  for(const codec of ['vp9','vp8']){
   if(await media.canEncodeVideo(codec,video))
    return {format:new media.WebMOutputFormat(),video:codec,audio:'opus'}
  }
 }
}

// Render each real scene sample once, with a timestamp independent of how
// long the GPU took. This cannot invent intermediate frames or record the UI.
async function frameWriter(media,choice,canvas,c,music){
 const output=new media.Output({format:choice.format,target:new media.BufferTarget()})
 const frames=new media.CanvasSource(canvas,{codec:choice.video,bitrate:bitrate(c)})
 const score=music&&new media.AudioBufferSource({codec:choice.audio,bitrate:160000})
 output.addVideoTrack(frames,{frameRate:c.fps})
 if(score)output.addAudioTrack(score)
 await output.start()
 let written=0,samples=0
 // Interleave in small blocks. A partial take gets exactly its own soundtrack.
 async function addMusic(){
  const length=Math.round(written*music.sampleRate/c.fps)-samples
  if(length<=0)return
  const block=new AudioBuffer({length,numberOfChannels:music.numberOfChannels,sampleRate:music.sampleRate})
  for(let ch=0;ch<music.numberOfChannels;ch++){
   const input=music.getChannelData(ch),out=block.getChannelData(ch)
   for(let i=0;i<length;i++)out[i]=input[(i+samples)%input.length]*c.volume/100
  }
  await score.add(block)
  samples+=length
 }
 return {
  exact:true,
  async write(){
   await frames.add(written/c.fps,1/c.fps)
   written++
   if(score&&written%c.fps===0)await addMusic()
  },
  async finish(){
   if(written<2)throw Error('有效帧不足，请重新录制')
   if(score)await addMusic()
   await output.finalize()
   return new Blob([output.target.buffer],{type:choice.format.mimeType})
  },
  async dispose(){
   if(output.state==='started')await output.cancel()
  }
 }
}

function bitrate(c){return c.size>=1080?12000000:6000000}

function startRecorder(stream,c,sound,onError){
 if(!globalThis.MediaRecorder)throw Error('浏览器不支持视频录制，请使用新版 Chrome 或 Edge')
 const formats=['video/mp4;codecs=avc1.420028'+(sound?',mp4a.40.2':''),
  'video/webm;codecs=vp9'+(sound?',opus':''),'video/webm']
 for(const mimeType of formats){
  if(!MediaRecorder.isTypeSupported(mimeType))continue
  const chunks=[]
  let recorder
  try{
   recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:bitrate(c)})
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   recorder.onerror=()=>onError('编码失败，请降低分辨率重试')
   recorder.start()
  }catch{continue}
  const ended=new Promise(resolve=>recorder.onstop=resolve)
  return async()=>{
   if(recorder.state!=='inactive')recorder.stop()
   await ended
   if(!chunks.length)throw Error('未收到视频数据，请降低分辨率重试')
   return new Blob(chunks,{type:chunks[0].type||recorder.mimeType})
  }
 }
 throw Error('浏览器无法编码，请换用新版 Chrome 或 Edge')
}

// Live preview and the older-browser MediaRecorder fallback use wall time.
async function realtime(canvas,c,music,record,onError,context,score){
 let stream,finish
 async function dispose(){
  score?.stop()
  if(finish)await finish().catch(()=>{})
  stream?.getTracks().forEach(track=>track.stop())
  if(context&&context.state!=='closed')await context.close()
 }
 try{
  if(record)stream=canvas.captureStream(c.fps)
  let source
  if(music){
   context??=new AudioContext()
   await context.resume()
   source=context.createBufferSource()
   source.buffer=music
   source.loop=true
   const gain=context.createGain()
   gain.gain.value=c.volume/100
   source.connect(gain).connect(context.destination)
   if(record){
    const bus=context.createMediaStreamDestination()
    gain.connect(bus)
    stream.addTrack(bus.stream.getAudioTracks()[0])
   }
  }
  if(score)stream.addTrack(score.track())
  if(record)finish=startRecorder(stream,c,!!(music||score),onError)
  source?.start();score?.play()
  return {dispose,async finish(){
   score?.stop()
   const end=finish
   finish=null
   return end?.()
  }}
 }catch(error){await dispose();throw error}
}

export async function startTake(canvas,c,url,record,signal,onError){
 const context=url&&!record?new AudioContext():null
 try{
  if(context)await context.resume()
  const music=url?await decodeMusic(url,signal):null
  signal.throwIfAborted()
  if(record){
   const media=await import('mediabunny')
   const choice=await chooseFormat(media,canvas,c,music)
   signal.throwIfAborted()
   if(choice)return await frameWriter(media,choice,canvas,c,music)
  }
  return await realtime(canvas,c,music,record,onError,context)
 }catch(error){if(context&&context.state!=='closed')await context.close();throw error}
}

export async function verifyVideo(blob,sound,expected){
 if(!blob?.size)throw Error('未收到视频数据')
 const {Input,BlobSource,MP4,WEBM}=await import('mediabunny')
 const input=new Input({source:new BlobSource(blob),formats:[MP4,WEBM]})
 try{
  const video=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack()
  if(!video)throw Error('视频缺少画面')
  if(sound&&!(await audio?.computePacketStats())?.packetCount)throw Error('录制缺少配乐')
  const {packetCount,averagePacketRate}=await video.computePacketStats()
  if(packetCount<2||!Number.isFinite(averagePacketRate))throw Error('有效帧不足，请重新录制')
  if(expected&&packetCount!==expected)throw Error('编码帧数不完整，请降低分辨率重试')
  const format=await input.getFormat()
  return {packetCount,averagePacketRate,ext:format===MP4?'mp4':'webm'}
 }finally{input.dispose()}
}

// Stop keeps a playable partial take. Cancel also discards the partial output.
export async function runTake({canvas,config:c,url,record,draw,progress,signal}){
 let failed,session,count=0,slow=false,elapsed=0
 const total=Math.round(c.duration*c.fps)
 let wake
 const tick=()=>new Promise(resolve=>{
  const frame=requestAnimationFrame(resolve)
  wake=()=>{cancelAnimationFrame(frame);resolve()}
 })
 const abort=()=>wake?.()
 signal.addEventListener('abort',abort)
 try{
  // Warm up the renderer and establish the final capture dimensions first.
  draw(0)
  session=await startTake(canvas,c,url,record,signal,msg=>{failed=msg;wake?.()})
  const start=performance.now()
  while(!signal.aborted&&!failed){
   const t=(performance.now()-start)/1000
   if(session.exact||t*c.fps>=count||t>=c.duration){
    const p=session.exact?frameProgress(count,total,c.motion):Math.min(1,t/c.duration)
    if(!session.exact&&t-elapsed>.16)slow=true
    elapsed=t
    draw(p)
    await session.write?.()
    count++
    const rate=count/Math.max(.05,(performance.now()-start)/1000)
    progress({count,rate,exact:session.exact,total})
    if(p>=1||signal.aborted||failed)break
   }
   // Yield to the compositor and input handlers, including on slow devices.
   await tick()
  }
  if(failed)throw Error(failed)
  if(signal.reason==='cancel')return
  if(!record)return {count,rate:count/Math.max(.05,elapsed),slow}
  if(!session.exact&&!signal.aborted)await tick()
  const blob=await session.finish()
  const stats=await verifyVideo(blob,!!url,session.exact?count:null)
  return {blob,ext:stats.ext,count:stats.packetCount,rate:stats.averagePacketRate,slow}
 }finally{
  signal.removeEventListener('abort',abort)
  await session?.dispose()
 }
}

// Copy immediately after the scene's own render pass. Reading a WebGL canvas
// later in a separate animation loop can give a blank, discarded back buffer.
// The compositor, cursor and all DOM controls stay outside the recording.
export async function recordScene({source,listen,config:c,score,signal,progress}){
 if(!source.width||!source.height)throw Error('尚未获得场景画面，请稍后重试')
 const target=document.createElement('canvas')
 const factor=Math.min(1,c.size/Math.max(1,Math.min(source.width,source.height)),3840/Math.max(source.width,source.height))
 target.width=Math.max(2,Math.round(source.width*factor/2)*2)
 target.height=Math.max(2,Math.round(source.height*factor/2)*2)
 const context=target.getContext('2d',{alpha:false})
 let session,remove,failed,timer,finish,count=0,started,last,slow=false
 const done=()=>finish?.()
 const fail=msg=>{failed=msg;done()}
 const submit=()=>{
  try{
   if(!source.width||!source.height)return
   const now=performance.now()
   if(started&&now-started<(count*1000/c.fps)-2)return
   if(started&&last&&now-last>160)slow=true
   last=now
   const scale=Math.min(target.width/source.width,target.height/source.height)
   const w=source.width*scale,h=source.height*scale
   context.fillStyle='#fff';context.fillRect(0,0,target.width,target.height)
   context.drawImage(source,(target.width-w)/2,(target.height-h)/2,w,h)
   if(!started){done();return}
   count++
   const elapsed=(now-started)/1000
   progress({count,elapsed,rate:count/Math.max(.05,elapsed)})
  }catch(e){fail(e.message)}
 }
 signal.addEventListener('abort',done)
 try{
  signal.throwIfAborted()
  const ready=new Promise(resolve=>{finish=resolve})
  timer=setTimeout(()=>fail('场景没有绘制画面，请重试'),15000)
  remove=listen(submit)
  await ready
  clearTimeout(timer)
  if(failed)throw Error(failed)
  signal.throwIfAborted()
  session=await realtime(target,c,null,true,fail,null,score)
  started=performance.now()
  if(!failed&&!signal.aborted)await new Promise(resolve=>{
   finish=resolve
   if(c.duration>0)timer=setTimeout(resolve,c.duration*1000)
  })
  if(failed)throw Error(failed)
  if(signal.reason==='cancel')return
  const blob=await session.finish()
  const stats=await verifyVideo(blob,!!score)
  return {blob,ext:stats.ext,count:stats.packetCount,rate:stats.averagePacketRate,slow}
 }finally{
  clearTimeout(timer);remove?.()
  signal.removeEventListener('abort',done)
  await session?.dispose()
 }
}
