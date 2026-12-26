export const dabGLSL=`
float fleck(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);return fract((v.x+v.y)*v.z);
}
float dab(vec2 p){
 vec2 b=floor(p),t=smoothstep(vec2(0.),vec2(1.),fract(p));
 return mix(mix(fleck(b),fleck(b+vec2(1,0)),t.x),mix(fleck(b+vec2(0,1)),fleck(b+1.),t.x),t.y);
}
`
export const grainGLSL=`${dabGLSL}
float brush(vec2 p){
 p+=dab(p*.54)*.7;
 return .52*dab(p)+.31*dab(p*2.7)+.17*dab(p*7.);
}
`
