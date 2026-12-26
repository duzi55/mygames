import * as T from 'three'
import {light,lightGLSL,dyeGLSL,paletteRow,occlusionVertex,occlusionFragment} from '../lighting/light.js'
import {clock,breeze,wind,gust} from '../environment/wind.js'
export const V=(...a)=>new T.Vector3(...a), C=c=>new T.Color(c)
export const {sin,cos,pow,sqrt,abs,floor,exp,min,max}=Math, TAU=2*Math.PI
let seed=369621
export function resetSeed(n=369621){seed=n}
export function r(a=0,b=1){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return a+(b-a)*seed/4294967296}
export const choose=a=>a[floor(r(0,a.length))], sat=x=>max(0,min(x,1))
export const sun=V(-.88,.65,.22).normalize()
export function palette(str){
 const cols=str.split(' ').map(s=>C('#'+s))
 return t=>{const x=sat(t)*(cols.length-1.00001),i=floor(x);return cols[i].clone().lerp(cols[i+1],x-i)}
}
export let scene=new T.Scene()
// Original painters batch into a shared target. Scope the synchronous draw
// pass so standalone assets never leave meshes or random state in a scene.
export function capture(target,draw){
 const saved={scene,seed,base,treeIndex,keep,rock}
 if(pos.length)throw Error('请先完成当前几何批次')
 scene=target
 try{return draw()}
 finally{
  ;({scene,seed,base,treeIndex,keep,rock}=saved)
  luminous.length=axes.length=draftIds.length=pos.length=colors.length=flex.length=0
 }
}
// In a perspective view, layer distant pigments towards warm paper.
export const air={value:0}
export const depthTint=`
 ${lightGLSL}
 #ifdef MOUNTAIN_MIST
 #define aerial(c) forestAir(c,world)
 vec3 forestAir(vec3 c,vec3 p){
 #else
 vec3 aerial(vec3 c){
 #endif
  float z=1./gl_FragCoord.w;
  #if defined(GRADED_SPRAYS) || defined(RIDGED_BARK)
   // Atmospheric scatter has the colour of the sky. It lifts distant
   // shadows. Occlusion comes exclusively from the light-space depth map.
   vec3 daylight=mix(vec3(.7,.79,.8),vec3(1.,.77,.58),sky.y);
   vec3 skyLight=mix(vec3(.095,.15,.24),daylight,sky.x);
   return mix(c,skyLight,1.-exp(-air*max(0.,z-6.)));
  #endif
  #ifdef MOUNTAIN_MIST
   vec3 haze=mix(vec3(.085,.4,.53),vec3(.55,.79,.82),smoothstep(32.,49.,z));
   haze=mix(haze,vec3(.98,.91,.66),smoothstep(.08,.5,normalize(p-cameraPosition).y)*.67);
   return mix(c,mix(vec3(.08,.14,.25),haze,sky.x),smoothstep(18.,45.,z));
  #endif
  float amount=air*(.235*smoothstep(1.4,10.,z)+.339*smoothstep(6.,19.,z));
  return mix(c,mix(vec3(.18,.28,.41),vec3(.99,.939,.79),sky.x),amount);
 }
`
const axes=[],pos=[],colors=[],draftIds=[],flex=[]
// Branch batches use the otherwise unused blade-flex slot as a tree index.
let treeIndex=null
export function branchOwner(index){treeIndex=index}
let base=null
export function stem(y=null){base=y}
export function heightAt(p){return base===null?0:max(0,p.y-base)}
let keep=true,rock=false
export function mineral(on){rock=on}
export function retain(v){keep=v}
// Branch batches carry palette coordinates in the colour slot, plus a
// real surface normal. Keep bark variation independent of light direction.
export function woodTone(ramp,value,axis,strength=.47){
 return {r:paletteRow(ramp),g:value,b:strength,axis}
}
export function tri(a,b,c,col,colB=col,colC=col){
 if(keep){const i=pos.length/3;draftIds.push(i,i+1,i+2)}
 if(treeIndex!==null)flex.push(treeIndex,treeIndex,treeIndex)
 else if(rock)flex.push(-1,-1,-1)
 else flex.push(heightAt(a),heightAt(b),heightAt(c))
 pos.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
 if(col.axis)axes.push(...col.axis,...colB.axis,...colC.axis)
 colors.push(col.r,col.g,col.b,colB.r,colB.g,colB.b,colC.r,colC.g,colC.b)
}
// Mark only the wick or lantern paper, never similarly coloured joinery.
const luminous=[]
export function glowing(power,draw){
 const start=pos.length/3
 draw()
 luminous.push([start,pos.length/3,power])
}
export function solids(branches=false){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
 if(branches)g.setAttribute('normal',new T.Float32BufferAttribute(axes,3))
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{...light,air,seconds:clock,windPower:wind,gustPoint:gust},
  vertexShader:`
   ${branches?occlusionVertex+dyeGLSL+'uniform vec3 beam;':''}
   attribute vec3 color;
   attribute float flex;
   varying vec3 ink;varying float stone;varying vec3 world;
   ${breeze}
   void main(){
    vec3 p=(modelMatrix*vec4(position,1.)).xyz;
    ink=color;world=p;stone=flex<0.?1.:0.;
    ${branches?'hideTree=transmission[int(flex)];p+=treeBend(p);vec3 axis=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);ink=dye(color.r,color.g+color.b*dot(axis,beam));':`if(flex>0.){
     p+=bladeBend(p,flex);
    }`}
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   ${depthTint}
   ${branches?occlusionFragment:''}
   ${branches?`
    float seed(vec2 uv){vec3 p=fract(uv.xyx*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.3);return fract((p.x+p.y)*p.z);}
    float grain(vec2 uv){
     vec2 p=floor(uv),f=smoothstep(vec2(0.),vec2(1.),fract(uv));
     return mix(mix(seed(p),seed(p+vec2(1,0)),f.x),mix(seed(p+vec2(0,1)),seed(p+1.),f.x),f.y);
    }`:''}

   varying vec3 ink;varying float stone;varying vec3 world;
   void main(){
    ${branches?'revealWolf();':''}
    gl_FragColor=vec4(illuminate(ink,world,0.,.68),1.);
    #include <colorspace_fragment>
    ${branches?`
    #ifndef RIDGED_BARK
     if(air>.01)
    #endif
    {
     vec2 bark=vec2(world.x*.71+world.z+.043*sin(4.*world.y+world.z),world.y);
     float g=grain(bark*vec2(32.,5.))+grain(bark*vec2(12.,1.6))*.65;
     float cut=floor(g*4.)/4.-.717;
     #ifdef RIDGED_BARK
      float relief=1.-smoothstep(5.,21.,1./gl_FragCoord.w);
      float ridge=grain(bark*vec2(68.,9.)+.68*cut);
      float split=smoothstep(.58,.84,ridge-.19*cut);
      gl_FragColor.rgb*=1.+relief*(.58*cut-.29*split+.06);
     #else
      gl_FragColor.rgb*=1.+air*(.42*cut-.16);
     #endif
    }`:''}
    gl_FragColor.rgb=aerial(gl_FragColor.rgb);
    if(stone>.5){
     // Quantize value along the painted surface without following the triangulation.
     vec3 c=gl_FragColor.rgb;
     float v=dot(c,vec3(.28,.61,.11))*11.;
     float aa=min(.18,.035+.45*fwidth(v));
     float painted=floor(v)+smoothstep(.5-aa,.5+aa,fract(v));
     gl_FragColor.rgb+=.72*(painted-v)/11.;
    }
   }`
 })
 if(luminous.length){
  const values=new Float32Array(pos.length/3)
  mat.uniforms.lightPower={value:luminous[0][2]}
  for(const [start,end] of luminous)values.fill(1,start,end)
  luminous.length=0
  g.setAttribute('emission',new T.BufferAttribute(values,1))
  mat.vertexShader='attribute float emission; uniform float lightPower; varying float wick;\n'+mat.vertexShader.replace('void main(){','void main(){wick=emission*lightPower;')
  mat.fragmentShader='varying float wick;\n'+mat.fragmentShader.replace('#include <colorspace_fragment>',`
   if(wick>0.)gl_FragColor.rgb=mix(gl_FragColor.rgb,ink*vec3(1.08,.92,.67)*(.68+.38*wick),min(1.,wick*1.6));
   #include <colorspace_fragment>`)
 }
 const mesh=new T.Mesh(g,mat)
 if(branches)mesh.userData.treePart='wood'
 mesh.layers.enable(1)
 const draft=new T.BufferGeometry()
 draft.setAttribute('position',g.attributes.position);draft.setAttribute('color',g.attributes.color)
 if(g.attributes.emission)draft.setAttribute('emission',g.attributes.emission)
 if(branches)draft.setAttribute('normal',g.attributes.normal)
 draft.setAttribute('flex',g.attributes.flex)
 draft.setIndex(draftIds)
 mesh.userData.draft=draft
 mesh.userData.fixed=true;scene.add(mesh)
 draftIds.length=0
 axes.length=pos.length=colors.length=flex.length=0
}
// Two-sided rigid props share one world-space solar response. The same
// geometry is available to the sun's depth pass in previews and scenes.
export function litSolids(){
 solids()
 const mesh=scene.children.at(-1)
 mesh.userData.solidOccluder=true
 mesh.material.fragmentShader=mesh.material.fragmentShader.replace(
  'gl_FragColor=vec4(illuminate(ink,world,0.,.68),1.);',`
  vec3 axis=normalize(cross(dFdx(world),dFdy(world)));
  float f=dot(axis,beam);
  vec3 tone=mix(vec3(.62,.74,.85),vec3(1.58,1.49,1.25),smoothstep(-.3,.78,f));
  gl_FragColor=vec4(illuminate(ink*tone,world+.025*axis,0.,f,axis),1.);`)
}
export function texture(size,draw,brushType,contextOptions){
 const brushSeed=seed
 const cvs=document.createElement('canvas')
 cvs.width=cvs.height=size
 draw(cvs.getContext('2d',contextOptions),size)
 const tex=new T.CanvasTexture(cvs)
 tex.userData.brushSeed=brushSeed
 if(brushType)tex.userData.brushType=brushType
 return tex
}
