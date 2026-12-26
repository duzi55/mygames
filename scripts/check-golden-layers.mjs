// Numeric checks on the same built-in generators as the gallery. Keep
// scene inspection out of the production bundle and out of the live DOM.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {levelPlugin} from './prepare-levels.mjs'
import {impostorPlugin} from './prepare-impostors.mjs'
import {options} from './options.mjs'

async function inspect({scene,field,startCamera,trail,ground,sown,blocked,camera,Raycaster,Vector3}){
 const {animate,sky,prepare}=field(null,()=>{})
 // Resolve exactly the opening shot. Loading a panel after the first
 // draw should not turn a foreground oak into a different tree.
 const opening=camera.clone()
 startCamera(opening)
 await prepare(opening)
 function canopy(){
  const draws=[]
  scene.traverseVisible(o=>{
   if(o.userData.level==='impostor'||/^(tree\.|plant\.hedgerow)/.test(o.name)&&o.name.includes(' / ')){
    const opacity=o.userData.level==='impostor'?o.children[0].material.uniforms.plantOpacity.value:o.children[0].userData.plantOpacity
    draws.push([o.userData.level||o.name,o.position.x,o.position.z,opacity])
   }
  })
  return draws
 }
 const initial=canopy()
 if(!initial.some(([id,,z,w])=>id==='tree.oak / 2'&&z>106&&w===1)||
    !initial.some(([id,,,w])=>id==='impostor'&&w===1))throw Error('Missing opening tiers')
 for(let i=0;i<30;i++)animate(0,opening)
 if(JSON.stringify(canopy())!==JSON.stringify(initial))throw Error('Opening plants changed at rest')
 function frame(x,z,yaw=.08,pitch=-.22){
  camera.rotation.set(pitch,yaw,0,'YXZ')
  camera.position.set(x,ground(x,z)+1.68,z)
  camera.updateMatrixWorld()
  animate(0,camera)
 }
 // Test the actual instance attributes. Identical vertex counts alone
 // would not catch a plant rotating to face the viewer or being re-seeded.
 let maxRootError=0,maxOuterError=0,roadMap,windows,maxReducedPixels=0
 function sample(){
  const hashes=[]
  let ears=0,folds=0,mid=0,far=0,reduced=0,banks=0
  scene.traverseVisible(m=>{
   if(!m.isMesh)return
   if(m.name==='手绘地表'){
    roadMap=m.material.uniforms.soilInk.value.image
    windows=m.material.uniforms.trailWindows.value
   }
   const {attributes,instanceCount:n}=m.geometry
   if(m.name==='林下草丛与蕨叶'){
    banks++
    const {array,stride}=attributes.anchor.data
    if(n<1||n*stride>array.length)throw Error('Invalid verge batch '+n)
    let h=2166136261
    for(const v of new Uint32Array(array.buffer,array.byteOffset,stride*n))h=Math.imul(h^v,16777619)
    hashes.push(h)
   }
   if(m.name==='连绵麦丛'){
    const {anchor,plot}=attributes
    const simple=m.geometry.index.count===18
    if(simple)reduced+=n
    const {array,stride}=anchor.data
    let h=2166136261
    for(const v of new Uint32Array(array.buffer,array.byteOffset,stride*n))h=Math.imul(h^v,16777619)
    hashes.push(h)
    for(let i=0;i<n;i++){
     const x=anchor.getX(i),y=anchor.getY(i),z=anchor.getZ(i)
     const d=Math.hypot(x-camera.position.x,y-camera.position.y,z-camera.position.z)
     if(simple){
      const size=Math.sqrt(anchor.getW(i)*Math.hypot(plot.getX(i),plot.getY(i)))
      const px=m.material.uniforms.focal.value*Math.min(size,1.42)/d
      maxReducedPixels=Math.max(maxReducedPixels,px)
     }
     if(d>=16&&d<=40)mid++
     if(d>40)far++
     if(Math.abs(x)>64||Math.abs(z-48)>96){
      maxOuterError=Math.max(maxOuterError,Math.abs(y-sky.outerFloor(x,z)))
     }
    }
   }
   if(!attributes.growth||!attributes.root||!attributes.paint||!n)return
   const root=attributes.root.array,growth=attributes.growth.array
   let hash=2166136261
   for(const a of [root,growth]){
    for(const v of new Uint32Array(a.buffer,a.byteOffset,4*n))hash=Math.imul(hash^v,16777619)
   }
   hashes.push(hash)
   for(let i=0;i<n*4;i+=4){
    const x=root[i],y=root[i+1],z=root[i+2]
    const d=Math.hypot(x-camera.position.x,y-camera.position.y,z-camera.position.z)
    maxRootError=Math.max(maxRootError,Math.abs(y+.042-ground(x,z)))
    if(growth[i+3]>1)folds++
    else if(d<6&&m.name==='有穗麦秆')ears++
   }
  })
  return {key:hashes.sort().join(),ears,folds,mid,far,reduced,banks}
 }
 // A single seek from the hilltop to the first hedge must not enlarge
 // a remote panel across the foreground for the next 20 frames.
 frame(trail(72),72,.12,-.09)
 const landing=canopy().filter(([id])=>/^plant[.]hedgerow \/ [12]$/.test(id))
 const landed=Math.max(0,...landing.map(row=>row[3]))
 if(landed<.99)throw Error('No opaque three-dimensional hedge after lane seek: '+landed)
 const samples=[]
 for(const z of [110,92,77,65,53,45,37]){
  const x=trail(z)
  frame(x,z)
  const before=sample()
  frame(x,z)
  const still=sample()
  frame(x,z+.081,.51)
  frame(x,z)
  const returned=sample()
  // Spend more than the cache lifetime across town, then come back.
  for(let j=0;j<14;j++)frame(33,15+j*.33,j*.088)
  frame(x,z)
  const after=sample()
  samples.push({z,ears:after.ears,folds:after.folds,mid:after.mid,far:after.far,reduced:after.reduced,banks:after.banks,
   stable:[still,returned,after].every(frame=>frame.key===before.key)})
 }
 // Where the two western drainage cuts meet, no elevated sheet
 // should come to the surface in the open row of individual stems.
 let covered=0,minCover=1
 scene.traverse(o=>{
  if(o.name!=='连片穗层')return
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i)
   if(x< -54||x> -22||z<43||z>78||p.getY(i)-ground(x,z)<.08)continue
   minCover=Math.min(minCover,sown(x-.55,z),sown(x+.55,z),sown(x,z-.55),sown(x,z+.55))
   covered++
  }
 })
 // Independent ray cuts through all four sectors of the expanding
 // outer ring. Test the visible triangles, not the source elevation.
 const fieldMesh=scene.getObjectByName('地平线田畴')
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
 let cuts=0
 for(const [x,z] of [[-114.18,83.26],[94.12,49.65],[15.52,179.47],[-10.86,-116.94]]){
  const yaw=Math.atan2(-x,48-z)
  frame(0,48,yaw,0)
  for(let i=0;i<8;i++){
   const u=x+i*1.531,v=z-i*1.827
   ray.ray.origin.set(u,100,v)
   const hit=ray.intersectObject(fieldMesh,false)[0]
   if(!hit)throw Error('Missing ground at '+u+', '+v)
   maxOuterError=Math.max(maxOuterError,Math.abs(hit.point.y-sky.outerFloor(u,v)))
   cuts++
  }
 }
 for(let i=0;i<=5423;i++){
  const z=Math.max(3.55,112-i*.02),x=trail(z),y=ground(x,z)
  if(!Number.isFinite(y)||blocked(x,z,y+1.655))throw Error('Lane obstructed at '+x+', '+z)
 }
 // The two pages overlapping at each atlas seam must paint the
 // same patch. Ignore gutters and sub-pixel canvas rounding.
 const ctx=roadMap.getContext('2d'),w=roadMap.width/3,h=roadMap.height/4
 let maxSeam=0
 if(windows.length!==24||w!==h)throw Error('Unexpected trail atlas')
 for(let j=0;j<windows.length/2-1;j++){
  const offset=Math.round((windows[2*j+2]-windows[2*j])*w)
  const count=w-Math.abs(offset)-40
  if(count<24)throw Error('Trail windows do not overlap at '+j)
  const strip=(page,x,y)=>ctx.getImageData((page%3)*w+x+20,(Math.floor(page/3)+y)*h-6,count,12).data
  const a=strip(j,Math.max(0,offset),61/64)
  const b=strip(j+1,Math.max(0,-offset),3/64)
  let diff=0
  for(let i=0;i<a.length;i++)diff+=Math.abs(a[i]-b[i])
  maxSeam=Math.max(maxSeam,diff/a.length)
 }
 // The staircase has the highest-priority near trees. Allow the
 // shared tree module to load and its distance transition to finish.
 let detailed=false
 for(let j=0;j<32&&!detailed;j++){
  frame(5.66,18.89,-.811,.199)
  if(j%4===0)await new Promise(resolve=>setTimeout(resolve,10))
  scene.traverseVisible(m=>{
   if(m.name.startsWith('tree.')&&m.name.endsWith(' / 2'))detailed=true
  })
 }
 // Walk to the same oak, not a different copy of its recipe. A change
 // of view must not insert the simplified tree between card and model.
 const distance=o=>Math.hypot(o.position.x+9.54,o.position.z-16.12)
 const trees=[]
 scene.traverse(o=>{if(o.name==='tree.oak / 0')trees.push(o)})
 const base=trees.sort((a,b)=>distance(a)-distance(b))[0],track=base.parent
 if(distance(base)>.8)throw Error('Missing slope oak')
 const {x,z}=base.position
 function approach(d){
  const pitch=Math.atan2(ground(x,z)+.41-ground(x,z+d),d)
  frame(x,z+d,0,pitch)
 }
 // A fixed strip of pasture remains in the centre of both frusta.
 const plants=new Map()
 function rootCheck(){
  let coarse=0,fine=0
  scene.traverseVisible(o=>{
   if(o.name!=='山坡草丛')return
   const {anchor}=o.geometry.attributes
   const simple=o.geometry.index.count===18
   for(let i=0;i<o.geometry.instanceCount;i++){
    const x=anchor.getX(i),y=anchor.getY(i),z=anchor.getZ(i)
    if(x< -13||x> -7||z<19||z>23)continue
    if(Math.abs(ground(x,z)-y)>.0001)throw Error('Pasture root above the bank')
    const key=x+'/'+z
    if(simple){plants.set(key,anchor.getW(i));coarse++}
    else if(plants.get(key)===anchor.getW(i))fine++
   }
  })
  return {coarse,fine}
 }
 for(let j=0;j<80;j++){
  approach(92)
  if(j%6===0)await new Promise(r=>setTimeout(r,6))
 }
 const distant=rootCheck()
 const overlap=[0,0]
 let last,worst=0,least=1
 function read(d){
  const sizes=[0,0,0,0]
  for(const child of track.children){
   if(!child.visible||!child.position.equals(base.position))continue
   if(child.userData.level==='impostor')sizes[0]=child.children[0].material.uniforms.plantOpacity.value
   else if(child.name.startsWith('tree.oak / '))sizes[1+Number(child.name.at(-1))]=child.children[0].userData.plantOpacity
  }
  if(sizes[1]>.001)throw Error('Unexpected fallback on the approach at '+d)
  if(sizes[0]&&sizes[2])overlap[0]++
  if(sizes[2]&&sizes[3])overlap[1]++
  if(last)worst=Math.max(worst,...sizes.map((v,i)=>Math.abs(last[i]-v)))
  least=Math.min(least,Math.max(...sizes))
  if(base.children.some(m=>m.userData.shadowSource))throw Error('View-dependent shadow shape')
  last=sizes
 }
 read(92)
 if(last[0]<.999)throw Error('No ready multi-view atlas')
 let close
 for(let i=1;i<=440;i++){
  const d=92-i*.2
  approach(d);read(d)
  if(i===400)close=rootCheck()
  if(i%13===0)await new Promise(r=>setTimeout(r,0))
 }
 if(last[3]<.999)throw Error('Full oak missing on arrival')
 for(let i=1;i<=440;i++){
  const d=4+i*.2
  approach(d);read(d)
 }
 if(last[0]<.999)throw Error('No far atlas on return')
 return {landed,covered,minCover,opening:initial.length,samples,zoom:windows[1],maxRootError,maxOuterError,cuts,maxSeam,detailed,maxReducedPixels,
  bank:{distant,close,overlap,worst,least}}
}

