// A terrain brush in local XZ. The host supplies the height field and a
// continuous planting mask. Pigment and rooted blades share the same field.
import * as T from 'three'
import {V,TAU,sat,sin,cos,palette,texture,scene,air,depthTint,tri,litSolids} from '../materials/batches.js'
import {brushEdges,coverageGLSL} from '../materials/coverage.js'
import {light,shadowGLSL} from '../lighting/light.js'
import {clock,wind,breeze,gust} from './wind.js'
import {recipe} from '../../library/catalog.js'

const green=palette('19332f 2e513a 4a7038 6c913d 91ac46 bfc65f ddd988 eae3a6')
function random(seed){
 return (a=0,b=1)=>a+(b-a)*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}

// Seamless, multi-scale dry brush. Draw wrapped copies at the tile edges.
// The small broken strokes stay visible between clumps at high camera angles.
export function scumble(wash,woodland){
 const r=random(592)
 const tex=texture(1024,(c,n)=>{
  c.fillStyle='#808080';c.fillRect(0,0,n,n)
  for(let i=0;i<4900;i++){
   const x=r(0,n),y=r(0,n),a=wash?-.42+r(-.31,.31)+.25*sin(y*TAU/n):r(-.61,.77)+.35*sin(y*TAU/n)
   const len=i<900?r(48,172):r(10,63),width=len*r(.055,.32)
   const k=Math.round(r(25,226))
   c.fillStyle='rgb('+k+','+k+','+k+')'
   c.globalAlpha=r(.18,.59)
   const strokes=[]
   for(let j=0;j<9;j++)strokes.push([len*r(-.47,-.21),width*r(-.5,.5),len*r(.15,.51),width*r(.06,.37)])
   for(const X of [x,x<n/2?x+n:x-n])for(const Y of [y,y<n/2?y+n:y-n]){
    if(X< -110||Y< -110||X>n+110||Y>n+110)continue
    c.save();c.translate(X,Y);c.rotate(a)
    c.beginPath()
    for(const [l,b,u,w] of strokes){
     c.moveTo(l,b);c.quadraticCurveTo(0,b+w,u,b+w*.31)
     c.quadraticCurveTo(0,b-w,l,b)
    }
    c.fill();c.restore()
   }
  }
  if(woodland){
   // Broken islands of moss with a fine layer of fallen needles. Colours
   // encode material variation only. The shared sun lights the whole floor.
   for(let i=0;i<8200;i++){
    const x=r(0,n),y=r(0,n),needle=i>5400,span=needle?18:r(10,57)
    const tint=needle?'#ca8a55':(r()<.5?'#a8c577':'#425240')
    for(let j=0;j<(needle?3:13);j++){
     const a=r(0,TAU),d=r(0,span)
     const X=(x+cos(a)*d+n)%n,Y=(y+sin(a)*d*.67+n)%n
     const width=needle?r(4,14):r(1.3,span*.23)
     const h=needle?.79:width*r(.34,.89)
     c.fillStyle=tint;c.globalAlpha=r(.22,.57)
     for(const u of [X,X<n/2?X+n:X-n])for(const v of [Y,Y<n/2?Y+n:Y-n]){
      if(u< -15||v< -15||u>n+15||v>n+15)continue
      c.beginPath();c.ellipse(u,v,width,h,a,0,TAU);c.fill()
     }
    }
   }
  }
  if(wash){
   // Overlapping fans of tapered marks fill spaces between the standing tips.
   for(let i=0;i<4200;i++){
    const x=r(0,n),y=r(0,n),a=-.42+r(-.38,.38)+.49*sin(y*TAU/n+.53*sin(x*TAU/n))
    const len=r(15,48),k=r(38,213)
    const tips=[]
    for(let j=-3;j<=3;j++)tips.push([j*2.9,r(.55,1.21)*len,r(1.54,3.63),r(-3,3),Math.round(k+r(-31,31))])
    for(const X of [x,x<n/2?x+n:x-n])for(const Y of [y,y<n/2?y+n:y-n]){
     if(X< -74||Y< -74||X>n+74||Y>n+74)continue
     c.save();c.translate(X,Y);c.rotate(a)
     c.globalAlpha=.51
     for(const [d,h,w,b,v] of tips){
      c.fillStyle='rgb('+v+','+v+','+v+')'
      c.beginPath();c.moveTo(-h*.46,d*.65)
      c.quadraticCurveTo(-h*.2,d*.87-w,h*.54,d*1.62+b)
      c.quadraticCurveTo(h*.26,d+w*1.2,-h*.46,d*.65)
      c.fill()
     }
     c.restore()
    }
   }
  }
 })
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.anisotropy=4
 return tex
}

