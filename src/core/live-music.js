import {decodeMusic} from './record.js'

// One gain node feeds both the speakers and the recording. The stream is
// audio-only, produced by a selected local track. No device input is opened.
export function liveMusic(volume){
 let ctx,gain,bus,source,buffer,loaded,paused=false
 function setVolume(level){
  volume=level
  if(!gain)return
  gain.gain.cancelScheduledValues(ctx.currentTime)
  gain.gain.setTargetAtTime(paused?0:level/100,ctx.currentTime,.01)
 }
 function pause(){
  if(!source||paused)return
  // Keep the graph connected. Removing the only active source can leave a
  // timestamp gap in a MediaRecorder track instead of producing silence.
  paused=true
  source.playbackRate.value=0
  setVolume(volume)
 }
 function stop(){
  if(source){source.stop();source.disconnect();source=null}
  paused=false
 }
 function play(){
  if(!buffer)return
  if(!source){
   source=ctx.createBufferSource()
   source.buffer=buffer
   source.loop=true
   source.connect(gain)
   source.start()
  }
  paused=false
  source.playbackRate.value=1
  setVolume(volume)
 }
 return {
  get playing(){return !!source&&!paused},
  play,pause,stop,setVolume,
  async prepare(url,signal){
   signal.throwIfAborted()
   if(!ctx){
    ctx=new AudioContext()
    gain=ctx.createGain()
    gain.gain.value=volume/100
    gain.connect(ctx.destination)
   }
   // Called from the playback or record button while the gesture is active.
   await ctx.resume()
   signal.throwIfAborted()
   if(loaded!==url){
    stop()
    const next=await decodeMusic(url,signal)
    signal.throwIfAborted()
    buffer=next;loaded=url
   }
  },
  track(){
   if(!bus){
    bus=ctx.createMediaStreamDestination()
    gain.connect(bus)
   }
   // Closing a take must not close the monitor or the next take.
   return bus.stream.getAudioTracks()[0].clone()
  },
  dispose(){
   stop()
   bus?.stream.getTracks().forEach(t=>t.stop())
   gain?.disconnect()
   if(ctx&&ctx.state!=='closed')ctx.close()
   buffer=loaded=null
  }
 }
}
