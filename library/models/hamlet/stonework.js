import {tint,rubble,roller,V} from './mason.js'
import {ROCK} from '../../../src/materials/house-paint.js'
import {elevations,ascent} from './terraces.js'

// Each terrace has a dry stone face, roughly staggered mortar joints and
// a thin platform. The sides run back into the slope, not down to sea level.
function terrace(m,q,extent,depth,r,opening){
 const half=q.a+.036
 const course=.225,count=Math.ceil(depth/course)
 const front=q.b+q.extra+extent
 m.at(q.x,q.y,q.z,Math.atan2(q.s,q.c),()=>{
  m.block(0,-depth*.5,(front+.15)*.5,half*2,depth,front-.15,0x917d65,ROCK)
  m.level(1,()=>{
   for(let row=0;row<count;row++){
    let x=-half
    const h=course*(row+.5)
    while(x<half-.044){
     const width=Math.min(half-x,r(.303,.726))
     const center=x+.5*width
     const ink=tint(rubble[Math.floor(r(0,rubble.length))],r(.772,1.081))
     m.block(center,-h,front+.024,width-.014,course*r(.876,1.01),r(.115,.193),ink,ROCK,.978)
     x+=width
    }
   }
  })
  for(let i=-1;i<=1;i+=2){
   m.block(i*(half-.066),-.5*depth,(front+.114)*.5,.316,depth+.099,front-.08,0xa18b70,ROCK)
   m.block(i*(half-.066),.028,(front+.114)*.5,.368,.111,front-.08,0xba9f7a,ROCK)
  }
  const n=Math.ceil(half*2/.561)
  for(let j=0;j<n;j++){
   const x=((j+.5)*2/n-1)*half
   const tall=opening&&Math.abs(x)<.984?.021:.129
   m.brick(x,tall*.303,front-.026,half*2/n-.008,tall,.388,tint(0xc2ac88,r(.884,1.14)),ROCK)
  }
 })
}

function flight(m,k,width,r){
 const [a,b]=ascent[k],[c,d]=ascent[k+1]
 const y=elevations[k],rise=elevations[k+1]-y
 const length=Math.hypot(c-a,d-b)
 const n=Math.ceil(rise/.193),run=length/n
 m.at(a,y,b,Math.atan2(c-a,d-b),()=>{
  for(let i=0;i<n;i++){
   const u=(i+.5)*run,top=(i+1)*rise/n-.008
   const w=width+r(-.048,.062)
   m.block(0,top-.304,u,w,.592,run+.048,0x968469,ROCK)
   const division=r(.226,.792)*w
   for(const [x,span] of [[(division-w)*.5,division],[division*.5,w-division]]){
    const ink=tint(0xc4ab82,r(.869,1.106))
    m.brick(x,top+.014,u-.026,span-.007,.096,run+.096,ink)
   }
   for(const s of [-1,1]){
    const rail=s*(w*.5+.08)
    m.block(rail,top-.203,u,.242,.916,run+.061,0x9d8667)
    m.brick(rail,top+.25,u,.284,.124,run+.062,tint(0xc1a47d,r(.864,1.104)))
   }
  }
 })
}
// Continue the same stair stone through the arch. Follow both turns
// with one centre line and bed each corner in the actual triangular soil.
function upperLane(m,{heightAt,lots},r){
 const first=ascent[10],bend=ascent[11],last=ascent[12]
 const tower=lots.find(q=>q.kind==='belfry')
 const foot=[tower.x+tower.s*(tower.b+.56),tower.z+tower.c*(tower.b+.56)]
 const centre=z=>{
  const [a,b]=z>bend[1]?[first,bend]:z>last[1]?[bend,last]:[last,foot]
  return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])
 }
 const top=(x,z,h)=>V(x,heightAt(x,z)+h,z)
 let back=first[1]+.14
 while(back>foot[1]-.26){
  const front=back-r(.278,.4)
  const a=centre(front),b=centre(back)
  const w=.94+.69*Math.min(1,Math.max(0,(7.9-front)/1.64))
  let u=-w+r(-.11,.087)
  while(u<w-.09){
   const v=Math.min(w,u+r(.376,.741))
   const h=r(.029,.059),ink=tint(rubble[Math.floor(r(0,rubble.length))],r(1.03,1.24))
   const course=[top(b+u,back,h),top(b+v,back,h),top(a+v,front,h),top(a+u,front,h)]
   m.face(course,ink,ROCK)
   m.strip(course,course.map(p=>V(p.x,p.y-.135,p.z)),tint(ink,.746),ROCK)
   u=v+r(.009,.019)
  }
  back=front-.012
 }
}

export function streets(m,ground,seed){
 const r=roller(seed+3101)
 for(const [i,e,h,door] of [[18,.087,1.88],[21,.096,2.679,true],[22,.066,3.64],[24,.044,2.71],
  [25,.113,1.69,true],[27,.073,1.23],[28,.134,3.03],[29,.165,1.197],[30,.186,1.63,true]]){
  terrace(m,ground.lots[i],e,h,r,door)
 }
 for(const i of [7,8,9])flight(m,i,1.692,r)
 if(ground.heightAt)upperLane(m,ground,r)
}
