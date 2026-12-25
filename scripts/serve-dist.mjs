import {existsSync,readFileSync,statSync} from 'node:fs'
import {extname} from 'node:path'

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

export function routeDist(page,base){
 return page.route(base+'**',route=>{
  const url=route.request().url()
  const rel=url.slice(base.length).split('?')[0]||'index.html'
  const file='dist/'+rel
  if(rel.includes('..')||!existsSync(file))return route.abort()
  const contentType=types[extname(file)]||'application/octet-stream'
  const range=route.request().headers().range
  if(range){
   const size=statSync(file).size
   const match=/^bytes=(\d+)-(\d*)$/.exec(range)
   if(match){
    const start=Number(match[1])
    const end=match[2]?Math.min(Number(match[2]),size-1):size-1
    const body=readFileSync(file).subarray(start,end+1)
    return route.fulfill({
     status:206,
     contentType,
     headers:{
      'accept-ranges':'bytes',
      'content-range':`bytes ${start}-${end}/${size}`,
      'content-length':String(body.length)
     },
     body
    })
   }
  }
  return route.fulfill({path:file,contentType,headers:{'accept-ranges':'bytes'}})
 })
}
