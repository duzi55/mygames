const $=id=>document.getElementById(id)
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))
export const rangeFill=e=>e.style.setProperty('--fill',((e.value-e.min)/(e.max-e.min)*100)+'%')
for(const e of document.querySelectorAll('input[type=range]')){
 rangeFill(e);e.addEventListener('input',()=>rangeFill(e))
}
export function panel(show){
 $('panel').hidden=!show
 $('settings').setAttribute('aria-expanded',String(show))
}
const descriptions={
 '红枫':'横展的朱红枝冠','白桦':'白色树皮与橙叶','银杏':'金黄的扇形树冠','冷杉':'尖梢直立，枝层平展','落叶松':'金色稀疏针叶',
 '圆柏':'紧密的柱形树冠','栎树':'宽阔浑圆的树冠','山樱':'浅粉花簇','蓝杉':'蓝绿色针叶','云杉':'层叠的尖塔形树冠','黑松':'曲干与平展松枝'
}
let labelTimer
export function inspectTree(e,camera,identify){
 const label=$('species')
 const tree=identify({x:e.clientX*2/innerWidth-1,y:1-e.clientY*2/innerHeight},camera)
 if(!tree)return
 label.firstElementChild.textContent=tree
 label.lastElementChild.textContent=descriptions[tree]
 label.hidden=false
 label.style.left=clamp(e.clientX,94,innerWidth-94)+'px'
 label.style.top=clamp(e.clientY-25,86,innerHeight-45)+'px'
 clearTimeout(labelTimer)
 labelTimer=setTimeout(()=>{label.hidden=true},2900)
}

export function describeScene(canvas,view,{name,en,id},hint){
 document.body.classList.toggle('giants',!!view.immersive)
 document.body.classList.toggle('atGate',!!view.gate)
 document.body.classList.toggle('woodland',!!view.woodland)
 $('species').hidden=true
 $('focusHint').textContent=hint
 $('name').textContent=document.title=name
 $('sub').textContent=en.toUpperCase()
 const action=view.startFree?'。拖动环顾，用 WASD 或摇杆移动，Q、E 升降，按 F 切换自由视角和沿径漫步。':view.immersive?'。拖动环顾，滚轮或 W / S 沿径移动。':
  (view.gate?'。':'。拖云送风，松手停驻，按 C 召回云。')+'拖动画面旋转，滚轮缩放，按 Home 键复位。'
 canvas.setAttribute('aria-label',name+action)
 $('mode').value=id
}
