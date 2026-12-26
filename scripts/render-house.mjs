// One-shot local building render. Run in the repository root with Node 22+.
import {parseArgs} from 'node:util'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {options} from './options.mjs'

const fields=['seed','width','tall','depth','roofHeight']
const {values,positionals}=parseArgs({allowPositionals:true,options:{
 ...Object.fromEntries([...fields,'view','light','name'].map(key=>[key,{type:'string'}])),
 cutout:{type:'boolean'},help:{type:'boolean',short:'h'}
}})
if(values.help||positionals.length!==1){
 console.log(`node scripts/render-house.mjs <建筑编号或配方.json> [选项]
  house.farm | house.barn | house.belfry | house.chapel | house.gate | house.hilltown
  --seed N --width N --tall N --depth N --roofHeight N (仅 house.farm)
  --light right|left|front|back|top --cutout
  --view default|reference (reference 仅用于山城)
  --name 文件名  输出到 dist-offline/houses/，包含 PNG 和 JSON`)
 process.exit(values.help?0:1)
}
const [input]=positionals
const data=input.endsWith('.json')?JSON.parse(readFileSync(input,'utf8')):{id:input}
if(typeof data?.id!=='string'||!data.id.startsWith('house.'))throw Error('请使用 house.* 建筑编号或对应的 JSON 配方')
for(const key of ['params','render']){
 if(key in data&&(!data[key]||typeof data[key]!=='object'||Array.isArray(data[key])))throw Error('配方需要对象字段 '+key)
}
const name=values.name??data.id
if(!/^[\p{L}\d_-][\p{L}\d_.-]*$/u.test(name))throw Error('请填写不含路径的文件名')
data.params??={}
data.render??={}
for(const key of fields)if(values[key]!==undefined){
 if(!values[key].trim()||!Number.isFinite(Number(values[key])))throw Error('请填写有效数字 '+key)
 data.params[key]=Number(values[key])
}
for(const key of ['view','light','cutout'])if(values[key]!==undefined)data.render[key]=values[key]
const bundle=await build({...options,format:'iife',globalName:'housePreview',entryPoints:['presets/风格化的房屋/render.js']})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({offline:true})
 const errors=[]
 page.on('pageerror',error=>errors.push(error))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(Error(msg.text()))})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const {png,recipe,w,h}=await page.evaluate(data=>housePreview.render(data),data)
 if(errors.length)throw errors[0]
 const path='dist-offline/houses/'+name
 mkdirSync('dist-offline/houses',{recursive:true})
 writeFileSync(path+'.png',Buffer.from(png.split(',')[1],'base64'))
 writeFileSync(path+'.json',JSON.stringify(recipe,null,2)+'\n')
 console.log(path+'.png',w+' × '+h,'\n'+path+'.json',JSON.stringify(recipe))
}finally{await browser.close()}
