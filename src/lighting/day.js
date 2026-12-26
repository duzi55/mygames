import {sunHandle} from './solar.js'
import {clock} from '../environment/wind.js'
import * as T from 'three'
import {light,setHour,setNorth} from './light.js'
import {scene,sin,cos,TAU} from '../materials/batches.js'
const $=id=>document.getElementById(id)

export function sundial(request){
 const slider=$('hour'),toggle=$('cycle')
 let hour=9,auto=false,active=false
 const solar=sunHandle(document.querySelector('.interface'),request)
 const trigger=$('weatherToggle'),panel=$('weatherPanel'),finish=$('finishLight')
 solar.field.id='sceneSun'
 function menu(open){
  panel.hidden=!open
  trigger.setAttribute('aria-expanded',String(open))
 }
 function edit(open){
  menu(false)
  solar.field.hidden=!open
  finish.hidden=!open
  trigger.hidden=open
 }
 trigger.onclick=()=>menu(panel.hidden)
 $('editLight').onclick=()=>{
  edit(true)
  solar.field.querySelector('.orb').focus({preventScroll:true})
 }
 finish.onclick=()=>{edit(false);trigger.focus()}
 document.addEventListener('pointerdown',e=>{
  if(!panel.hidden&&!$('atmosphere').contains(e.target))menu(false)
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(!panel.hidden||!finish.hidden)){
   e.preventDefault()
   e.stopPropagation()
   edit(false)
   trigger.focus()
  }
 },true)
 function paint(){
  setHour(hour)
  const minutes=Math.floor(hour*60+1e-7)%1440
  const text=[Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':')
  $('time').textContent=text
  slider.value=minutes
  slider.setAttribute('aria-valuetext',text)
  $('sun').style.display=hour>=6&&hour<18?'':'none'
  $('moon').style.display=hour>=6&&hour<18?'none':''
 }
 function play(value){
  auto=value
  toggle.setAttribute('aria-pressed',String(value))
  toggle.title=value?'停在当前时间':'自动昼夜 · 180 秒一天'
  toggle.setAttribute('aria-label',toggle.title)
  toggle.querySelector('path').setAttribute('d',value?'M9 7v10M15 7v10':'M9 7l8 5-8 5Z')
  request()
 }
 slider.oninput=()=>{hour=+slider.value/60;play(false);paint()}
 toggle.onclick=()=>play(!auto)
 paint()
 return {
  attach(view,floorY){
   setNorth(view.north)
   active=view.daylight!==false;light.enabledForest.value=active?1:0
   $('day').hidden=!active
   $('clockLabel').hidden=!active
   $('windLabel').hidden=active
   $('editLight').hidden=!active
   trigger.title=active?'时间、风力和打光':'风力'
   edit(false)
   if(active)paint()
   if(view.woodland)fireflies(floorY)
  },
  close:()=>edit(false),
  sync:solar.sync,
  get dragging(){return solar.dragging},
  tick(dt){
   if(active&&auto&&dt>0){hour=(hour+dt*24/180)%24;paint()}
  }
 }
}
function fireflies(floorY){
 const pos=[],phase=[]
 for(let i=0;i<128;i++){
  const a=i*2.4,d=Math.sqrt((i+.4)/128)
  const x=11*d*cos(a),z=8*d*sin(a)
  pos.push(x,floorY(x,z)+.48+.68*(1+cos(i*3.6)),z)
  phase.push(i*TAU*.33+i*.14)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('phase',new T.Float32BufferAttribute(phase,1))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{sky:light.sky,seconds:clock},
  vertexShader:`
  uniform vec3 sky;uniform float seconds;attribute float phase;varying float glow;
  void main(){
   float t=seconds*.65+phase;
   vec3 p=position+vec3(.34*cos(t*.74),.28*sin(1.3*t),.39*sin(t*.64));
   vec4 q=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*q;
   gl_PointSize=clamp(77./gl_Position.w,7.,48.);
   if(projectionMatrix[2].w==0.)gl_PointSize=17.;
   glow=sky.z*(.45+.55*sin(t*2.7+phase));
  }`,
  fragmentShader:`varying float glow;
  void main(){
   float r=length(gl_PointCoord-.5);
   gl_FragColor=vec4(1.,.92,.44,glow*(exp(-19.*r*r)*.42+1.-smoothstep(.04,.11,r)));
   #include <colorspace_fragment>
  }`})
 const sparks=new T.Points(g,mat)
 sparks.frustumCulled=false
 scene.add(sparks)
}
