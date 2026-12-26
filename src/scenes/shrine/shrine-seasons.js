import {paletteRow} from '../../lighting/light.js'
import {palette,sat} from '../../materials/batches.js'

// Use the same ramps for the live canopy lighting and ground brushwork.
function ramp(stops){
 const sample=palette(stops)
 const table=new Float32Array(256*3)
 for(let i=0;i<256;i++)sample(i/255).toArray(table,i*3)
 return {table,sample}
}
const blossom=ramp('553346 93455c bf667d e88c99 f9abb0 ffcac4 ffe1d4 fff6e7')
const buds=ramp('234039 47633d 6f893f 9eb94f c2ce62 dddf88 f7eda9')
const leafy=ramp('102c31 174538 236142 408448 71a543 a1c45a dce183')
const shade=ramp('10272b 183932 1c5441 2e7151 568f4a 8bb353 cad776')
const snow=ramp('21374b 35536a 577691 92aabd b8cfdd d7e6ef eef5f6 fffdf1')
const pineSnow=ramp('102733 183940 254e53 3b666b 789ca4 b7d2db e6f5fb fffefa')
const frost=ramp('304c61 6e8a9e b7ccd7 d1e5ef e5eff6 fffff8')
// A species always uses one ramp, independent of its planting position.
const stone={winter:pineSnow}
const palettes={
 'tree.longleaf':{spring:buds,summer:leafy,winter:snow},
 'tree.maple':{spring:buds,summer:shade,winter:snow},
 'tree.silver-birch':{spring:buds,summer:leafy,winter:snow},
 shrubs:{spring:blossom,summer:leafy,winter:pineSnow},
 'tree.pine':{winter:pineSnow},
 meadow:{spring:buds,summer:leafy,winter:frost},
 'nature.boulder':stone,'nature.shale':stone
}

