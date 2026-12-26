// Keep the tiny tree records independent of the large mesh decoder.
export function bytes(text){
 if(text instanceof ArrayBuffer)return text
 const data=atob(text),out=new Uint8Array(data.length)
 for(let i=0;i<data.length;i++)out[i]=data.charCodeAt(i)
 return out.buffer
}
