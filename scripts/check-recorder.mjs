import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {options} from './options.mjs'

const bundle=await build({...options,format:'esm',stdin:{resolveDir:process.cwd(),contents:`
 export {PerspectiveCamera,OrthographicCamera,Vector3,BufferAttribute,BufferGeometry} from 'three'
 export {changeRig,validTrack} from './src/camera/record-rig.js'
 export {seasonalPaint} from './src/scenes/shrine/shrine-seasons.js'
 export {sceneCapture} from './src/camera/capture.js'
 export {sampleTake,frameProgress} from './src/camera/take.js'
 export {captureLight,setSunDirection,setHour,light} from './src/lighting/light.js'
 export {readTake,legacyMatch} from './src/ui/record-file.js'
`}})
const {OrthographicCamera,changeRig,validTrack,seasonalPaint,BufferAttribute,BufferGeometry,PerspectiveCamera,Vector3,sceneCapture,sampleTake,frameProgress,captureLight,setSunDirection,setHour,light,readTake,legacyMatch}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const take={start:30,end:60,motion:'back',duration:14,hour:9,sun:'day'}
const sample=(c,t)=>sampleTake({...take,...c},t)
assert.deepEqual([0,.5,1].map(t=>sample({},t).angle),[30,60,30])
for(const turns of [-2,1,3])assert.equal(sample({motion:'loop',turns},1).angle,30+360*turns)
assert.equal(sample({motion:'one'},.5).angle,45)
assert.deepEqual(sample({motion:'still'},.5),{angle:null,hour:21,seconds:7})
assert.equal(sample({sun:'range',hour:20,until:4},.5).hour,0)
assert.equal(sample({sun:'fixed'},.5).hour,9)
assert.equal(sample({sun:'keep'},.5).hour,null)
setHour(15)
const beam=light.beam.value.clone().negate(),sky=light.sky.value.clone()
setSunDirection(beam)
const saved=captureLight()
saved.apply(2)
assert(!light.sky.value.equals(sky))
saved.restore()
assert(light.sky.value.equals(sky))
setHour(18)
assert(light.beam.value.distanceTo(beam)<1e-8)
assert.throws(()=>readTake('<script>alert(1)</script>'),/未识别/)
const legacy='<title>房 · 红瓦石屋</title><canvas></canvas><script>throw Error()</script>'
assert.equal(legacyMatch(legacy,'old.html').data.id,'house.farm')
assert.equal(legacyMatch('<canvas>四季山门</canvas>','四季山门.html').data.kind,'scene')
assert.equal(legacyMatch('<title>红瓦石屋</title>','红瓦石屋.html'),undefined)
assert.equal(legacyMatch('<canvas></canvas>','红瓦石屋.html'),undefined)
assert.equal(legacyMatch('<canvas>未登记</canvas>','不相关.html'),undefined)
assert.equal(legacyMatch(legacy+'<script id="groveTake">{}</script>','old.html'),undefined)
const savedAsset=level=>readTake('<script id="groveTake" type="application/json">'+JSON.stringify({
 id:'tree.pine',version:1,view:{level},params:{}
})+'</script>')
for(const level of [undefined,'near','middle','far'])assert.equal(savedAsset(level).view.level,level)
assert.throws(()=>savedAsset('invalid'),/缩略层级/)
console.log('录制轨迹、昼夜、光向恢复、非标准 HTML 拒绝通过')

for(const total of [24,25,336,420]){
 const angles=Array.from({length:total},(_,i)=>sample({},frameProgress(i,total,'back')).angle)
 assert.equal(angles[0],30)
 assert.equal(Math.max(...angles),60)
 assert.equal(angles.at(-1),30)
}
const camera=new PerspectiveCamera(45,1.5,.05,90)
camera.position.set(0,4,8);camera.lookAt(0,0,0)
const initial=camera.toJSON()
let ratio=2,restored=0,pose
const renderer={
 domElement:{width:1200,height:800},
 getSize:v=>v.set(600,400),getClearColor:c=>c.set(0xffffff),getClearAlpha:()=>1,
 getPixelRatio:()=>ratio,setPixelRatio:r=>{ratio=r},setClearColor(){},
 setSize(w,h){this.domElement.width=w*ratio;this.domElement.height=h*ratio}
}
for(const target of [null,new Vector3()]){
 const adapter=sceneCapture({renderer,camera,target,elapsed:5,
  render(eye,seconds){pose=eye;assert.equal(seconds,12)},
  restore(){restored++}
 })
 adapter.render(sample({},.5),720,960)
 assert.equal(pose.aspect,.75)
 assert.equal(pose.position.y,4)
 assert(Math.abs(pose.position.x-(target?8*Math.sin(Math.PI/3):0))<1e-8)
 assert(Math.abs(pose.rotation.y-Math.PI/3)<1e-8)
 assert.deepEqual(camera.toJSON(),initial)
 adapter.restore()
 assert.deepEqual(renderer.domElement,{width:1200,height:800})
 assert.deepEqual(camera.toJSON(),initial)
}
assert.equal(restored,2)
console.log('偶数帧精确折返、环绕半径、自由机位、相机副本与输出尺寸恢复通过')