export function seasonalPaint(){
 const channels=new Map(),progress={value:1},frost={value:0}
 let current='autumn',started=0,fromFrost=0,toFrost=0
 // Blend the colours AFTER sampling each ramp with the current solar
 // lighting. Palette indices themselves must never be interpolated.
 const weights={value:new Float32Array([0,0,1,0])}
 const startWeights=weights.value.slice()
 const seasons=['spring','summer','autumn','winter']
 function canopy(material,id){
  const colour=palettes[id]
  const swatch=key=>colour[key]?'dye('+paletteRow(colour[key].sample)+'.0,tone)':'col'
  material.uniforms.seasonWeights=weights
  material.vertexShader='uniform vec4 seasonWeights;\n'+material.vertexShader.replace(
   'col=dye(ink.x,paint+ink.z);',`
    float tone=paint+ink.z;
    col=dye(ink.x,tone);
    vec3 buds=${swatch('spring')};
    ${id==='tree.longleaf'?`
     float spray=.12*sin(3.*anchor.x+2.*anchor.y-anchor.z)+.09*sin(4.*anchor.z-3.*anchor.y+anchor.x);
     // Keep flowers attached to the same sprays as the sun moves.
     float bloom=smoothstep(.32,.58,ink.y+ink.z+spray);
     buds=mix(buds,dye(${paletteRow(blossom.sample)}.0,tone),bloom);
    `:''}
    col=seasonWeights.x*buds+seasonWeights.y*${swatch('summer')}+
        seasonWeights.z*col+seasonWeights.w*${swatch('winter')};
   `)
 }
 function blend(t){
  progress.value=t
  frost.value=fromFrost+(toFrost-fromFrost)*t
  for(let i=0;i<4;i++)weights.value[i]=startWeights[i]*(1-t)+(seasons[i]===current?t:0)
 }
 function collect(attribute,role){
  if(!attribute||channels.has(attribute))return
  const source=attribute.array.slice()
  const values=new Uint8Array(attribute.count)
  for(let i=0;i<values.length;i++){
   const j=i*3
   const lum=Math.sqrt(.38*source[j]+.49*source[j+1]+.13*source[j+2])
   values[i]=Math.round(255*sat((lum-.10)/.77))
  }
  channels.set(attribute,{source,values,role,target:attribute.clone()})
 }
 // Interpolate in linear colour space on the GPU. Only upload new colours
 // when the user chooses a season, even if the transition spans many frames.
 function register(root,role){
  root.traverse(({material,geometry,userData})=>{
   if(material?.uniforms?.frostLevel)material.uniforms.frostLevel=frost
   if(!palettes[role]||!geometry)return
   if(userData.treePart==='crown'){
    canopy(material,role)
    return
   }
   const ground=role==='meadow'||role.startsWith('nature.')
   const names=(ground?['ink','color','shade','light']:['ink']).filter(n=>geometry.attributes[n])
   if(!names.length)return
   for(const geo of [geometry,userData.draft]){
    if(!geo)continue
    for(const name of names){
     const attr=geo.attributes[name]
     collect(attr,role)
     geo.setAttribute('next_'+name,channels.get(attr).target)
    }
   }
   // Several patches can share a single material.
   if(material.uniforms.seasonMix)return
   material.uniforms.seasonMix=progress
   const shader=material.vertexShader,start=shader.indexOf('void main()')
   let main=shader.slice(start)
   for(const name of names){
    main=main.replace(new RegExp('\\b'+name+'\\b','g'),`seasonColour(${name},next_${name})`)
   }
   material.vertexShader=shader.slice(0,start)+`
    uniform float seasonMix;
    vec3 seasonColour(vec3 a,vec3 b){
     return seasonMix>=1. ? b : mix(a,b,seasonMix);
    }
   `+
    names.map(n=>'attribute vec3 next_'+n+';\n').join('')+main
  })
 }
 function apply(season,animate=false){
  if(current===season)return
  startWeights.set(weights.value)
  current=season
  fromFrost=frost.value
  toFrost=season==='winter'?1:0
  for(const [attr,{source,values,role,target}] of channels){
   const table=palettes[role][season]?.table,dst=target.array
   // A new choice can interrupt a fade. Start with exactly the visible mix.
   if(progress.value===1)attr.array.set(dst)
   else for(let i=0;i<dst.length;i++)attr.array[i]+=(dst[i]-attr.array[i])*progress.value
   attr.needsUpdate=true
   if(!table)dst.set(source)
   else{
    const amount=role==='meadow'&&season!=='winter'?.56:1
    for(let i=0;i<values.length;i++){
     const j=i*3,k=values[i]*3
     for(let c=0;c<3;c++)dst[j+c]=source[j+c]*(1-amount)+table[k+c]*amount
    }
   }
   target.needsUpdate=true
  }
  started=performance.now()
  blend(animate?0:1)
 }
 function tick(now){
  if(progress.value===1)return false
  const t=sat((now-started)/1400)
  blend(t*t*(3-2*t))
  return t<1
 }
 // The same shader blend is used for a live change and a seekable take.
 // Only changing the two endpoints needs a colour upload. A scrub within
 // the same pair updates uniforms, even when the playhead moves backwards.
 function capture(){
  const initial=current,position=progress.value,age=performance.now()-started
  const saved={fromFrost,toFrost,weights:startWeights.slice()}
  const interrupted=position<1?[...channels.keys()].map(attr=>attr.array.slice()):null
  let pair=null
  function restore(){
   if(interrupted)started=performance.now()-age
   if(!pair)return
   blend(1);apply(initial)
   if(interrupted){
    let index=0
    for(const attr of channels.keys()){
     attr.array.set(interrupted[index++]);attr.needsUpdate=true
    }
    startWeights.set(saved.weights);fromFrost=saved.fromFrost;toFrost=saved.toFrost
    started=performance.now()-age;blend(position)
   }
   pair=null
  }
  return {initial,restore,sample(cue){
   if(!cue){restore();return}
   const {from,to,mix}=cue
   if(!pair||pair.from!==from||pair.to!==to){
    blend(1);apply(from)
    if(from!==to)apply(to)
    pair={from,to}
   }
   blend(from===to?1:mix)
  }}
 }
 return {register,apply,tick,capture}
}