// A scatter of individual curved, twisted blades. The first N samples always
// cover the whole cell. A shorter index range thins distant patches smoothly.
const cell=1/6
function scatter(count,wash){
 const r=random(472),offset=[],profile=[],index=[]
 for(let i=0;i<count;i++){
  const dx=(i*.754877666%1-.5)*cell*1.21,dz=(i*.569840296%1-.5)*cell*1.21
  const straw=i%19===6
  const a=r(0,TAU),height=r(.65,1.19)*(straw?1.32:1),width=straw?.0036:r(.004,.0105)
  const tint=straw?.64:r(-.14,.17),turn=r(-.77,.77)
  const spread=wash&&!straw
  const brushWidth=spread?r(.015,.028):width
  for(const [t,w] of [[0,-1],[0,1],[.58,-.78],[.58,.78],[.91,-.39],[.91,.39],[1,0]]){
   offset.push(dx,dz,a+t*turn*(spread?.57:1))
   profile.push(t,w*brushWidth*(spread?1+t*t:1),height,tint)
  }
  const n=i*7
  index.push(n,n+1,n+2,n+2,n+1,n+3,n+2,n+3,n+4,n+4,n+3,n+5,n+4,n+5,n+6)
 }
 return {offset,profile,index}
}
function fieldMaterial(wash){
 return new T.ShaderMaterial({
  side:T.DoubleSide,
  ...(wash?{defines:{MEADOW_WASH:1},...brushEdges}:{}),
  uniforms:{...light,air,seconds:clock,windPower:wind,gustPoint:gust,brushSamples:{value:0}},
  vertexShader:`
   ${breeze}
   ${shadowGLSL}
   varying float grassShadow;
   uniform vec3 beam;
   attribute vec3 anchor,color;
   attribute vec4 profile,patchData;
   attribute float blades;
   varying vec3 world,ink;
   varying vec3 tuft;
   varying float facing;
   void main(){
    float t=profile.x;
    vec2 slope=patchData.xy;
    float phi=patchData.w;
    vec2 pos=mat2(cos(phi),sin(phi),-sin(phi),cos(phi))*position.xy;
    vec3 root=anchor+vec3(pos.x,dot(pos,slope),pos.y);
    vec3 base=(modelMatrix*vec4(root,1.)).xyz;
    float fade=clamp(blades-float(gl_VertexID/7),0.,1.);
    if(fade==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    float width=1.+1.63/(1.+.105*blades);
    #ifdef MEADOW_WASH
     width=.98+1.38/(1.+.092*blades);
    #endif
    float wave=windPower*(currentAt(base)+puff(base));
    float angle=position.z+phi;
    vec2 side=vec2(cos(angle),sin(angle));
    float h=patchData.z*profile.z*min(1.,blades);
    float sway=.61+.21*sin(1.85*base.x+.84*base.z)+.17*side.x+.59*wave;
    float bend=clamp(sway*(.58+.42*t),-.9,1.08);
    vec2 dir=normalize(vec2(.91,.41)+.29*side);
    #ifdef MEADOW_WASH
     // Vary the lay within each tuft. Some low fans cross the prevailing
     // wind so that a view along the tall stems still sees the sward.
     float fan=sin(phi*4.2+profile.z*21.);
     dir=normalize(dir+vec2(-.41,.91)*(.77*fan));
     bend=clamp(bend+.22*cos(angle+phi*2.)*t,-.93,1.14);
     vec2 across=vec2(-dir.y,dir.x);
     side=normalize(side+.43*sign(dot(side,across))*across);
    #endif
    vec2 lateral=side*profile.y*fade*width+dir*(h*t*sin(bend));
    world=(modelMatrix*vec4(root+vec3(lateral.x,h*t*cos(bend),lateral.y),1.)).xyz;
    // Blend the slope with the blade's twisted normal, independent of eye yaw.
    vec3 up=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 tangent=vec3(dir.x*sin(bend),cos(bend),dir.y*sin(bend));
    vec3 normal=cross(vec3(side.x,0.,side.y),tangent);
    vec3 n=normalize(up+(.41+.32*t)*normal);
    facing=dot(normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz),beam);
    // Interpolate the sun-depth samples along the stroke instead of stamping
    // the texel grid across the meadow. No per-fragment PCF on the blades.
    grassShadow=shadowAt(world);
    vec3 tip=mix(vec3(.68,.78,.8),vec3(1.38,1.24,1.04),t);
    ink=color*tip*(.92+.22*facing+profile.w+.26*wave*t);
    #ifdef MEADOW_WASH
     // One curved volume carries several tips. Within a swathe their colour
     // and lean merge. Individual stems only stand out above its edge.
     float flatLight=dot(normalize((vec4(normalMatrix*up,0.)*viewMatrix).xyz),beam);
     float heightTone=.9+.26*t;
     vec3 wash=color*vec3(1.05,1.,.97)*heightTone*(.96+.18*flatLight+.3*wave*t);
     ink=mix(wash,ink,profile.w>.3?.81:.42);
     facing=mix(flatLight,facing,.42);
     tuft=vec3(profile.y*101.,t,phi+profile.z*9.);
    #endif
    ink.r+=max(0.,profile.w-.19)*.36*t;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   varying float grassShadow;
   ${coverageGLSL}
   ${depthTint.replace('shadowAt(p)','grassShadow')}
   varying vec3 world,ink;
   varying vec3 tuft;
   varying float facing;
   void main(){
    float alpha=1.;
    #ifdef MEADOW_WASH
     float x=tuft.x+tuft.y*.58;
     float grain=sin(x*5.3+tuft.z)+.37*cos(x*8.8+tuft.z);
     float end=.86+.11*grain;
     float aa=clamp(fwidth(x)*.22,.018,.13);
     alpha=smoothstep(.0,.42,tuft.y)*(1.-smoothstep(end-aa,end+aa,tuft.y));
     alpha=brushCoverage(alpha,.39);
    #endif
    gl_FragColor=vec4(illuminate(ink,world,0.,facing),alpha);
    #include <colorspace_fragment>
    gl_FragColor.rgb=aerial(gl_FragColor.rgb);
   }`
 })
}

