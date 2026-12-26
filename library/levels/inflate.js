import {inflateSync,strFromU8} from 'fflate'
import {bytes} from './decode.js'

// The build emits this call only for levels where compression pays off.
// No network or external decoder is needed in the single-file export.
export function unpack(level,images){
 const data=inflateSync(new Uint8Array(bytes(level)))
 const end=data.indexOf(0),record=JSON.parse(strFromU8(data.subarray(0,end)))
 const read=([lo,hi])=>data.slice(end+1+lo,end+1+hi).buffer
 for(const mesh of record.meshes||[]){
  for(const attr of Object.values(mesh.attributes))attr[2]=read(attr[2])
  if(mesh.index){
   const Type=[,Uint8Array,Uint16Array,,Uint32Array][mesh.index[0]]
   const indices=new Type(read(mesh.index[1]))
   for(let i=1;i<indices.length;i++)indices[i]+=indices[i-1]
   mesh.index[1]=indices.buffer
  }
 }
 for(const m of record.materials||[]){
  for(const tex of [m.map,...Object.values(m.uniforms||{})]){
   if(typeof tex?.url==='number')tex.url=images[tex.url]
  }
 }
 return record
}
