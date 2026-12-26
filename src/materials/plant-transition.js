import {brushEdges} from './coverage.js'

// Compose the same coverage calculation with both live shaders and the
// catalogue's precompiled material records. Keep all vertices at full size,
// including the trunk. The solar pass uses its own constant silhouette.
export function blendPlant(material,panel=false){
 if(material.uniforms.plantOpacity)return
 const ink=!!material.uniforms.brushSamples
 if(!ink){
  material.uniforms.brushSamples={value:0}
  Object.assign(material,brushEdges)
 }
 material.uniforms.plantOpacity={value:1}
 material.fragmentShader=`
  #define main drawPlant
  ${material.fragmentShader}
  #undef main
  uniform float plantOpacity;
  ${ink?'':'uniform int brushSamples;'}
  void main(){
   drawPlant();
   if(plantOpacity<1.){
    // The threshold is attached to the plant. A single-sample buffer
    // must not punch out the whole opaque part in a single frame.
    vec3 q=fract(floor(${panel?'point':'world'}*137.)*vec3(.1031,.103,.0973));
    q+=dot(q,q.yxz+33.33);
    float grain=fract((q.x+q.y)*q.z);
    if(brushSamples==0){
     if(grain>plantOpacity)discard;
    }else{
     float variation=1.6*plantOpacity*(1.-plantOpacity);
     gl_FragColor.a*=clamp(plantOpacity+variation*(grain-.5),0.,1.);
    }
   }
  }`
}