// Shadow-only silhouettes. Their positions stay independent of the eye and
// detail level, so turning around cannot move the shadows of offscreen grass.
// Like the crowns, they cast at rest in the shared, sun-invalidated depth pass.
function castGrass(tiles,stride,count,material){
 const positions=new Float32Array(tiles.reduce((n,t)=>n+t.data.length/stride,0)*9)
 let j=0
 for(const {data} of tiles)for(let i=0;i<data.length;i+=stride){
  const x=data[i],y=data[i+1],z=data[i+2],h=data[i+5]
  const a=data[i+6],w=cell*.53*data[i+10]/count
  const dx=w*cos(a),dz=w*sin(a),dy=dx*data[i+3]+dz*data[i+4]
  positions[j++]=x-dx;positions[j++]=y-dy+h*.18;positions[j++]=z-dz
  positions[j++]=x+dx;positions[j++]=y+dy+h*.35;positions[j++]=z+dz
  positions[j++]=x+h*.44;positions[j++]=y+h*1.07;positions[j++]=z+h*.2
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(positions,3))
 const caster=new T.Mesh(g,material)
 caster.name='草丛投影';caster.visible=false;caster.userData.solidOccluder=true
 scene.add(caster)
}

export const grassland=options=>fieldBrush('plant.wind-grass',options)
export const meadowWash=options=>fieldBrush('plant.meadow-wash',options)
function fieldBrush(id,options={}){
 const {seed,density,tone,bladeHeight,fusion=0}=recipe(id,options).params
 const phase=seed*.0357
 const band=(x,z)=>{
  const u=x+.47*sin(z*1.3+phase)+.28*sin(z*2.1+x)
  const v=z+.67*cos(x*.82+phase)+.19*cos(2.45*x-z)
  return .097*sin(1.43*u+v*.42+phase)+.066*cos(v*2.11-.52*u)+.028*sin(v*4.6+2.1*u)
 }
 // The wash is the top surface of a continuous sward. Vary its relief
 // smoothly across tile boundaries, leaving the trail and exposed soil alone.
 const swell=(x,z)=>{
  const q=.68*z-.35*x+.18*sin(2.3*x+phase)+.22*sin(z+1.8*x)
  return .52+.27*sin(4.32*q+phase)+.14*cos(6.2*q+x*1.75)+.07*sin(8.2*x+z)
 }
 const surface=(height,mask)=>fusion?(x,z)=>height(x,z)+
  bladeHeight*fusion*sat(mask(x,z))*(.19+.52*swell(x,z)):height
 function tint(x,z,base,cover){
  const offset=fusion?-.06+.15*fusion*(swell(x,z)-.48):-.076
  return base.lerp(green(tone+band(x,z)+offset),.92*sat(cover))
 }
 function paintGround(mesh,{woodland=false}={}){
  const material=mesh.material
  material.uniforms.brush={value:scumble(fusion,woodland)}
  if(fusion)material.defines.MEADOW_WASH=1
  if(woodland)material.defines.WOODLAND=1
  // Extend the gust into the distant painted ground, using the same clock.
  material.vertexShader='varying float breezeTint;\n'+material.vertexShader.replace(
   'ink=color;', 'breezeTint=windPower*(currentAt(p)+puff(p));ink=color;')
  material.fragmentShader=`
   ${depthTint}
   varying float breezeTint;
   uniform sampler2D brush;
   varying vec3 ink,world;
   void main(){
    vec2 uv=world.xz;
    float broad=texture2D(brush,uv*.137).r-.5;
    float fine=texture2D(brush,mat2(.34,-.22,.22,.34)*uv).r-.5;
    float grain=texture2D(brush,uv*1.18).r-.5;
    float amount=.42+.58*smoothstep(-.01,.075,ink.g-ink.r);
    float mark=amount*(1.02*broad+.72*fine+.38*grain)+.21*breezeTint*smoothstep(.0,.08,ink.g-ink.r);
    #ifdef MEADOW_WASH
     // Tapered, overlapping strokes at ground level. Modulate the wash with
     // the wave passing the tips, so an overhead view still shows the wind.
     float leaf=texture2D(brush,uv*.28+vec2(.27,.51)+.012*vec2(broad,breezeTint)).r-.5;
     float edge=smoothstep(-.19,.18,.55*leaf+.31*fine+.23*grain+.07*breezeTint);
     mark=mix(mark,.27*mark+.56*leaf+.19*(edge-.47)+.16*breezeTint,smoothstep(.0,.08,ink.g-ink.r));
    #endif
    vec3 pigment=ink*(1.+mark*vec3(1.22,.94,.61));
    #ifdef WOODLAND
     vec3 litter=texture2D(brush,uv*.255+vec2(.17,.37)+.019*vec2(fine,broad)).rgb;
     pigment*=max(vec3(.46),1.+amount*(litter-.5)*vec3(1.56,1.32,1.1));
    #endif
    vec3 axis=normalize(cross(dFdx(world),dFdy(world)));
    float f=dot(axis,beam);
    vec3 lightTone=mix(vec3(.62,.74,.85),vec3(1.58,1.49,1.25),smoothstep(-.3,.78,f));
    vec3 at=world+.025*axis+amount*vec3(fine,0.,grain)*.095;
    gl_FragColor=vec4(illuminate(pigment*lightTone,at,0.,f,axis),1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb=aerial(gl_FragColor.rgb);
   }`
 }
 function sow({bounds:[left,back,right,front],floorY,mask,tint}){
  const count=Math.round((64-34*fusion)*density),mat=fieldMaterial(fusion),blades=scatter(count,fusion)
  const stride=11,tiles=[],steps=1/cell
  for(let i=Math.floor(left);i<right;i++)for(let j=Math.floor(back);j<front;j++){
   const r=random(seed^Math.imul(i,39041)^Math.imul(j,55291))
   const data=[]
   for(let k=0;k<steps*steps;k++){
    const x=i+(k%steps+r(.32,.68))*cell,z=j+(Math.floor(k/steps)+r(.32,.68))*cell
    const angle=r(0,TAU),t=r(-.021,.021)
    if(x<left||x>right||z<back||z>front)continue
    const cover=sat(mask(x,z))
    if(!cover)continue
    const b=band(x,z)
    // Keep the canopy closed in hollows too. The ridge changes height and
    // hue much more than density so the swathes overlap across the slope.
    const crest=fusion?T.MathUtils.smoothstep(swell(x,z)+t*3,.48,.89):1
    const accent=1-fusion*(.26-crest*.24)
    const h=bladeHeight*(.26+.74*cover)*(1+b*1.06)*(1+fusion*(.12+.24*crest))
    const dx=(floorY(x+.076,z)-floorY(x-.076,z))/.152
    const dz=(floorY(x,z+.076)-floorY(x,z-.076))/.152
    const value=tone+b+t+fusion*(crest-.42)*.083
    const colour=green(value)
    tint?.(colour,x,z,value)
    data.push(x,floorY(x,z)-.008,z,dx,dz,h,angle,...colour,count*Math.sqrt(cover)*accent)
   }
   if(data.length)tiles.push({x:i+.5,z:j+.5,data:new Float32Array(data)})
  }
  castGrass(tiles,stride,count,mat)
  // Compact only the visible roots into a few reusable buffers. The library
  // specimen uses a single static set so it can rotate freely about its pivot.
  const radius=9,small=tiles.length<=20
  const levels=small?[]:[3,8,17,34].filter(n=>n<count)
  levels.push(count)
  const batches=levels.map((n,i)=>{
   // A batch can never receive a patch beyond this density threshold.
   const reach=i?Math.min(radius,Math.sqrt((count/levels[i-1]-1)/(fusion?.15:.47))):radius
   const capacity=(tiles.length<=100?tiles.length:Math.min(tiles.length,(Math.ceil(reach*2)+2)**2))*steps*steps
   const g=new T.InstancedBufferGeometry()
   g.setIndex(blades.index.slice(0,15*n))
   g.setAttribute('position',new T.Float32BufferAttribute(blades.offset,3))
   g.setAttribute('profile',new T.Float32BufferAttribute(blades.profile,4))
   const buffer=new T.InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride)
   if(!small)buffer.setUsage(T.DynamicDrawUsage)
   for(const [key,size,start] of [['anchor',3,0],['patchData',4,3],['color',3,7],['blades',1,10]])
    g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,size,start))
   const mesh=new T.Mesh(g,mat)
   mesh.name=fusion?'连绵草甸':'风草地';mesh.userData.grass=true;mesh.renderOrder=fusion?1:0;mesh.layers.enable(1);mesh.frustumCulled=false;scene.add(mesh)
   return {mesh,buffer,n,used:0}
  })
  const clip=new T.Matrix4(),prev=new T.Matrix4(),eye=V(),frustum=new T.Frustum(),sphere=new T.Sphere()
  sphere.radius=.19+bladeHeight*2.1
  function update(camera){
   if(!small){
    camera.updateMatrixWorld()
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    if(clip.equals(prev))return
    prev.copy(clip);frustum.setFromProjectionMatrix(clip)
    eye.setFromMatrixPosition(camera.matrixWorld)
   }
   const overview=camera?.isOrthographicCamera&&tiles.length<=100
   for(const batch of batches)batch.used=0
   for(const {x,z,data} of tiles){
    if(!small&&!overview&&(Math.abs(eye.x-x)>radius+.5||Math.abs(eye.z-z)>radius+.5))continue
    for(let k=0;k<data.length;k+=stride){
     const point=sphere.center.fromArray(data,k)
     const d2=small?0:overview?5:point.distanceToSquared(eye)
     if(!small&&(d2>=radius*radius||!frustum.intersectsSphere(sphere)))continue
     // At a steep angle the tips no longer conceal their neighbours.
     // Retain close patches below the eye, thinning only the outer ring.
     const horizontal=small?0:(point.x-eye.x)**2+(point.z-eye.z)**2
     const overhead=fusion&&!overview?T.MathUtils.smoothstep(1-horizontal/(d2+.001),.14,.72):0
     const metric=d2*(1-.67*overhead)-.28*overhead*(d2-horizontal)
     const visible=data[k+10]*(1-T.MathUtils.smoothstep(d2,25,radius*radius))/(1+.47*metric)
     let b=0
     while(batches[b].n<visible)b++
     const batch=batches[b],out=batch.buffer.array
     for(let j=0;j<10;j++)out[batch.used++]=data[k+j]
     out[batch.used++]=visible
    }
   }
   for(const {mesh,buffer,used} of batches){
    mesh.visible=!!used
    mesh.geometry.instanceCount=used/stride
    if(!used)continue
    buffer.clearUpdateRanges();buffer.addUpdateRange(0,used);buffer.needsUpdate=true
   }
  }
  if(small)update()
  return small?()=>{}:update
 }
 return {surface,sow,tint,paintGround}
}

