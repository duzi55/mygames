import * as T from 'three'

// Keep the normal depth test. On an opaque multisampled surface alpha
// selects samples, each carrying the full brush colour. Transparent previews
// also blend at the boundary to keep RGB premultiplied over the paper.
const multisampled=new WeakMap()
export const brushEdges={
 alphaToCoverage:true,blending:T.CustomBlending,
 blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
 onBeforeRender(renderer){
  if(!multisampled.has(renderer))multisampled.set(renderer,renderer.getContextAttributes().antialias)
  const target=renderer.getRenderTarget()
  const msaa=target?target.samples>1:multisampled.get(renderer)
  const opaque=msaa&&renderer.getClearAlpha()===1
  this.uniforms.brushSamples.value=opaque?2:msaa?1:0
  this.blendSrc=opaque?T.OneFactor:T.SrcAlphaFactor
  this.blendDst=opaque?T.ZeroFactor:T.OneMinusSrcAlphaFactor
 }
}
export const coverageGLSL=`
 uniform int brushSamples;
 float brushCoverage(float mask,float cut){
  // A single-sample depth buffer must not let faint edges hide the next
  // branch. Keep its solid core and feather only a narrow inner lip.
  if(brushSamples==0){
   if(mask<cut)discard;
   return mix(.78,1.,smoothstep(cut,cut+.12,mask));
  }
  if(mask<cut-.35)discard;
  float area=smoothstep(cut-.35,cut+.35,mask);
  // In a transparent preview both coverage and blending multiply opacity.
  return brushSamples==1?sqrt(area):area;
 }
`
