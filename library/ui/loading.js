// Shared by the gallery and the standalone Pages scene player.
export function loadingScreen(host,imageFor){
 const root=document.createElement('div')
 root.className='grove-loading'
 root.hidden=true
 root.innerHTML=`<style>
 .grove-loading:not([hidden]){position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 39%,#fffef9 20%,#faf7ed 78%,#f4f0df);z-index:50;color:#244635;text-align:center;--done:0%}
 #world .grove-loading{top:52px}@media(max-width:700px){#world .grove-loading{top:44px}}
 .grove-loading .gl-sheet{width:min(86%,440px);display:grid;justify-items:center}
 .grove-loading .gl-art{width:100%;height:min(38vh,248px);position:relative}
 .grove-loading img{width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply}
 .grove-loading i{position:absolute;left:var(--x);bottom:14%;width:5px;height:5px;border-radius:100%;background:#ffdc78;box-shadow:0 0 5px 2px #fff6b4,0 0 11px 4px #ffad4277;animation:gl-drift 4.8s var(--delay) ease-in-out infinite}
 @keyframes gl-drift{0%{transform:translate(0,0);opacity:0}35%,66%{opacity:1}100%{transform:translate(16px,-16vh);opacity:0}}
 .grove-loading .gl-label{font:600 clamp(21px,3vh,27px)/1.45 "Songti SC","Noto Serif CJK SC",serif;letter-spacing:.18em;padding-left:.18em}
 .grove-loading .gl-en{font:11px Georgia,serif;letter-spacing:.24em;text-transform:uppercase;margin:6px 0 21px;color:#826339}
 .grove-loading .gl-track{position:relative;width:77%;height:14px}
 .grove-loading .gl-track:before,.grove-loading .gl-ink{position:absolute;inset:3px 0;background:#dfdfc9;clip-path:polygon(0 39%,3% 20%,6% 28%,13% 13%,21% 22%,38% 6%,60% 19%,76% 0,94% 21%,100% 34%,98% 52%,100% 66%,82% 70%,65% 92%,41% 78%,17% 99%,5% 80%,0 67%,3% 57%);content:""}
 .grove-loading .gl-ink{width:var(--done);background:linear-gradient(90deg,#244634,#548559 66%,#bfaa52);transition:width .25s ease}
 .grove-loading .gl-sun{position:absolute;width:13px;height:13px;left:var(--done);top:0;transform:translateX(-50%);transition:left .25s ease;border-radius:50%;background:#ea9238;box-shadow:0 0 0 3px #fff9e5,0 0 0 4px #edb25b88,0 0 18px #ffca67}
 .grove-loading .gl-caption{width:77%;display:flex;justify-content:space-between;align-items:center;margin-top:10px;color:#566d54;font:13px/1.5 system-ui,sans-serif;letter-spacing:.08em}
 .grove-loading .gl-number{font:italic 16px Georgia,serif;font-variant-numeric:tabular-nums;color:#9b5925}
 .grove-loading button:not([hidden]){display:block;margin:14px auto 0;border:1px solid #819a75;border-radius:18px;color:#214a35;background:#fffdf3;padding:7px 22px;cursor:pointer}
 .grove-loading button[hidden]{display:none}
 @media(max-height:470px){.grove-loading .gl-art{height:30vh}.grove-loading .gl-en{margin:2px 0 10px}}
 @media(prefers-reduced-motion:reduce){.grove-loading i{display:none}.grove-loading .gl-track span{transition:none}}
 </style>
 <div class="gl-sheet"><div class="gl-art"><img alt="">
 ${[19,67,35,76,51,26,61,81].map((x,i)=>'<i style="--x:'+x+'%;--delay:-'+i*.63+'s"></i>').join('')}</div>
 <div class="gl-label"></div><div class="gl-en"></div>
 <div class="gl-track" role="progressbar" aria-label="场景加载" aria-valuemin="0" aria-valuemax="100"><span class="gl-ink"></span><span class="gl-sun"></span></div>
 <div class="gl-caption"><span role="status"></span><span class="gl-number"></span></div>
 <button type="button" hidden>重新加载</button></div>`
 host.append(root)
 const get=s=>root.querySelector(s),retry=get('button'),track=get('[role=progressbar]')
 let timer
 function update(n,text){
  root.style.setProperty('--done',n+'%')
  track.setAttribute('aria-valuenow',n)
  get('.gl-number').textContent=n+'%'
  if(text)get('[role=status]').textContent=text
 }
 function start(s){
  clearTimeout(timer)
  retry.hidden=true
  get('.gl-label').textContent=s.name
  get('.gl-en').textContent=s.en
  const src=imageFor(s.id)
  if(get('img').getAttribute('src')!==src)get('img').src=src
  root.hidden=false
  update(0,'准备画布')
 }
 return {start,update,
  finish(){
   update(100,'绘制完成')
   timer=setTimeout(()=>{root.hidden=true},200)
  },
  fail(again){
   clearTimeout(timer)
   root.hidden=false
   get('[role=status]').textContent='场景加载失败'
   retry.hidden=false
   retry.onclick=again
  }
 }
}
