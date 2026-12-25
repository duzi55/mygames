// World-space air flow shared by stems, branches and their paint marks.
export const clock={value:0}
export const wind={value:.30}
export const gust={value:new Float32Array(4)}
export const breeze=`
uniform float seconds,windPower;
uniform vec4 gustPoint;
float puff(vec3 p){
 if(gustPoint.w==0.)return 0.;
 vec3 delta=p-gustPoint.xyz;
 delta.y*=.54;
 float mask=1.-smoothstep(.15,7.4,dot(delta,delta));
 float wave=.73+.28*sin(2.9*seconds-2.6*delta.x+delta.z+.34*delta.y);
 return mask*gustPoint.w*wave;
}
float currentAt(vec3 p){
 float travel=dot(p.xz,vec2(.91,.41));
 float phase=seconds*1.64-travel*1.03+p.y*.37;
 float wave=sin(phase)+.37*sin(phase*1.76+p.z*.94)+.16*sin(phase*3.1+p.x);
 float front=.5+.5*sin(.93*seconds-.71*travel+.4*sin(p.z*1.2));
 return .19+.41*front+wave*(.36+.48*front);
}
// Measure a local length on the screen. Only independent tip flutter
// fades with footprint, never the common branch sway or directed gusts.
uniform float canvasHeight;
float windDetail(vec3 world,float size){
 float depth=projectionMatrix[2].w<0.?max(.1,-(viewMatrix*vec4(world,1.)).z):1.;
 float pixels=.5*canvasHeight*projectionMatrix[1].y*size/depth;
 return mix(.22,1.,smoothstep(3.,18.,pixels));
}
vec3 treeBend(vec3 p){
 #ifdef RIGID_BOLE
  return vec3(0.);
 #endif
 float h=clamp((p.y-.87)/5.3,0.,1.1);
 float flex=p.x<0.?1.:.77;
 float sway=currentAt(p)*(.042*h+.123*h*h)*flex;
 float wave=puff(p)*(.47*h+.53*h*h)*.236;
 return vec3(.925,0.,.38)*wave+windPower*vec3(sway,-sway*sway*.57,sway*.39+.018*sin(seconds*1.99+p.x)*h);
}
vec3 bladeBend(vec3 p,float h){
 float gust=currentAt(p);
 float b=gust*.35+.085*sin(4.1*seconds-2.16*p.x+p.z*2.4);
 float angle=windPower*1.24*b*smoothstep(.0,.245,h)*windDetail(p,h);
 float lean=puff(p)*min(h*5.,1.)*.52;
 return (vec3(.90*sin(angle),cos(angle)+cos(lean)-2.,.43*sin(angle))+vec3(.925,0.,.38)*sin(lean))*h;
}
`
