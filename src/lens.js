import * as T from 'three'

// Orthographic depth is linear. A slight tilt to the focus plane keeps the
// campsite and nearest bend crisp while distant tips and near grass fall away.
export function miniature(renderer){
 const size=new T.Vector2(),focus=new T.Vector2(.5,.39)
 const stage=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
  frame:{value:null},depthMap:{value:null},focus:{value:focus},
  scale:{value:0},pixels:{value:size},blur:{value:.5}
 }
 const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
  varying vec2 v;uniform vec2 focus,pixels;
  uniform sampler2D frame,depthMap;
  uniform float scale,blur;
  vec4 sampleAt(vec2 p,float lod){return textureLod(frame,p,lod);}
  void main(){
   float z=texture2D(depthMap,v).r;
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
 let rt
 return {
  focus,
  render(world,eye,power){
   if(power===0){renderer.render(world,eye);return}
   renderer.getDrawingBufferSize(size)
   if(!rt){
    rt=new T.WebGLRenderTarget(size.x,size.y,{
     depthTexture:new T.DepthTexture(size.x,size.y,T.UnsignedIntType),
     samples:Math.min(4,renderer.capabilities.maxSamples),
     generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    })
    uniforms.frame.value=rt.texture
    uniforms.depthMap.value=rt.depthTexture
   }
   rt.setSize(size.x,size.y)
   uniforms.blur.value=power
   uniforms.scale.value=Math.min(size.x,size.y)*.017
   renderer.setRenderTarget(rt);renderer.render(world,eye)
   renderer.setRenderTarget(null);renderer.render(stage,camera)
  }
 }
}