const start={x:2,y:3,z:4,yaw:350,tilt:30,zoom:1,free:true}
const finish={x:4,y:1,z:10,yaw:710,tilt:-10,zoom:2,free:true}
const path=[{...start,t:0},{...finish,t:1}]
const script={motion:'path',track:path,seasonMode:'year',seasonFrom:'spring'}
assert(validTrack(path))
for(const invalid of [[],[start],[path[1],path[0]],
 [path[0],{...path[1],free:false}],[path[0],path[0],path[1]],[path[0],{...path[1],zoom:0}]]){
 assert(!validTrack(invalid))
}
const middle=sample(script,.5)
assert.deepEqual(middle.shot,{x:3,y:2,z:7,yaw:530,tilt:10,zoom:1.5,free:true})
assert.equal(middle.angle,530)
assert.equal(middle.hour,21)
assert.deepEqual(sample(script,1).shot,finish)
assert.deepEqual([0,1/3,2/3,1].map(t=>sample(script,t).season.from),['spring','summer','autumn','winter'])
assert.deepEqual(sample({...script,seasonMode:'cycle'},1).season,sample(script,0).season)
assert.equal(sample({...script,seasonMode:'range',seasonTo:'winter'},.5).season.mix,.5)
assert.equal(sample({...script,seasonMode:'fixed'},1).season.to,'spring')
const asHTML=settings=>'<script id="groveTake" type="application/json">'+JSON.stringify({
 kind:'scene',id:'shrine',season:'winter',version:1,settings
})+'</script>'
assert.deepEqual(readTake(asHTML(script)).settings.track,path)
assert.throws(()=>readTake(asHTML({track:[start]})),/轨迹/)
assert.throws(()=>readTake(asHTML({shot:{...start,tilt:1000}})),/机位/)
const ortho=new OrthographicCamera(-10,10,7,-7,.1,100)
ortho.position.set(12,12,12)
ortho.lookAt(0,0,0)
const before=ortho.toJSON()
const scene=sceneCapture({renderer,camera:ortho,target:new Vector3(),render(eye){pose=eye}})
const free=changeRig(scene.rig.home,true,scene.rig)
const orbit=changeRig(free,false,scene.rig)
assert(new Vector3(orbit.x,orbit.y,orbit.z).length()<1e-8)
scene.render(sample({motion:'loop',shot:free,start:free.yaw,turns:3},1),720,960)
assert(pose.isPerspectiveCamera)
assert(pose.position.distanceTo(new Vector3(free.x,free.y,free.z))<1e-8)
assert(Math.abs(pose.rotation.y-(free.yaw+1080)*Math.PI/180)<1e-8)
scene.render(middle,720,960)
assert.deepEqual(pose.position.toArray(),[3,2,7])
scene.render(sample({shot:orbit,motion:'still'},0),720,960)
assert(pose.isOrthographicCamera)
assert(pose.position.distanceTo(ortho.position)<1e-8)
scene.restore()
assert.deepEqual(ortho.toJSON(),before)
console.log('自由视角、三圈原地转头、机位轨迹、季节和文件往返通过')

const paint=seasonalPaint()
const material={uniforms:{frostLevel:{}},vertexShader:'void main(){}'}
const geometry=new BufferGeometry().setAttribute('color',new BufferAttribute(new Float32Array([.3,.2,.1]),3))
const ground=geometry.getAttribute('color')
paint.register({traverse(fn){fn({material,geometry,userData:{}})}},'meadow')
const {frostLevel,seasonMix}=material.uniforms
const seasonal=paint.capture()
const winter={from:'winter',to:'spring',mix:0}
seasonal.sample(winter)
assert.equal(frostLevel.value,1)
seasonal.sample({...winter,mix:.75})
assert.equal(frostLevel.value,.25)
seasonal.sample({...winter,mix:.25})
assert.equal(frostLevel.value,.75)
seasonal.sample({from:'summer',to:'winter',mix:1})
assert.equal(frostLevel.value,1)
seasonal.sample()
assert.equal(frostLevel.value,0)
assert.equal(seasonMix.value,1)
paint.apply('winter',true)
paint.tick(performance.now()+620)
const oldLevel=frostLevel.value,oldColour=ground.array.slice()
assert(oldLevel>0&&oldLevel<1)
const interrupted=paint.capture()
interrupted.sample({from:'spring',to:'spring',mix:0})
assert.equal(frostLevel.value,0)
interrupted.restore()
assert.equal(frostLevel.value,oldLevel)
assert.deepEqual(ground.array,oldColour)
paint.tick(performance.now()+1500)
assert.equal(frostLevel.value,1)
console.log('四季山门地面着色、积雪、反向拖动和中断过渡恢复通过')
