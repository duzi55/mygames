// Zero-dependency local preview server for dist/ (supports HTTP Range for audio seeking).
import {createServer} from 'node:http'
import {existsSync,readFileSync,statSync} from 'node:fs'
import {extname,join,resolve} from 'node:path'

const root=resolve('dist')
if(!existsSync(join(root,'index.html'))){
 console.error('dist/index.html 不存在，请先运行 npm run build')
 process.exit(1)
}
const types={
 '.html':'text/html; charset=utf-8',
 '.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8',
 '.json':'application/json; charset=utf-8',
 '.webp':'image/webp',
 '.png':'image/png',
 '.jpg':'image/jpeg',
 '.svg':'image/svg+xml',
 '.woff':'font/woff',
 '.mp3':'audio/mpeg',
 '.txt':'text/plain; charset=utf-8'
}
const port=Number(process.env.PORT||4173)
const host=process.env.HOST||'127.0.0.1'
createServer((req,res)=>{
 const clean=decodeURIComponent((req.url||'/').split('?')[0])
 const rel=clean.replace(/^\/mygames(?=\/|$)/,'').replace(/^\/+/,'')||'index.html'
 const target=resolve(root,rel)
 if(!target.startsWith(root+'/')&&target!==root){res.writeHead(403);res.end('Forbidden');return}
 const file=existsSync(target)&&statSync(target).isDirectory()?join(target,'index.html'):target
 if(!existsSync(file)||!statSync(file).isFile()){res.writeHead(404);res.end('Not Found');return}
 const contentType=types[extname(file)]||'application/octet-stream'
 const data=readFileSync(file)
 const range=req.headers.range
 if(range){
  const match=/^bytes=(\d+)-(\d*)$/.exec(range)
  if(match){
   const start=Number(match[1])
   const end=match[2]?Math.min(Number(match[2]),data.length-1):data.length-1
   const chunk=data.subarray(start,end+1)
   res.writeHead(206,{
    'content-type':contentType,
    'accept-ranges':'bytes',
    'content-range':`bytes ${start}-${end}/${data.length}`,
    'content-length':chunk.length,
    'cache-control':'no-cache'
   })
   res.end(chunk)
   return
  }
 }
 res.writeHead(200,{
  'content-type':contentType,
  'accept-ranges':'bytes',
  'content-length':data.length,
  'cache-control':'no-cache'
 })
 res.end(data)
}).listen(port,host,()=>{
 console.log(`林间集本地预览: http://${host}:${port}/  (Pages 子路径模拟: http://${host}:${port}/mygames/)`)
})
