import {readFileSync} from 'node:fs'

export function renderComparisonHTML(appScript){
 return readFileSync('src/ui/compare.html','utf8').replace('<!--app-->',()=>appScript)
}

export function renderSceneHTML({preset='',season='',transparent=false,styleHref='',baseHref='',appScript=''}={}){
 const attrs=[]
 if(transparent)attrs.push('data-transparent')
 if(preset)attrs.push(`data-preset="${preset}"`)
 if(season)attrs.push(`data-season="${season}"`)
 const head=(baseHref?`<base href="${baseHref}">\n`:'')+(
  styleHref
   ?`<link rel="stylesheet" href="${styleHref}">`
   :`<style>\n${readFileSync('src/ui/scene.css','utf8')}\n</style>`
 )
 return readFileSync('src/ui/page.html','utf8')
  .replace('<!--style-->',()=>head)
  .replace('<body>',attrs.length?`<body ${attrs.join(' ')}>`:'<body>')
  .replace('<!--app-->',()=>appScript)
}
