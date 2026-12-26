import {WebGLRenderer,OrthographicCamera,PerspectiveCamera,Vector2,Vector3} from 'three'
import {byId,assets} from '../catalog.js'
import {sceneById,scenes} from '../scenes.js'
import {stage} from '../stage.js'
import {plans} from '../../src/scenes/registry.js'
import {scene,resetSeed} from '../../src/materials/batches.js'
import {localLights} from '../../src/lighting/local-lights.js'
import {treeShadows,paperShadow} from '../../src/lighting/shadows.js'
import {loadCaptureLight,light,setNorth,setHour} from '../../src/lighting/light.js'
import {wind} from '../../src/environment/wind.js'
import {frameOverview,measureScene} from '../../src/camera/framing.js'
import {clearScene} from '../../src/core/resources.js'
import {miniature} from '../../src/core/lens.js'
import {takeCamera,groveSceneCapture} from '../../src/core/scene-recording.js'
import {openRecorder} from '../../src/ui/recorder.js'
import {readTake,rememberTemplate} from '../../src/ui/record-file.js'

// A fresh offline scene has no camera snapshot yet. Use its registered
// framing policy, without running the original page or its event handlers.
function initialCamera(plan){
 const options=plan.view||{}
 if(options.immersive){
  const eye=new PerspectiveCamera(44,1,.055,options.far??65)
  const frame=plan.startCamera??plan.frame
  if(frame){
   frame(eye)
   return {eye,pivot:null}
  }
  const z=options.startZ??8.87,x=plan.trail?.(z)??0
  eye.position.set(x,plan.floorY(x,z)+1.59/(plan.metresPerUnit||1),z)
  eye.setViewOffset(1,1,0,-.15,1,1)
  return {eye,pivot:null}
 }
 const bounds=new Map()
 measureScene(scene,[],bounds,options)
 const width=options.woodland?28.7:options.pair?10.25:options.gate?16.45:15.65
 const height=Math.max(width,options.gate?18.1:0)
 const eye=new OrthographicCamera(-width/2,width/2,height/2,-height/2,.1,80)
 frameOverview(eye,bounds,options,0,options.homeTilt??.475,1,new Vector2())
 const pivot=eye.getWorldDirection(new Vector3()).multiplyScalar(eye.userData.focusDistance).add(eye.position).toArray()
 return {eye,pivot}
}

function scenePlayer(data,canvas){
 const {id,view,season,close,depth=0}=data
 const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true})
 const lamps=localLights(),shadows=treeShadows(renderer),optics=miniature(renderer)
 const plan=plans[id],options=plan.view||{}
 resetSeed()
 setNorth(options.north);setHour(9)
 const built=plan.build(season)
 if(options.pair)scene.add(paperShadow(8))
 light.enabledForest.value=options.daylight===false?0:1
 const {eye,pivot}=view?{eye:takeCamera(view),pivot:view.pivot}:initialCamera(plan)
 wind.value=view?.wind??.3
 lamps.attach(scene);shadows.attach(scene,built.shadowSpan??options.shadowSpan??16,options.shadowFrame)
 return {
  capture:()=>groveSceneCapture({
   renderer,camera:eye,pivot,lamps,shadows,flow:built.flow,animate:built.animate,seasonPaint:built.seasonPaint,
   elapsed:view?.elapsed??0,paused:view?.paused??false,lightEnabled:options.daylight!==false,
   draw(eye){if(close)optics.portrait(scene,eye);else optics.render(scene,eye,depth,built.sky)}
  }),
  dispose(){lamps.attach(null);shadows.dispose();clearScene(scene);if(built.sky)clearScene(built.sky.scene);renderer.dispose()}
 }
}

async function show(data){
 const canvas=document.createElement('canvas'),isScene=data.kind==='scene'
 const player=isScene?scenePlayer(data,canvas):stage(canvas)
 try{
  if(!isScene){
   await player.show(data.id,data.params,false,data.view?.level,data.paths)
   player.setView(data.view)
  }
  loadCaptureLight(data.view?.lighting)
  const exit=window.frameElement?.groveClose
  openRecorder(player.capture(),{
   title:(isScene?sceneById:byId)[data.id].name,asset:data,settings:data.settings,
   choices:[
    ...scenes.map(({id,name})=>({kind:'scene',id,name,version:1,season:'autumn'})),
    ...assets.filter(a=>a.kind!=='audio').map(({id,name,version})=>({id,name,version,params:{}}))
   ],
   enterScene:isScene&&window.frameElement?.groveLive,
   standalone:!exit,replace:load,onClose(replacing){player.dispose();if(!replacing)exit?.()}
  })
 }catch(error){player.dispose();throw error}
}

async function load(data){
 try{await show(data)}catch(error){
  document.body.textContent='无法载入录制素材 · '+error.message
  document.body.style.color='white'
  const exit=window.frameElement?.groveClose
  if(exit){
   const back=document.createElement('button')
   back.textContent='返回选择'
   back.onclick=exit
   document.body.append(back)
  }
 }
}
rememberTemplate()
load(readTake(document.getElementById('groveTake').outerHTML))
