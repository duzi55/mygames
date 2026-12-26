import {brushEdges,coverageGLSL} from '../materials/coverage.js'
import {light} from '../lighting/light.js'
import * as T from 'three'
import {scene,texture,air,depthTint,sin,cos,TAU,floor,sat,r} from '../materials/batches.js'
import {breeze,clock,wind,gust} from './wind.js'
import {fir} from '../materials/brush.js'

// Each tile carries pigment value and a cut-out silhouette. V increases from
// root to tip. Use a separate seed so atlas edits never change planting.
function impressions(terrain){
 let seed=1304
 const rand=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const tile=256
 return texture(4*tile,c=>{
  const gray=t=>{const k=Math.round(sat(t)*255);return 'rgb('+k+','+k+','+k+')'}
  function line(p,q,width,t){
   c.lineWidth=width;c.strokeStyle=gray(t)
   c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke()
  }
  // Curved, dry strokes. A hard change of value along one side and
  // intermittent shorter marks give the leaf a lit vein and a shaded blade.
  function leaf(x,y,X,Y,w,bow,value,wide=false,vein=false){
   const dx=X-x,dy=Y-y,d=Math.hypot(dx,dy),nx=dy/d,ny=-dx/d
   const phase=rand(0,TAU)
   const xy=(t,u=0)=>{
    const wave=sin(t*Math.PI)
    const breadth=w*Math.max(0,wave)**(wide?.51:.53)*(wide?.87+.26*t:1.1-.41*t)
    const q=wave*bow+breadth*u*(1+.065*sin(19*t+phase)+.039*cos(41*t+phase))
    return [x+t*dx+nx*q,y+t*dy+ny*q]
   }
   function band(a,b,from,to,tint){
    c.beginPath()
    for(let i=0;i<=24;i++)c.lineTo(...xy(a+(b-a)*i/24,from))
    for(let i=24;i>=0;i--)c.lineTo(...xy(a+(b-a)*i/24,to))
    c.closePath();c.fillStyle=gray(tint);c.fill()
   }
   band(0,1,-1,1,value-.075)
   band(0,1,-.1,1,value+.061)
   band(0,.54,-.91,.23,value-.133)
   for(let i=0;i<(vein?97:15);i++){
    const a=rand(.1,.96),b=Math.min(.994,a+rand(.036,.235))
    const u=rand(-.96,.98),opacity=rand(-.159,.103)+.095*u
    band(a,b,u-.082,u+.063,value+opacity)
   }
   if(vein){
    for(let i=1;i<9;i++)for(const k of [-1,1]){
     const a=.09*i+rand(-.02,.02)
     line(xy(a),xy(a+.107,.77*k),rand(1.2,2.8),value+(k<0?.035:.167))
    }
    for(let j=0;j<17;j++)line(xy(j/18),xy((j+1)/18),4.7-j*.194,value+.209)
   }
   band(.64,.942,.68,1.027,value+.218)
  }
  c.lineCap='round'
  for(let n=0;n<16;n++){
   c.save()
   c.translate((n%4+.5)*tile,(floor(n/4)+1)*tile);c.scale(1,-1)
   c.beginPath();c.rect(-123,7,246,240);c.clip()
   if(n<6){
    // Banks of grass, some lying with the wind, others fanning out.
    const sway=rand(-37,37),count=7+n%4
    for(let j=0;j<count;j++){
     const f=(j*11%count)/(count-1)-.5
     const x=f*151+rand(-11,11)
     const y=rand(115,225)*(1-.32*Math.abs(f))
     const bend=sway*(1-1.8*Math.abs(f))
     leaf(x*.42,rand(-32,15),x+bend,y,rand(9,17),-x*.18+rand(-14,16),rand(.29,.79))
    }
    for(let j=0;j<5;j++){
     const x=rand(-76,76)
     leaf(x*.52,2,x+sway*.56,rand(59,136),rand(10,18),rand(-12,12),rand(.25,.59),true)
    }
   }else if(n<8){
    // Three-lobed wood sorrel. Give each leaflet its own notch and vein.
    const y=105
    line([0,0],[0,y+3],8,.27)
    for(let i=0;i<3;i++){
     const a=(i-1)*1.53+rand(-.13,.13)
     c.save();c.translate(0,y);c.rotate(a)
     const h=i===1?109:91
     const tint=rand(.43,.68)
     for(const k of [-1,1]){
      leaf(0,0,k*23,h,31,k*8,tint+.076*k,true)
      line([0,0],[k*14,h*.68],3.6,tint+.16)
     }
     line([0,0],[1,h*.71],4,tint+.172)
     c.restore()
    }
   }else if(n<12){
    // Oval woodland leaves with a short petiole.
    line([0,0],[0,55],8,.32)
    leaf(0,rand(23,45),rand(-21,21),240,rand(76,96),rand(-16,16),.51,true,true)
   }else{
    // Curving fern rachis, alternating pairs of rounded pinnae.
    const sway=rand(-17,17),mid=t=>[sway*sin(t*3.8),t*207]
    for(let i=0;i<24;i++)line(mid(i/24),mid((i+1)/24),7-i*.19,.626)
    for(let j=0;j<9;j++)for(const k of [-1,1]){
     const t=.143+.094*j+.022*k
     const [x,y]=mid(t)
     const reach=(1-.66*t*t)*rand(77,98)
     leaf(x,y,x+k*reach,y+rand(29,46),rand(11,16)*(1-.27*t),k*rand(4,11),rand(.37,.74),true)
    }
    leaf(...mid(.89),-sway*.65,241,11,3,.68,true)
   }
   c.restore()
  }
 },terrain?{willReadFrequently:true}:undefined)
}

