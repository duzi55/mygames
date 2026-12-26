// A native cursor keeps up with the mouse even on a slow canvas. The light
// outer stroke works at night, the dark centre on paper and snow.
const pointer=(path,x,y,fallback)=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><path fill="#15382f" stroke="#fffef7" stroke-width="2.5" stroke-linejoin="round" d="'+path+'"/></svg>'
 return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'") '+x+' '+y+', '+fallback
}
export function viewCursor(canvas){
 canvas.style.setProperty('--aim',pointer('M3 2 23 14 14 16 10 25Z',3,2,'default'))
 canvas.style.setProperty('--drag',pointer('M14 1 20 8 16 8 16 12 20 12 20 8 27 14 20 20 20 16 16 16 16 20 20 20 14 27 8 20 12 20 12 16 8 16 8 20 1 14 8 8 8 12 12 12 12 8 8 8Z',14,14,'move'))
 canvas.style.setProperty('--focus',pointer('M12 1H16V12H27V16H16V27H12V16H1V12H12Z',14,14,'crosshair'))
}
