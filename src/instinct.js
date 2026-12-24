import {floorY,trail,inBounds} from './grove.js'

// Independent of the planting seed. Choose reachable clearings rather than
// replaying a fixed path or continually picking a new random heading.
export function instinct(trees){
 let mode,remaining,goal,previous,delay,flow,stuck,visits,pace
 const state={sniff:0,scan:0,angle:0,speed:0}
 const range=(a,b)=>a+(b-a)*Math.random()
 function reset(wait=3.2){
  delay=wait;mode='wait';goal=previous=null;remaining=stuck=visits=0;flow=-1
  state.sniff=state.scan=state.speed=0
 }
 function takeover(){
  delay=3.2;mode='wait';goal=null;stuck=0
 }
 function clear(p,x,z){
  const dx=x-p.x,dz=z-p.z,dd=dx*dx+dz*dz
  if(dd<1||!inBounds(x,z,.24))return false
  for(const [a,b,r] of trees){
   const k=Math.min(1,Math.max(0,((a-p.x)*dx+(b-p.z)*dz)/dd))
   if(Math.hypot(a-p.x-k*dx,b-p.z-k*dz)<r+.19&&k>.001)return false
   if(Math.hypot(a-x,b-z)<r+.54)return false
  }
  let h=p.y
  for(let k=1;k<=8;k++){
   const u=p.x+dx*k/8,v=p.z+dz*k/8,y=floorY(u,v)
   if(!inBounds(u,v,.132)||Math.abs(y-h)>.098*Math.sqrt(dd))return false
   h=y
  }
  return true
 }
 function choose(p,heading,night){
  if(p.z<-4.2)flow=1
  if(p.z>4.5)flow=-1
  // Investigate the verge every few stops. Keep returning towards the
  // winding path so the animal remains easy to find in the overhead view.
  const explore=visits%3===1
  const z0=p.z+flow*range(1.7,3.2)
  const x0=trail(z0)+(explore?(Math.random()<.5?-1:1)*range(1.4,2.5):range(-.58,.58))
  let best=Infinity
  goal=null
  for(let i=0;i<48;i++){
   const angle=i*2.4+heading,d=range(1.1,3.9)
   const x=i?p.x+d*Math.cos(angle):x0,z=i?p.z+d*Math.sin(angle):z0
   if(Math.hypot(x-p.x,z-p.z)>4.3||!clear(p,x,z))continue
   const back=previous&&Math.hypot(x-previous.x,z-previous.z)<1.3?2:0
   const score=back+Math.hypot(x-x0,z-z0)+.34*(1-Math.cos(Math.atan2(z-p.z,x-p.x)-heading))
   if(score<best){best=score;goal={x,z}}
  }
  if(!goal){mode='look';flow*=-1;remaining=1.9;return}
  previous={x:p.x,z:p.z}
  mode='walk';remaining=10;stuck=0
  pace=range(.72,1.04)*(1-.24*night)
 }
 function tick(dt,p,heading,moving,manual,night){
  if(manual)takeover()
  delay=Math.max(0,delay-dt)
  state.speed=0
  if(!delay){
   remaining-=dt
   if(mode==='wait'||(mode!=='walk'&&remaining<=0))choose(p,heading,night)
   if(mode==='walk'){
    const dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz)
    state.angle=Math.atan2(dz,dx)
    stuck=moving<.06?stuck+dt:0
    if(d<.14||stuck>2||remaining<=0){
     mode=visits++%2===0?'sniff':'look'
     remaining=range(2.55,4.2)+night*1.7
    }else state.speed=Math.min(pace,d*2.35)
   }
  }
  const blend=1-Math.exp(-(manual?13:4.5)*dt)
  state.sniff+=((mode==='sniff'&&remaining>.48?1:0)-state.sniff)*blend
  state.scan+=((mode==='look'&&remaining>.48?1:0)-state.scan)*blend
  return state
 }
 reset()
 return {reset,tick,takeover}
}
