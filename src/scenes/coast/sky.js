import * as T from 'three'
import {light} from '../../lighting/light.js'
import {r,TAU} from '../../materials/batches.js'

// An angular relief map, not sky colours. Project groups of overlapping
// lobes and keep the foremost normal. The sun can circle the entire bay.
export function cloudRelief(){
 const w=3072,h=384,k=w/TAU
 const data=new Uint8Array(w*h*4),height=new Float32Array(w*h)
 const lobes=(x,y,radius,depth,aspect=1)=>{
  const X=x*k+w*.5,Y=y*k,R=radius*k
  for(let j=Math.max(0,Math.floor(Y-R*aspect));j<=Math.min(h-1,Y+R*aspect);j++){
   const b=(j-Y)/(R*aspect)
   for(let i=Math.floor(X-R);i<=X+R;i++){
    const a=(i-X)/R
    if(a*a+b*b>=1)continue
    const z=Math.sqrt(1-a*a-b*b)
    const index=(i+w)%w+w*j
    const front=depth+radius*z
    if(front<height[index])continue
    height[index]=front
    data[index*4]=127+123*a
    data[index*4+1]=127+123*b
    data[index*4+2]=Math.min(255,front*1530)
    data[index*4+3]=255
   }
  }
 }
 function bank(x,y,size){
  for(let i=0;i<16;i++){
   const offset=r(-1,1)
   const a=x+offset*size,b=y+size*(.08+r(.04,.8)*(1-offset*offset))
   const rad=size*r(.18,.48)
   const d=r(.003,.056)
   lobes(a,b,rad,d)
   for(let j=0;j<20;j++){
    const phi=r(0,TAU),v=rad*r(.39,1)
    const u=a+Math.cos(phi)*v,t=b+Math.sin(phi)*v*.86
    const q=rad*r(.16,.51),depth=d+rad*r(.09,.72)
    lobes(u,t,q,depth)
    if(j<6)for(let m=0;m<6;m++)lobes(u+r(-q,q),t+r(-q,q),q*r(.14,.4),depth+.54*q)
   }
  }
 }
 for(const [x,y,size] of [[-.52,.113,.182],[-.24,.119,.168],[.056,.081,.112],[.496,.13,.233],[.936,.061,.126],[1.42,.085,.248],[1.86,.06,.131],[2.32,.05,.243],[-2.97,.073,.118],[-2.49,.143,.213],[-1.91,.102,.24],[-1.31,.086,.117],[-.96,.061,.135]])bank(x,y,size)
 for(let i=0;i<480;i++){
  const x=r(-Math.PI,Math.PI),y=r(.016,.083)
  lobes(x,y,r(.012,.11),r(.04,.086),r(.04,.26))
 }
 const tex=new T.DataTexture(data,w,h)
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true
 tex.wrapS=T.RepeatWrapping
 tex.needsUpdate=true
 return tex
}

export function baySky(atlas,clouds){
 const mat=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{sky:light.sky,beam:light.beam,brush:{value:clouds},paintAtlas:{value:atlas}},
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
   }`,
  fragmentShader:`
   uniform sampler2D brush,paintAtlas;
   uniform vec3 beam,sky;
   varying vec3 ray;
   void main(){
    vec3 dir=normalize(ray);
    float theta=atan(dir.x,-dir.z),h=asin(clamp(dir.y,-1.,1.));
    vec2 p=vec2(theta,h*1.36);
    vec2 diag=vec2(.75*p.x+.63*p.y,.68*p.x-.71*p.y);
    vec2 g=texture2D(paintAtlas,diag*vec2(2.5,1.82)).rg-.5;
    vec2 fine=texture2D(paintAtlas,diag*vec2(9.5,8.27)).rg-.5;
    vec2 a=texture2D(paintAtlas,p*vec2(.795775,1.62)).rg-.5;
    vec2 b=texture2D(paintAtlas,p*vec2(2.86479,3.6)+.019*a).rg-.5;
    vec2 c=texture2D(paintAtlas,p*vec2(8.27606,9.7)).rg-.5;
    vec2 warp=.034*vec2(a.y,g.y)+.021*vec2(b.y,c.y)+.013*g+.005*fine;
    warp*=.16+.84*smoothstep(.018,.14,h);
    vec4 sampleN=texture2D(brush,vec2(.5+(theta+warp.x)/6.2831853,(p.y+warp.y)*1.2732395));
    vec3 axis=vec3(sampleN.rg*2.-1.,0.);
    axis.z=sqrt(max(0.,1.-dot(axis.xy,axis.xy)));
    vec3 tangent=vec3(cos(theta),0.,sin(theta));
    vec3 n=normalize(axis.x*tangent+cross(tangent,dir)*axis.y-dir*axis.z);
    float rough=.13*a.y+.09*b.y+.052*c.x+.184*g.x+.091*fine.x;
    float tint=dot(n,beam)*.238+.29*sampleN.b+.51*smoothstep(.034,.234,h)+rough;
    vec3 cloud=mix(vec3(.303,.449,.553),vec3(.57,.665,.707),smoothstep(.06,.47,tint));
    cloud=mix(cloud,vec3(.826,.838,.809),smoothstep(.456,.56,tint));
    cloud=mix(cloud,vec3(1.,.957,.839),smoothstep(.61,.765,tint));
    cloud+=rough*.25;
    vec3 air=mix(vec3(.445,.625,.712),vec3(.127,.43,.616),smoothstep(-.036,.275,h));
    air=mix(air,vec3(.035,.202,.372),smoothstep(.21,1.25,h));
    air+=.052*(g.x+.32*b.x+.51*b.y+.41*fine.x)*smoothstep(.008,.09,h);
    float cloudAmount=sampleN.a*smoothstep(.017,.099,h)*(1.-smoothstep(.42,.72,h));
    vec3 color=mix(air,cloud,cloudAmount);
    float sunset=pow(max(0.,dot(dir,beam)),4.);
    vec3 evening=mix(vec3(.48,.347,.462),vec3(1.,.652,.338),.12+.77*sunset);
    color=mix(color,.42*color+evening*.67,sky.y);
    vec3 night=mix(vec3(.081,.153,.252),vec3(.029,.058,.143),smoothstep(.0,.76,h));
    night+=cloudAmount*cloud*.115;
    gl_FragColor=vec4(mix(night,color,sky.x),1.);
   }`
 })
 const mesh=new T.Mesh(new T.SphereGeometry(1,48,24),mat)
 mesh.name='cloud-bank'
 mesh.frustumCulled=false
 mesh.renderOrder=30
 return mesh
}