// Stream only the occupied cells of a walking field. The CPU test uses
// the exact range of the vertex fade. Bounds for the frustum also include
// the bent tips. Each batch has a constant size and a stable planting order.
function streamPatches(patches,shapes,mat,range,cell){
 const layout=[['anchor','roots',3],['dims','dims',4],['facing','orients',4],['shade','shadows',3],['light','lights',3]]
 const stride=layout.reduce((n,entry)=>n+entry[2],0)
 const sets=[[],[]]
 for(const patch of patches.values()){
  const count=patch.roots.length/3
  const roots=new T.Box3().setFromArray(patch.roots)
  const box=roots.clone().expandByScalar(patch.broad?.92:.63)
  const data=new Float32Array(stride*count)
  let start=0
  for(const [,name,n] of layout){
   const a=patch[name]
   for(let i=0;i<count;i++)for(let k=0;k<n;k++)data[i*stride+start+k]=a[i*n+k]
   start+=n
  }
  sets[Number(patch.broad)].push({roots,box,data})
 }
 const batches=[]
 for(const [i,cells] of sets.entries()){
  if(!cells.length)continue
  // The rooted cells intersecting a 2r square cannot exceed this count.
  // Budget for the densest such cells, including an extra row at each edge.
  const limit=(Math.ceil(2*range/cell)+2)**2
  const capacity=cells.map(c=>c.data.length).sort((a,b)=>b-a).slice(0,limit).reduce((n,k)=>n+k,0)
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(capacity),stride).setUsage(T.DynamicDrawUsage)
  const shape=shapes[i],g=new T.InstancedBufferGeometry()
  g.index=shape.index;g.setAttribute('position',shape.attributes.position);g.setAttribute('uv',shape.attributes.uv)
  let start=0
  for(const [key,,size] of layout){
   g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,size,start))
   start+=size
  }
  const mesh=new T.Mesh(g,mat)
  mesh.name='林下草丛与蕨叶'
  mesh.layers.enable(1)
  mesh.frustumCulled=false
  mesh.visible=false
  scene.add(mesh)
  batches.push({mesh,cells,buffer})
 }
 const frustum=new T.Frustum(),projection=new T.Matrix4(),previous=new T.Matrix4()
 return eye=>{
  projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  if(projection.equals(previous))return
  previous.copy(projection)
  frustum.setFromProjectionMatrix(projection)
  for(const {mesh,cells,buffer} of batches){
   let changed=false
   for(const c of cells){
    const hit=c.roots.distanceToPoint(eye.position)<range&&frustum.intersectsBox(c.box)
    if(hit!==c.hit)changed=true
    c.hit=hit
   }
   if(!changed)continue
   let used=0
   for(const {hit,data} of cells)if(hit){
    buffer.array.set(data,used)
    used+=data.length
   }
   mesh.geometry.instanceCount=used/stride
   mesh.visible=used>0
   if(!used)continue
   buffer.clearUpdateRanges()
   buffer.addUpdateRange(0,used)
   buffer.needsUpdate=true
  }
 }
}

