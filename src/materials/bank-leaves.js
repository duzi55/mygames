import * as T from 'three'
import {brushEdges,coverageGLSL} from './coverage.js'
import {light,lightGLSL} from '../lighting/light.js'
import {breeze,clock,gust,wind} from '../environment/wind.js'

// World-locked sprays share the same wild grass atlas as the verge. The pigment is a plant colour, independent of the sun.
export function bankLeaves(atlas){
 return new T.ShaderMaterial({
  ...brushEdges,side:T.DoubleSide,
  uniforms:{...light,windPower:wind,seconds:clock,gustPoint:gust,
   brushSamples:{value:0},brush:{value:atlas},focal:{value:0}},
  vertexShader:`
   ${breeze}
   attribute vec4 anchor,plot,stroke;
   attribute vec3 corners;
   attribute vec2 taper;
   uniform float focal;
   varying vec3 world,facing,tint;
   varying vec2 tex;
   varying float rise;
   void main(){
    mat2 turn=mat2(plot.x,plot.y,-plot.y,plot.x);
    float d=max(.01,distance(cameraPosition,anchor.xyz));
    float pixels=focal*sqrt(length(plot.xy)*anchor.w)/d;
    float t=uv.y;
    float detail=smoothstep(13.,31.,pixels);
    vec2 axis=normal.xz;
    float id;
    vec2 across;
    float height;
    if(normal.y<0.){
     float seed=fract(stroke.w-normal.y*.619);
     float spread=smoothstep(18.+seed*12.,59.+seed*13.,pixels);
     float reach=t*(.33+.43*t)*(.6+.42*seed);
     float width=(uv.x-.5)*(.031+.039*seed)*spread*(1.16-1.06*t*t);
     across=axis*reach+vec2(-axis.y,axis.x)*width;
     height=t*(1.28-.38*seed-.37*t)-.035;
     id=-1.;
    }else{
     vec3 v=mix(corners,position,detail);
     across=v.xz-.34*mix(taper,position.xz*(1.-t),detail);
     height=v.y+.245*(1.-t);
     id=mod(floor(stroke.w)+normal.y,16.);
    }
    vec2 delta=turn*across;
    // Let the tips fall across the slope in broad swathes. Preserve the
    // flow at all distances, including when the short blades disappear.
    vec2 lean=vec2(.47+.26*sin(.73*anchor.z+anchor.x*.81),.13);
    delta+=lean*anchor.w*mix(t,t*t,detail);
    world=anchor.xyz+vec3(delta.x,height*anchor.w+dot(plot.zw,delta)-.032,delta.y);
    world+=bladeBend(anchor.xyz,anchor.w)*mix(t,t*t,detail)*.57;
    vec2 normalXZ=normalize(turn*axis)*.46-plot.zw;
    facing=normalize(vec3(normalXZ.x,1.,normalXZ.y));
    tex=id<0.?vec2(-1.,uv.x):(vec2(mod(id,4.),floor(.25*id))+.012+.976*uv)*.25;
    tint=stroke.rgb*(.88+.22*fract(stroke.w+normal.y*.17));
    rise=t;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${coverageGLSL}
   uniform sampler2D brush;
   varying vec3 world,facing,tint;
   varying vec2 tex;
   varying float rise;
   void main(){
    vec4 pigment=texture2D(brush,tex);
    if(tex.x<0.){
     float edge=abs(tex.y-.5)*2.;
     pigment=vec4(.42+.24*tex.y,.0,.0,1.-smoothstep(.86,1.,edge));
    }
    float coverage=brushCoverage(pigment.a,.34);
    float value=clamp(pigment.r/max(.32,pigment.a),.07,.98);
    float l=clamp(.18+.74*rise+.62*(value-.5),.01,1.);
    l=mix(l,floor(l*6.+.5)/6.,.58);
    vec3 n=normalize(facing);
    float f=dot(n,beam);
    vec3 ink=tint*mix(vec3(.27,.29,.33),vec3(1.32,1.26,1.14),l)*(.86+.28*value);
    gl_FragColor=vec4(illuminate(ink*(.86+.35*f),world,0.,f,n),coverage);
    #include <colorspace_fragment>
   }`
 })
}
