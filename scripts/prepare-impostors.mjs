// Immutable, relightable records. No camera, sun, scene or GPU required.
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {deflateRawSync} from 'node:zlib'
import {options} from './options.mjs'
import {loadCatalogue,prepareLevels,runPainter} from './prepare-levels.mjs'

const runtime=resolve('library/levels/impostors/prepared.js')
const painter=`
 import {createAsset} from './library/create.js'
 import {bakeImpostor} from './library/levels/impostors/bake.js'
 window.collect=async id=>{
  const source=await createAsset(id)
  try{
   const {pixels,...header}=bakeImpostor(source)
   let raw=''
   for(let i=0;i<pixels.length;i+=16384)raw+=String.fromCharCode(...pixels.subarray(i,i+16384))
   return {header,raw:btoa(raw)}
  }finally{source.dispose()}
 }`

let pending
export function prepareImpostors(){
 return pending??=compile().catch(error=>{pending=null;throw error})
}
async function compile(){
 const [{assets,byId,hasImpostor},{revision}]=await Promise.all([loadCatalogue(),prepareLevels()])
 const ids=assets.filter(hasImpostor).map(a=>a.id)
 const sources=['bake','views','raster'].map(k=>readFileSync('library/levels/impostors/'+k+'.js','utf8').replaceAll('\r\n','\n'))
 const version=id=>createHash('sha256').update(revision(byId[id])).update(sources.join('\n')).digest('hex').slice(0,16)
 const file=id=>resolve('node_modules/.cache/grove-impostors/'+version(id)+'/'+id+'.json')
 const missing=ids.filter(id=>!existsSync(file(id)))
 if(missing.length){
  const result=await build({...options,stdin:{resolveDir:process.cwd(),contents:painter}})
  await runPainter(result.outputFiles[0].text,async page=>{
   for(const id of missing){
    try{
     const {header,raw}=await page.evaluate(id=>window.collect(id),id)
     const packed=deflateRawSync(Buffer.from(raw,'base64')).toString('base64')
     const path=file(id),temp=path+'.'+process.pid+'.tmp'
     mkdirSync(dirname(path),{recursive:true})
     writeFileSync(temp,JSON.stringify({...header,packed}))
     renameSync(temp,path)
    }catch(error){throw Error('无法生成多角度贴图 '+id,{cause:error})}
   }
  })
  console.log('生成多角度植被贴图',missing.length,'件')
 }
 const metadata={}
 for(const id of ids){
  const {size,views,parts}=JSON.parse(readFileSync(file(id),'utf8'))
  metadata[id]={level:'impostor',views,tileSize:size,variants:parts.length,revision:version(id)}
 }
 return {ids,file,metadata}
}

// In offline files a scene in srcdoc shares the gallery's single copy.
// A standalone scene carries only the species it actually references.
export async function embedImpostors(html,only){
 const {ids,file}=await prepareImpostors()
 const bank=ids.filter(id=>!only||only.includes(id)).map(id=>
  '<script type="application/json" id="groveAtlas-'+id+'">'+readFileSync(file(id),'utf8').replaceAll('<','\\u003c')+'</script>')
 return html.replace('<head>',()=>'<head>'+bank.join(''))
}

export async function impostorPlugin({offline=false,only}={}){
 const bank=await prepareImpostors()
 const {file}=bank,ids=bank.ids.filter(id=>!only||only.includes(id))
 const loads=ids.map(id=>JSON.stringify(id)+':()=>import('+JSON.stringify(file(id))+').then(m=>m.default)')
 const contents=offline?`
  export const atlases={}
  for(const id of ${JSON.stringify(ids)}){
   const key='groveAtlas-'+id
   const source=document.getElementById(key)||window.frameElement?.ownerDocument.getElementById(key)
   if(!source)continue
   let record
   atlases[id]=()=>record??=JSON.parse(source.textContent)
  }`:'export const atlases={'+loads.join(',')+'}'
 return {name:'vegetation-impostors',setup(b){
  b.onLoad({filter:/[\\/]impostors[\\/]prepared\.js$/},args=>{
   if(args.path===runtime)return {contents,resolveDir:process.cwd()}
  })
 }}
}
