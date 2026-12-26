// Fixed player for the side-by-side comparison. Uses the same planting,
// sunlight, shadow casters and on-demand models as the walking scene.
import {PerspectiveCamera,WebGLRenderer} from 'three'
import {scene,resetSeed} from '../../materials/batches.js'
import {light,setHour} from '../../lighting/light.js'
import {treeShadows} from '../../lighting/shadows.js'
import {clock,wind} from '../../environment/wind.js'
import {startComparison} from '../../ui/compare.js'
import {visit,viewed} from '../../../library/views.js'
import {build,frame,view} from './index.js'

function comparison(canvas){
 const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
 renderer.setClearColor(0xffffff,1)
 renderer.setSize(1920,1080,false)
 light.canvasHeight.value=canvas.height
 const shadows=treeShadows(renderer)
 light.enabledForest.value=1
 wind.value=0
 clock.value=0
 resetSeed()
 setHour(9)
 const field=build()
 shadows.attach(scene,field.shadowSpan)
 const camera=new PerspectiveCamera(48.75,canvas.width/canvas.height,.08,view.far)
 frame(camera)
 return async (mode,hour)=>{
  setHour(hour)
  const patches=await field.still(camera,mode)
  shadows.update()
  renderer.render(scene,camera)
  const levels=patches.filter(p=>p.id==='tree.silver-birch').map(p=>p.shown.join('.')).join(',')
  const {triangles,calls}=renderer.info.render
  const trees=patches.filter(p=>p.panels&&p.id.startsWith('tree.')).length
  const shrubs=patches.reduce((n,p)=>n+(p.id==='plant.hedgerow'?p.panels:0),0)
  return {triangles,calls,levels,trees,shrubs}
 }
}

if(window===window.top)visit()
startComparison(comparison,()=>{
 if(window===window.top)viewed('grove')
 else window.frameElement?.groveViewed?.('grove')
})