export function understory(grass,relight=false,stream=false){
 const cell=stream?2.25:4.5
 const patches=new Map()
 function plant(p,az,w,h,span,bow,roll,tile,base,tip){
  // Cull patches outside the walk camera instead of submitting the whole
  // forest. Keep more width subdivisions for the wide, cupped leaves.
  const broad=tile>=8
  const key=(floor(p.x/cell)*65536+floor(p.z/cell))*2+Number(broad)
  if(!patches.has(key))patches.set(key,{broad,roots:[],dims:[],orients:[],shadows:[],lights:[]})
  const {roots,dims,orients,shadows,lights}=patches.get(key)
  roots.push(...p)
  dims.push(w,h,span,bow)
  orients.push(cos(az),sin(az),roll,tile)
  shadows.push(...base);lights.push(...tip)
 }
 function turf(p,t,h,tint=grass){
  const a=r(0,TAU),size=h*r(.86,1.11)
  const drift=.78*sin(p.z*1.74+p.x*1.33)+.39*cos(2.18*p.x-p.z)
  const cover=drift<-.24
  const light=tint(t+r(.005,.108)),dark=tint(t-r(.15,.26))
  for(let i=0;i<3;i++){
   const b=a+i*2.093+r(-.45,.45),k=r(.65,1.17)*(cover?.74:1)
   plant(p,b,size*r(1.26,1.97),size*k,size*r(.48,1.24),size*r(.12,.41),r(-.29,.29),
    floor(r(0,6)),dark,light)
  }
 }
 function sorrel(p,t,size){
  const start=r(0,TAU)
  for(let i=0;i<5;i++){
   const b=start+i*2.4+r(-.32,.32)
   const h=size*r(.58,1.24),light=t+r(-.142,.082)
   const c=fir(light+.065).lerp(grass(light+.07),.18)
   plant(p,b,h*r(.66,.95),h*r(.45,.96),h*r(.56,1.07),h*.282,r(-.46,.46),
    floor(r(6,8)),fir(light-.272),c)
  }
 }
 function rosette(p,t,size,fern){
  const n=fern?7:9
  const start=r(0,TAU)
  for(let i=0;i<n;i++){
   const a=start+i*2.4+r(-.17,.17),f=i/n,w=size*r(.77,1.15)
   const light=t+r(-.19,.019)-(relight?0:.062*cos(a))+.084*f
   const tip=fir(light+.096).lerp(grass(light+.078),fern?.47:.21)
   const dark=fir(light-.23)
   const reach=w*(1.11-.56*f),rise=w*(.26+.68*f)
   plant(p,a,w*(fern?.69:.403),rise,reach,w*r(.27,.46),r(-.51,.51),
    floor(r(0,4))+(fern?12:8),dark,tip)
  }
 }
 function finish(range=0,terrain){
  if(!patches.size)return range?()=>{}:undefined
  const nearby=[]
  // A route edit regenerates positions only. Keep the painted canvas on
  // that brush, with independently disposable GPU textures per batch.
  const terrainScale=terrain?.metresPerUnit||0
  const atlas=terrain?.atlas?new T.CanvasTexture(terrain.atlas):impressions(terrain)
  if(terrain)terrain.atlas=atlas.image
  // World-space, arched strips with cupped side edges. They keep their
  // orientation while walking around them. The same wind moves all sections.
  const mat=new T.ShaderMaterial({
   side:T.DoubleSide,...brushEdges,defines:{...(terrain?.paged?{TRAIL_COLUMNS:1}:{}),...(relight?{LIT_UNDERSTORY:1}:{}),...(terrainScale?{ON_TERRAIN:1}:{}),...(terrain?.paint?{ROOT_PAINT:1}:{})},
   uniforms:{...light,air,...(terrain?.paint?{underpaint:terrain.paint,region:terrain.region,...(terrain.paged?{trailWindows:terrain.windows}:{})}:{}),terrainScale:{value:terrainScale},range:{value:range},brushSamples:{value:0},brush:{value:atlas},seconds:clock,windPower:wind,gustPoint:gust},
   vertexShader:`
    ${breeze}
    uniform float range,terrainScale;
    #ifdef ROOT_PAINT
     varying vec2 soilUV;
     uniform vec4 region;
    #endif
    attribute vec3 anchor,shade,light;
    attribute vec4 facing,dims;
    varying vec2 tex;
    varying vec3 base,glow;
    varying float rise; varying vec3 world;
    void main(){
     float t=uv.y,span=uv.x-.5;
     vec2 axis=facing.xy,side=vec2(-axis.y,axis.x);
     float width=dims.x*span;
     vec2 xz=axis*dims.z*t*(.61+.39*t)+side*width;
     float h=dims.y*t+dims.w*4.*t*(1.-t);
     h+=t*width*(facing.z+.34*abs(span));
     vec3 p=anchor+vec3(xz.x,h,xz.y);
     float bend=(dims.y+.53*dims.z)*t;
     world=p; base=shade;glow=light;
     #ifdef ROOT_PAINT
      soilUV=(p.xz-region.xy)*region.zw;
     #endif
     #ifdef ON_TERRAIN
      vec3 root=(modelMatrix*vec4(anchor,1.)).xyz;
      p=(modelMatrix*vec4(p,1.)).xyz+bladeBend(root,bend*terrainScale)*(.62/terrainScale);
      world=p;
     #else
      p+=bladeBend(anchor,bend)*.62;
      #ifdef LIT_UNDERSTORY
       world=(modelMatrix*vec4(p,1.)).xyz;
      #endif
     #endif
     if(range>0.){
      float fade=1.-smoothstep(.63*range,range,distance(anchor,cameraPosition));
      p=mix(anchor,p,fade);
     }
     rise=t;
     tex=(vec2(mod(facing.w,4.),3.-floor(.25*facing.w))+vec2(.018+.964*uv.x,.018+.964*t))*.25;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    ${depthTint}
    ${coverageGLSL}
    uniform sampler2D brush;
    #ifdef ROOT_PAINT
     varying vec2 soilUV;
     uniform sampler2D underpaint;
     ${terrain?.lookup??''}
    #endif
    varying vec2 tex;
    varying vec3 base,glow;
    varying float rise; varying vec3 world;
    void main(){
     vec4 paint=texture2D(brush,tex);
     float coverage=brushCoverage(paint.a,.36);
     float v=clamp(paint.r/max(.38,paint.a),.07,.98);
     float lightness=clamp(.12+.83*rise+.82*(v-.50),.01,1.);
     lightness=mix(lightness,floor(lightness*6.+.5)/6.,.57);
     vec3 color=mix(base,glow,lightness)*(.79+.41*v);
     #ifdef ROOT_PAINT
      // Carry the colour of the contact stroke a short way up each tuft.
      vec3 ink=sRGBTransferEOTF(vec4(trailSample(underpaint,soilUV,soilUV),1.)).rgb;
      color=mix(ink,color,.34+.66*rise);
     #endif
     #ifdef LIT_UNDERSTORY
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      if(n.y<0.)n=-n;
      float f=dot(n,beam);
      gl_FragColor=vec4(illuminate(color*(.94+.19*f),world,0.,f,n),coverage);
     #else
      gl_FragColor=vec4(illuminate(color,world,0.,.68),coverage);
     #endif
     #include <colorspace_fragment>
     gl_FragColor.rgb=aerial(gl_FragColor.rgb);
    }`
  })
  const shapes=[new T.PlaneGeometry(1,1,1,4),new T.PlaneGeometry(1,1,2,5)]
  if(stream&&range)return streamPatches(patches,shapes,mat,range,cell)
  for(const {broad,roots,dims,orients,shadows,lights} of patches.values()){
   const shape=shapes[Number(broad)],g=new T.InstancedBufferGeometry()
   g.index=shape.index;g.setAttribute('position',shape.attributes.position)
   g.setAttribute('uv',shape.attributes.uv)
   for(const [name,data,n] of [['anchor',roots,3],['dims',dims,4],['facing',orients,4],['shade',shadows,3],['light',lights,3]]){
    g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(data),n))
   }
   g.instanceCount=roots.length/3
   g.boundingSphere=new T.Sphere()
   new T.Box3().setFromBufferAttribute(g.attributes.anchor).expandByScalar(broad?.92:.63).getBoundingSphere(g.boundingSphere)
   const mesh=new T.Mesh(g,mat)
   mesh.name='林下草丛与蕨叶'
   mesh.layers.enable(1)
   scene.add(mesh)
   if(range)nearby.push(mesh)
  }
  if(range)return eye=>{
   for(const m of nearby){
    const b=m.geometry.boundingSphere
    m.visible=b.center.distanceTo(eye.position)<=range+b.radius
   }
  }
 }
 return {turf,rosette,sorrel,finish}
}
