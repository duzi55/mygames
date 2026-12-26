import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {options} from './options.mjs'

const bundle=await build({...options,format:'esm',stdin:{resolveDir:process.cwd(),contents:`
 export {PerspectiveCamera,Vector3} from 'three'
 export {sceneCapture} from './src/camera/capture.js'
 export {sampleTake,frameProgress} from './src/camera/take.js'
 export {captureLight,setSunDirection,setHour,light} from './src/lighting/light.js'
 export {readTake} from './src/ui/record-file.js'
`}})
const {PerspectiveCamera,Vector3,sceneCapture,sampleTake,frameProgress,captureLight,setSunDirection,setHour,light,readTake}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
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
