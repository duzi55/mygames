// A shot is numeric data. In orbit mode xyz is the pivot; in free mode
// it is the eye. Degrees are unwrapped so a full turn remains a full turn.
export const rad=Math.PI/180
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
const coords=['x','y','z','yaw','tilt','zoom']
export const seasons=['spring','summer','autumn','winter']

export function validShot(s){
 return s&&typeof s.free==='boolean'&&coords.every(k=>Number.isFinite(s[k])&&Math.abs(s[k])<1e6)&&
  Math.abs(s.tilt)<=90&&s.zoom>0&&s.zoom<=100
}
export function validTrack(track){
 return Array.isArray(track)&&track.length>=2&&track.length<=5600&&track[0]?.t===0&&track.at(-1)?.t===1&&
  track.every((s,i)=>validShot(s)&&s.free===track[0].free&&Number.isFinite(s.t)&&(!i||s.t>track[i-1].t))
}
export function poseAt(track,p){
 let lo=0,hi=track.length-1
 while(hi-lo>1){
  const mid=(lo+hi)>>1
  if(track[mid].t<=p)lo=mid
  else hi=mid
 }
 const a=track[lo],b=track[hi]
 const pose={free:a.free}
 const t=clamp((p-a.t)/(b.t-a.t),0,1)
 for(const k of coords)pose[k]=a[k]+(b[k]-a[k])*t
 return pose
}
export function moveShot(shot,right,up,back){
 const a=shot.yaw*rad,b=shot.tilt*rad
 const x=Math.sin(a),z=Math.cos(a),c=Math.cos(b),s=Math.sin(b)
 return {...shot,x:shot.x+z*right+x*(c*back-s*up),
  y:shot.y+c*up+s*back,z:shot.z-x*right+z*(c*back-s*up)}
}
export function changeRig(shot,free,rig){
 if(free===shot.free)return shot
 const d=free?rig.flyDistance:-rig.flyDistance
 return {...moveShot(shot,0,0,d),free}
}
export function seasonAt(c,p){
 const {seasonMode:mode,seasonFrom:start,seasonTo:end}=c
 if(!mode||mode==='keep')return
 if(mode==='fixed')return {from:start,to:start,mix:0}
 const blend=t=>t*t*(3-2*t)
 if(mode==='range')return {from:start,to:end,mix:blend(p)}
 const phase=p*(mode==='cycle'?4:3),i=Math.floor(phase)
 const j=(seasons.indexOf(start)+i)%4
 // Hold each colour briefly between the eased transitions.
 return {from:seasons[j],to:seasons[(j+1)%4],mix:blend(clamp((phase-i-.16)/.68,0,1))}
}