// Simulate a slow atlas on a cold cache and a second scene taking over.
// Both use the real catalogue and readers, with no production test hooks.
async function delayed({Group,camera,atlases,fieldVegetation,canopies,disposeObject}){
 const id='tree.oak',resume=atlases[id],parent=new Group()
 const row={id,x:0,z:0,scale:3.7/canopies[id].size[1]}
 const plant=notify=>fieldVegetation([row],()=>0,notify,canopies,{impostors:true})
 const eye=camera.clone()
 eye.position.set(0,2,105)
 eye.updateMatrixWorld()
 let deliver,refresh
 const network=new Promise(resolve=>{deliver=resolve})
 const notified=new Promise(resolve=>{refresh=resolve})
 atlases[id]=()=>network.then(resume)
 try{
  const walk=plant(refresh)
  parent.add(walk.root)
  await walk.prepare(eye)
  const tree=walk.root.getObjectByName(id+' / 0')
  if(!tree.visible||tree.children[0].userData.plantOpacity!==1)throw Error('Empty opening while offline')
  deliver()
  if(!await Promise.race([notified.then(()=>true),new Promise(resolve=>setTimeout(resolve,1500))]))throw Error('No late redraw')
  let overlap=0,prior=0
  for(let step=0;step<30;step++){
   walk.update(eye)
   const card=walk.root.children.find(o=>o.userData.level==='impostor')
   const fade=card?.visible?card.children[0].material.uniforms.plantOpacity.value:0
   if(fade&&tree.visible)overlap++
   if(fade<prior||fade-prior>.12||(!tree.visible&&fade<.99))throw Error('Abrupt late handoff')
   prior=fade
  }
  if(overlap<8||prior!==1||tree.visible)throw Error('Missing late atlas')
  // Jump directly from this atlas to its trunk before either detail
  // reader has resolved. The original proxy must cover the first frame.
  eye.position.z=3
  walk.update(eye)
  if(!tree.visible||tree.children[0].userData.plantOpacity!==1||
    walk.root.children.some(o=>o.userData.level==='impostor'&&o.visible))
   throw Error('Magnified atlas after direct seek without nearby geometry')
  eye.position.z=105
  // Cancelling a second opening should never install into a retired root.
  const retired=plant()
  parent.add(retired.root)
  const count=retired.root.children.length
  await retired.prepare(eye,()=>false)
  if(retired.root.children.length!==count)throw Error('Retired scene installed atlas')
  return overlap
 }finally{
  atlases[id]=resume
  disposeObject(parent)
 }
}