// Preview the same brush on a low, irregular hill.
export function grasslandSample(id,params){
 const field=fieldBrush(id,params)
 const rim=a=>1+.056*cos(5*a)+.044*sin(3*a)+.022*cos(9*a)
 const mask=(x,z)=>1-Math.hypot(x/1.78,z/1.34)/rim(Math.atan2(z/1.34,x/1.78))
 const cover=(x,z)=>mask(x,z)*8
 const floorY=field.surface((x,z)=>Math.max(0,mask(x,z))*(.42+.11*cos(2.8*x+z)+.1*sin(5*z-x)),cover)
 let last=[]
 for(let j=0;j<=20;j++){
  const row=[]
  for(let i=0;i<=80;i++){
   const a=i*TAU/80,d=j/20*rim(a),x=cos(a)*d*1.78,z=sin(a)*d*1.34
   const p=V(x,floorY(x,z),z),c=field.tint(x,z,green(.36),1)
   row.push([p,c])
   if(!j||!i)continue
   const [u,A]=last[i-1],[v,B]=last[i],[w,C]=row[i-1]
   if(j>1)tri(u,v,w,A,B,C)
   tri(w,v,p,C,B,c)
  }
  last=row
 }
 litSolids()
 field.paintGround(scene.children.at(-1))
 field.sow({bounds:[-2,-1.6,2,1.6],floorY,mask:cover})
}
