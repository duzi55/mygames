// Local space, Y up. The first 25 views cover the upper hemisphere.
// Widely separated whorls on slender trees need finer vertical sampling.
// Interleave the extra rings rather than doubling every asset's footprint.
export const views=[]
for(const [count,degrees,shift=0] of [[12,0],[8,32],[4,61],[1,90],[12,16,.5],[8,47,.5],[4,75,.5]]){
 const pitch=degrees*Math.PI/180
 for(let i=0;i<count;i++){
  const yaw=(i+shift)*2*Math.PI/count
  const c=Math.cos(yaw),s=Math.sin(yaw),y=Math.sin(pitch),r=Math.cos(pitch)
  views.push({right:[c,0,-s],up:[-s*y,r,-c*y],out:[s*r,y,c*r]})
 }
}
export const viewCount=span=>span.y>2.5*Math.max(span.x,span.z)?views.length:25
export const tileSize=shrub=>shrub?48:128