const species=['tree.oak','tree.apple','tree.juniper']
const plugins=[await levelPlugin({only:species}),await impostorPlugin({only:[...species,'plant.hedgerow']})]
const bundle=await build({...options,plugins,stdin:{resolveDir:process.cwd(),contents:`
 import {Group,PerspectiveCamera,Raycaster,Vector3} from 'three'
 import {atlases} from './library/levels/impostors/prepared.js'
 import {disposeObject} from './src/core/resources.js'
 import {fieldVegetation} from './src/environment/vegetation.js'
 import canopies from './src/scenes/golden-field/canopies.json'
 import {scene} from './src/materials/batches.js'
 import {sown} from './src/scenes/golden-field/landscape.js'
 import {build as field,startCamera,trail,floorY as ground,view} from './src/scenes/golden-field/index.js'
 const camera=new PerspectiveCamera(62,804/485,.03,view.far)
 window.inspectDelay=()=> (${delayed})({Group,camera,atlases,fieldVegetation,canopies,disposeObject})
 window.inspectField=()=> (${inspect})({scene,field,startCamera,trail,ground,sown,blocked:view.flight.blocked,camera,Raycaster,Vector3})
`}})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({viewport:{width:804,height:485},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 console.log('Late atlas overlap and cancelled start passed',await page.evaluate(()=>window.inspectDelay()))
 const result=await page.evaluate(()=>window.inspectField())
 console.log('Raised wheat underpainting at the swale',result.covered,result.minCover)
 assert(result.covered>200&&result.minCover>.4)
 console.log('Direct seek to first hedge',result.landed)
 console.log('Stable opening plant tiers',result.opening)
 console.table(result.samples)
 assert.deepEqual(errors,[])
 assert(result.samples.every(s=>s.stable&&s.ears>20&&s.folds>50&&s.mid>0&&s.far>0&&s.banks>0&&s.banks<=4))
 assert(result.maxRootError<.0001)
 assert(result.maxReducedPixels>0&&result.maxReducedPixels<13)
 assert(result.cuts===32&&result.maxOuterError<.0001)
 console.log('Trail sampling scale',result.zoom,'max seam error',result.maxSeam)
 assert(result.zoom>1.5&&result.maxSeam<.5)
 assert(result.detailed)
 console.log('Hill round trip',result.bank)
 const {distant,close,overlap,worst,least}=result.bank
 assert(distant.coarse>20&&close.fine===distant.coarse)
 assert(overlap.every(n=>n>5)&&worst<.12&&least>.78)
 console.log('Largest projected tuft on reduced mesh',result.maxReducedPixels,'px')
 console.log('Stable wheat, terrain, open route, path joins and full trees passed',result.maxRootError,result.maxOuterError,result.maxSeam)
}finally{await browser.close()}
