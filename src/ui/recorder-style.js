export const style=`
:host{all:initial;color:#294639;font:14px/1.5 system-ui,"Microsoft Yahei",sans-serif}
*{box-sizing:border-box}
dialog{padding:0;border:none;border-radius:22px;color:inherit;background:#f8f8f1;width:min(1140px,96vw);max-width:96vw;max-height:96dvh;box-shadow:0 20px 100px #142b2638}
dialog::backdrop{background:#12291fc2;backdrop-filter:blur(7px)}
main{display:grid;grid-template-columns:1fr 320px;height:min(800px,94dvh)}
section{display:flex;flex-direction:column;align-items:center;padding:20px 25px;gap:14px;min-height:0;min-width:0;background:#1e342c;color:#f5f6ea}
header,footer,.row{display:flex;gap:10px;align-items:center;width:100%}
header{justify-content:space-between}strong{font-size:16px;letter-spacing:.08em}
figure{position:relative;margin:0;width:100%;min-height:0;flex:auto;display:grid;place-items:center}
canvas{width:100%;height:100%;object-fit:contain;min-height:0;min-width:0;max-height:100%;position:absolute}
aside{overflow:auto;padding:20px 22px}
fieldset{padding:0;margin:0;border:0;display:grid;gap:12px}
label{display:grid;gap:4px;flex:1;min-width:0;font-size:12px}
button,a,select,input{font:inherit;color:inherit;accent-color:#9ab876;border:none;border-radius:9px}
input,select{padding:8px;width:100%;background:white;border:1px solid #dae1d8;font-size:14px}
button,a{background:#e5ebdf;padding:9px 12px;cursor:pointer;text-decoration:none;text-align:center}
button:hover,a:hover{filter:brightness(.92)}
button:disabled{opacity:.55}
aside header{margin-bottom:16px}
aside header button{padding:3px 10px;font-size:18px}
section select{background:#ffffff13;color:inherit;border:none;width:auto;max-width:180px;cursor:pointer}
section option{background:white;color:#294639}
#seek{outline-offset:2px;padding:0}
section button,section a{background:#ffffff18;color:white;white-space:nowrap}
#record,#takeDownload{background:#d4e8a5;color:#223d32;font-weight:600}
#stop{background:#a04938}
#status{font-size:13px;color:#dbe9c5;min-height:20px}
#time{font-variant-numeric:tabular-nums;white-space:nowrap}
small{opacity:.8}
[hidden]{display:none!important}
@media(max-width:740px){
 main{display:flex;flex-direction:column;height:95dvh}
 section{flex:none;height:54%;padding:10px;gap:6px}
 aside{padding:12px 16px}
 section select{max-width:120px;font-size:12px}
 #size,#status{font-size:11px}
 footer{flex-wrap:wrap}
 button,a{padding:7px 9px}
 header,footer{gap:5px}strong{font-size:14px}
}
`
