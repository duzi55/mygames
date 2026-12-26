import * as T from 'three'

// Orthographic depth is linear. A slight tilt to the focus plane keeps the
// campsite and nearest bend crisp while distant tips and near grass fall away.
export function miniature(renderer){
 const size=new T.Vector2(),focus=new T.Vector2(.5,.39)
 const stage=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
  frame:{value:null},depthMap:{value:null},focus:{value:focus},
  gate:{value:0},scale:{value:0},pixels:{value:size},blur:{value:.5}
 }
 const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
  varying vec2 v;uniform vec2 focus,pixels;
  uniform sampler2D frame,depthMap;
  uniform float scale,blur,gate;
  vec4 sampleAt(vec2 p,float lod){return textureLod(frame,p,lod);}
  void main(){
   float z=texture2D(depthMap,v).r;
   if(gate>0.){
    // Linear eye distance for the 0.1–80 m approach camera. Keep joinery
    // in focus and let the distant sprays merge into a softer paint layer.
    float d=8./(80.-z*79.9);
    float haze=smoothstep(14.2,20.,d);
    float lod=clamp(log2(pixels.y/960.),-.35,1.);
    float level=max(0.,lod+.36+.92*haze+.59*(1.-smoothstep(7.,10.,d)));
    vec4 ink=sampleAt(v,level);
    // The approach target has no MSAA. Resolve adjacent pixels at the
    // distant canopy only, keeping timber and the steps in focus.
    float leaves=smoothstep(13.6,15.8,d);
    if(leaves>0.){
     vec2 r=vec2(.62,.62)/pixels;
     vec4 edges=sampleAt(v+r,level)+sampleAt(v-r,level)
               +sampleAt(v+vec2(r.x,-r.y),level)+sampleAt(v+vec2(-r.x,r.y),level);
     ink=mix(ink,edges*.25,.84*leaves);
    }
    vec4 halo=sampleAt(v,clamp(lod+3.8,2.,5.));
    vec3 c=ink.rgb/max(.001,ink.a);
    c+=max(vec3(0.),halo.rgb-.28*halo.a)*.155;
    c=mix(c,vec3(.55,.48,.42),.075*haze);
    gl_FragColor=vec4(sRGBTransferOETF(vec4(c,1.)).rgb*ink.a+vec3(1.-ink.a),1.);
    return;
   }
   float target=texture2D(depthMap,focus).r;
   if(target>.99)target=.275;
   float height=(v.y-focus.y)*min(1.65,pixels.y/pixels.x);
   float away=z>.99?abs(height)*1.84:abs(height*1.87+(z-target)*4.8);
   float radius=blur*scale*smoothstep(.085,.64,away);
   float lod=max(0.,log2(max(radius*.68,1.)));
   vec4 ink=sampleAt(v,lod);
   if(radius>.4){
    for(int i=0;i<8;i++){
     float a=float(i)*.785398;
     ink+=sampleAt(v+vec2(cos(a),sin(a))*(radius*.59)/pixels,lod);
    }
    ink/=9.;
   }
   vec3 paper=vec3(1.-ink.a);
   gl_FragColor=vec4(sRGBTransferOETF(vec4(ink.rgb/max(.001,ink.a),1.)).rgb*ink.a+paper,1.);
  }`
 })
 stage.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 let rt,portrait
 return {
  focus,
  portrait(world,eye){
   renderer.getDrawingBufferSize(size)
   const width=size.x
   if(!portrait)portrait=new T.WebGLRenderTarget(width,size.y,{
    depthTexture:new T.DepthTexture(width,size.y,T.UnsignedIntType),
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
   })
   portrait.setSize(width,size.y)
   uniforms.frame.value=portrait.texture
   uniforms.depthMap.value=portrait.depthTexture
   uniforms.gate.value=1
   renderer.setRenderTarget(portrait);renderer.render(world,eye)
   renderer.setRenderTarget(null)
   renderer.render(stage,camera)
  },
  render(world,eye,power,sky){
   // A kilometre-scale sky gets its own depth range. Leave the field and
   // its near clipping plane untouched, including when recording a take.
   if(sky){
    const before=renderer.autoClear
    try{
     renderer.autoClear=true
     renderer.render(sky.scene,sky.camera)
     renderer.autoClear=false
     renderer.clearDepth()
     renderer.render(world,eye)
    }finally{renderer.autoClear=before}
    return
   }
   if(power===0){renderer.render(world,eye);return}
   renderer.getDrawingBufferSize(size)
   if(!rt){
    rt=new T.WebGLRenderTarget(size.x,size.y,{
     depthTexture:new T.DepthTexture(size.x,size.y,T.UnsignedIntType),
     samples:Math.min(4,renderer.capabilities.maxSamples),
     generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    })
   }
   uniforms.frame.value=rt.texture
   uniforms.depthMap.value=rt.depthTexture
   uniforms.gate.value=0
   rt.setSize(size.x,size.y)
   uniforms.blur.value=power
   uniforms.scale.value=Math.min(size.x,size.y)*.017
   renderer.setRenderTarget(rt);renderer.render(world,eye)
   renderer.setRenderTarget(null);renderer.render(stage,camera)
  }
 }
}
