import {poseAt,seasonAt} from './record-rig.js'

// Normalized time is shared by scrubbing, playback and recording.
export function sampleTake(c,t){
 const p=Math.max(0,Math.min(1,t))
 const path=c.motion==='path'&&c.track
 const angle=c.motion==='still'||path?null:c.motion==='loop'?c.start+360*c.turns*p:
  c.start+(c.end-c.start)*(c.motion==='back'?(1-Math.cos(2*Math.PI*p))/2:p)
 const span=c.sun==='day'?24:c.sun==='range'?(c.until-c.hour+24)%24:0
 const pose={angle,hour:c.sun==='keep'?null:(c.hour+p*span)%24,seconds:c.duration*p}
 if(path||c.shot){
  pose.shot=path?poseAt(path,p):{...c.shot,yaw:angle??c.shot.yaw}
  pose.angle=pose.shot.yaw
 }
 const season=seasonAt(c,p)
 if(season)pose.season=season
 return pose
}

// Include both endpoints and the precise turnaround even for an even frame count.
export function frameProgress(index,total,motion){
 if(motion!=='back'||total<3)return index/(total-1)
 const mid=Math.floor(total/2)
 return index<=mid?index/(2*mid):.5+(index-mid)/(2*(total-mid-1))
}
