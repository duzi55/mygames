// Compare actual rendered pixels, with the same camera, hour, wind and trees.
import {strict as assert} from 'node:assert'
import {existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import {routeDist} from './serve-dist.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({offline:true,viewport:{width:900,height:600}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
 const base='http://trees.invalid/'
 await routeDist(page,base)
 await page.goto(base+'scenes/trees.html')
 await page.locator('.grove-loading').waitFor({state:'hidden'})
 await page.evaluate(()=>{
  document.querySelector('#pause').click()
  const wind=document.querySelector('#wind')
  wind.value=0;wind.dispatchEvent(new Event('input'))
 })
 assert.equal(await page.locator('.orb').isVisible(),false)
 await page.locator('#weatherToggle').click()
 await page.locator('#editLight').click()
 async function sample(x,y){
  const field=await page.locator('.sun-field').boundingBox()
  const orb=await page.locator('.orb').boundingBox()
  await page.mouse.move(orb.x+orb.width/2,orb.y+orb.height/2)
  await page.mouse.down()
  await page.mouse.move(field.x+field.width*x,field.y+field.height*y)
  await page.mouse.up()
  await page.mouse.move(1,1)
  assert.equal(await page.locator('#time').textContent(),'09:00')
  const png=await page.screenshot({style:'.interface{visibility:hidden}'})
  return page.evaluate(async src=>{
   const im=new Image();im.src=src;await im.decode()
   const el=document.createElement('canvas');el.width=900;el.height=600
   const ctx=el.getContext('2d')
   ctx.drawImage(im,0,0)
   const pixels=ctx.getImageData(0,0,900,600).data
   function mean(x1,x2,y1,y2,leaf=true){
    let sum=0,n=0
    for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++){
     const i=(y*900+x)*4
     const l=(pixels[i]+pixels[i+1]+pixels[i+2])/3
     if(leaf&&l>220)continue
     sum+=l;n++
    }
    return sum/n
   }
   return {birch:mean(201,273,149,335)-mean(303,368,149,335),
    pine:mean(508,595,224,445)-mean(636,711,224,445),
    trunk:mean(288,291,435,495)-mean(294,297,435,495),
    ground:mean(92,121,512,540,false)-mean(779,808,512,540,false),
    foliage:mean(212,361,157,320)}
  },'data:image/png;base64,'+png.toString('base64'))
 }
 const left=await sample(.1,.5),right=await sample(.9,.5)
 const back=await sample(.5,.08),front=await sample(.5,.92)
 const top=await sample(.5,.5)
 console.table({left,right,front,back,top})
 for(const k of ['birch','pine','trunk','ground'])assert.ok(left[k]>1&&right[k]<-1,k+' did not switch sides')
 assert.ok(front.foliage>back.foliage+30)
 assert.ok(Math.abs(top.ground)<2)
 await page.locator('#finishLight').click()
 assert.equal(await page.locator('.orb').isVisible(),false)
 assert.equal(await page.locator('.sun-field.manual').count(),1)
 await page.locator('#weatherToggle').click()
 await page.locator('#editLight').click()
 await page.mouse.move(1,1)
 await page.locator('.reset-light').click()
 assert.equal(await page.locator('.sun-field.manual').count(),0)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
