import {light,setSunDirection} from '../presets/风格化的树/light.js'

// Top view of a light hemisphere. The centre is the zenith, the outer edge
// is grazing light. Convert between screen azimuth and world azimuth so
// orbiting the camera never rotates a light that the user has placed.
const rad=Math.PI/180
const limit=85
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
const labels=['前方','右前方','右侧','右后方','后方','左后方','左侧','左前方']
export function sunHandle(parent,request,compact=false){
 if(!document.getElementById('solar-style')){
  const style=document.createElement('style')
  style.id='solar-style'
  style.textContent=`
   .sun-field{position:fixed;inset:clamp(96px,14vh,132px) 6% clamp(90px,14vh,136px);pointer-events:none;z-index:2;user-select:none}
   .sun-field.compact{position:absolute;inset:39px 32px 62px}
   .sun-field[hidden],.walking .sun-field,.following .sun-field{display:none}
   .sun-field .orb{pointer-events:auto;touch-action:none;position:absolute;transform:translate(-50%,-50%);padding:0;background:none;border:0;width:48px;height:48px;display:block;cursor:grab;filter:drop-shadow(0 0 6px #ffc74699);box-shadow:none}
   .sun-field .orb svg{width:100%;height:100%;transform:none}
   .sun-field .orb:active{cursor:grabbing}
   .sun-field .guide{position:absolute;inset:0;opacity:0;transition:opacity .16s}
   .sun-field.dragging .guide,.sun-field:focus-within .orb:focus-visible + .guide{opacity:1}
   .sun-field .guide svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;stroke:#cb8534;stroke-dasharray:3 6;stroke-width:1.3;filter:drop-shadow(0 0 1px white)}
   .sun-field .guide span,.sun-field output,.sun-field .sun-note{position:absolute;white-space:nowrap;font:12px/1.4 system-ui,sans-serif;letter-spacing:.05em;border-radius:16px;padding:3px 8px;transform:translate(-50%,-50%);background:#fffdf1e6;color:#86552d}
   .sun-field output{left:50%;top:-20px;display:none}
   .sun-field.dragging output,.sun-field .orb:focus-visible ~ output,.sun-field .orb:hover ~ output{display:block}
   .sun-field .sun-note{pointer-events:none;left:50%;top:110%;font-size:11px;background:#fffdf3d9;color:#815736}
   .sun-field.dragging .sun-note,.sun-field.manual .sun-note{display:none}
   .sun-field .reset-light{position:absolute;top:-20px;left:50%;transform:translate(-50%,-50%);display:none;pointer-events:auto;white-space:nowrap;padding:4px 11px;color:#76502d;background:#fffdf2de;border:1px solid #cea05a52;border-radius:16px;font:12px/1.4 system-ui,sans-serif}
   .sun-field.manual:not(.dragging):not(:has(.orb:hover)):not(:has(.orb:focus-visible)) .reset-light{display:block}
   @media(max-width:720px){.sun-field{inset:128px 30px 150px}.sun-field.compact{inset:48px 29px 58px}.sun-field .orb{width:42px;height:42px}}
   @media(max-height:540px){.sun-field:not(.compact){inset:75px 42px 74px}}
  `
  document.head.append(style)
 }
 const field=document.createElement('div')
 field.className='sun-field'+(compact?' compact':'')
 field.innerHTML=`<button type="button" class="orb" title="拖动太阳打光 · 靠近中心升高，向外降低 · 双击复位" aria-label="拖动太阳打光，方向键调整，双击复位">
<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
  <circle cx="24" cy="24" r="18" fill="#ffdb77" opacity=".19"/>
  <path fill="#f9a137" d="M11 22q1-11 13-11 11 .2 13 11 1 10-9 14-9 3-15-5-3-4-2-9"/>
  <path fill="#ee772d" d="M11 25q10 2 26-1-2 13-14 13-10-1-12-12"/>
  <path fill="#ffcf60" d="M12 20q5-12 17-8l-7 1 4 1-8 2 6 .4zM17 27l18-3-8 3 4 .4-10 2z"/>
  <path d="M24 3v4m0 34v4M3 24h4m34 0h4M9 9l3 3m24 24 3 3M9 39l3-3m24-24 3-3" stroke="#eaaa45" stroke-width="1.7" stroke-linecap="round"/>
 </svg>  <span class="sun-note">拖动打光</span></button>
  <div class="guide" aria-hidden="true">
   <svg fill="none"><ellipse cx="50%" cy="50%" rx="50%" ry="50%"/><ellipse cx="50%" cy="50%" rx="30%" ry="30%" opacity=".65"/><line x1="50%" y1="50%" x2="50%" y2="50%"/></svg>
   <span style="left:50%;top:0">后</span><span style="left:50%;top:100%">前</span>
   <span style="left:50%;top:50%">顶光</span>
  </div>
  <output></output><button type="button" class="reset-light">${compact?'复位光照':'跟随时间'} ↺</button>`
 field.hidden=true
 parent.append(field)
 if(compact){
  const toggle=document.createElement('button')
  toggle.type='button'
  toggle.className='light-toggle'
  toggle.title='手动打光'
  function show(open){
   field.hidden=!open
   toggle.textContent=open?'完成':'打光'
   toggle.setAttribute('aria-pressed',String(open))
  }
  toggle.onclick=()=>show(field.hidden)
  parent.querySelector('.controls').append(toggle)
  show(false)
 }
 const orb=field.querySelector('.orb'),line=field.querySelector('line'),info=field.querySelector('output')
 let yaw=0,u=0,v=0,pointer=null,dx=0,dy=0
 function sync(angle=yaw){
  yaw=angle
  const beam=light.beam.value
  const azimuth=Math.atan2(beam.x,beam.z)-yaw
  const altitude=Math.asin(clamp(beam.y,0,1))/rad
  const distance=Math.pow(clamp((90-altitude)/limit,0,1),.4)
  const x=distance*Math.sin(azimuth),y=distance*Math.cos(azimuth)
  if(u===x&&v===y&&info.textContent)return
  u=x;v=y
  const left=(50+50*u)+'%',top=(50+50*v)+'%'
  orb.style.left=left;orb.style.top=top
  line.setAttribute('x2',left);line.setAttribute('y2',top)
  const bearing=labels[(Math.round(azimuth/(45*rad))%8+8)%8]
  info.textContent=(altitude>88?'顶光':bearing)+' · 高度 '+Math.round(altitude)+'°'
 }
 function place(x,y){
  const distance=Math.min(1,Math.hypot(x,y))
  const az=Math.atan2(x,y)+yaw
  const alt=(90-limit*Math.pow(distance,2.5))*rad
  setSunDirection({x:Math.sin(az)*Math.cos(alt),y:Math.sin(alt),z:Math.cos(az)*Math.cos(alt)})
  field.classList.add('manual')
  sync();request()
 }
 function reset(){
  setSunDirection()
  field.classList.remove('manual')
  sync();request()
 }
 orb.onpointerdown=e=>{
  if(e.button!==0||pointer!==null)return
  const bounds=orb.getBoundingClientRect()
  dx=e.clientX-bounds.left-bounds.width*.5
  dy=e.clientY-bounds.top-bounds.height*.5
  pointer=e.pointerId;orb.setPointerCapture(pointer)
  field.classList.add('dragging')
 }
 orb.onpointermove=e=>{
  if(e.pointerId!==pointer)return
  const b=field.getBoundingClientRect()
  place(2*(e.clientX-dx-b.left)/b.width-1,2*(e.clientY-dy-b.top)/b.height-1)
 }
 orb.onlostpointercapture=()=>{pointer=null;field.classList.remove('dragging');request()}
 orb.ondblclick=reset
 field.querySelector('.reset-light').onclick=reset
 orb.onkeydown=e=>{
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(d){e.preventDefault();e.stopPropagation();place(u+d[0]*.05,v+d[1]*.05)}
  if(e.key==='Home'){e.preventDefault();e.stopPropagation();reset()}
 }
 sync()
 return {field,sync,reset,get dragging(){return pointer!==null}}
}
