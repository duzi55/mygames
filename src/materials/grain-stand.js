import * as T from 'three'
import {texture} from './batches.js'
import {dabGLSL} from './grain.js'
import {brushEdges,coverageGLSL} from './coverage.js'
import {light,lightGLSL} from '../lighting/light.js'
import {breeze,clock,gust,wind} from '../environment/wind.js'

// Sixteen cuts of grain, grown from the same clumps as the stems. The
// texture holds pigment, ear marks and dry flecks. No view or sun is baked
// into it. The silhouette is left transparent between the topmost awns.
function grainCuts(seed){
 let state=seed
 const r=(lo=0,hi=1)=>lo+(hi-lo)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 return texture(1024,(c,size)=>{
  const step=size/4
  const paint=(tone,head=0,scratch=.5)=>`rgb(${Math.round(tone*255)} ${Math.round(head*255)} ${Math.round(scratch*255)})`
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
   c.save()
   c.translate(step*col,step*row);c.scale(step,step)
   c.beginPath();c.rect(.016,.012,.968,.988);c.clip()
   const turn=r(-.052,.052),phase=r(0,6.28),edge=row<2
   function draw(x,h,w,dx,tone,head){
    const y=1.07-h,tip=x+dx,k=r(-.022,.022)
    c.fillStyle=paint(tone,0,r(.18,.84))
    c.beginPath()
    c.moveTo(x-w,1.08)
    c.quadraticCurveTo(x+k+dx*.26-w,y+h*.41,tip,y)
    c.lineTo(tip+w*.58-dx*.41,y+h*.26)
    c.lineTo(tip+w*.86-dx*.24,y+h*.19)
    c.quadraticCurveTo(x+dx*.26+w+k,y+h*.49,x+w,1.08)
    c.fill()
    if(!head)return
    c.save();c.translate(tip,y+.063);c.rotate(Math.atan(dx*1.9))
    c.fillStyle=paint(.68,.72,r(.52,.86))
    for(let i=0;i<7;i++){
     const s=i%2?-1:1,y=-.011*i,a=s*r(.013,.021)*(1-.087*i)
     c.beginPath();c.moveTo(0,y)
     c.quadraticCurveTo(a,y-.01,a,y-.031);c.lineTo(0,y-.019)
     c.fill()
    }
    c.restore()
   }
   for(let i=0;i<10;i++){
    const x=.06+.098*i+r(-.036,.036)
    const top=r(.832,1.019)-.38*(x-.5)**2+.052*Math.sin(x*14+phase)
    const bend=turn+r(-.054,.054),load=r(.28,.72)
    if(!edge)draw(x,top*.645,.071,bend,load,false)
    // The two rows for exposed edges have air between stems right
    // down to ground level. Close rows keep a continuous core.
    if(edge&&i%2===0)continue
    for(let j=0;j<(edge?5:16);j++){
     const u=r(-.113,.113)
     draw(x+u,Math.min(1.045,top+r(-.235,.03)),edge?r(.008,.023):r(.004,.014),
      bend+u*.46+r(-.031,.031),load+r(-.218,.224),j===3||j===11)
    }
   }
   c.restore()
  }
 })
}

export function standPaint(seed,{slopeInk,soilBounds,brush}){
 return new T.ShaderMaterial({
  ...brushEdges,side:T.DoubleSide,
  uniforms:{...light,windPower:wind,seconds:clock,gustPoint:gust,brushSamples:{value:0},
   ink:{value:grainCuts(seed)},slopeInk,soilBounds,brush,focal:{value:0},reach:{value:1}},
  vertexShader:`
   ${breeze}
   attribute vec4 anchor,plot,stroke;
   attribute vec3 corners;
   attribute vec2 taper;
   uniform float focal,reach;
   varying vec3 point,facing;
   varying vec4 pigment;
   varying vec2 cut;
   varying vec3 section;
   void main(){
    mat2 turn=mat2(plot.x,plot.y,-plot.y,plot.x);
    float t=uv.y;
    float range=max(.01,distance(anchor.xyz,cameraPosition));
    float level=smoothstep(3.6,14.8,range/reach);
    float h=anchor.w*mix(.158,1.,level);
    float width=length(plot.xy);
    float fine=1.-smoothstep(.39,.862,width);
    float pixels=focal*min(1.42,sqrt(width*anchor.w))/range;
    float detail=smoothstep(13.,23.,pixels);
    vec3 vertex=mix(corners,position,detail);
    vec2 sideCut=mix(taper,position.xz*(1.-t),detail);
    vec2 offset=turn*(vertex.xz-fine*.72*sideCut);
    float bend=mix(t,t*t,detail);
    vec2 flow=vec2(stroke.x,.073*stroke.y)*bend;
    vec3 rest=anchor.xyz+vec3(offset.x,vertex.y*h+dot(offset,plot.zw)-.044,offset.y);
    float wave=currentAt(vec3(anchor.x,0.,anchor.z));
    point=rest+vec3(flow.x,0.,flow.y)+vec3(.26,-.029,.09)*windPower*wave*bend;
    vec2 side=normalize(turn*normal.xz);
    facing=normalize(vec3(side.x*.41-plot.z,.89,side.y*.41-plot.w));
    float id=mod(stroke.z+normal.y,8.)+8.*step(.51,fine);
    // Keep the next tile's dark roots out of the mipmapped tips.
    cut=(vec2(uv.x,.008+.974*uv.y)+vec2(mod(id,4.),floor(id/4.)))*.25;
    // Seen across the crop we read the shaded stems. Looking
    // down, overlapping heads close into a continuous coat of paint.
    // No orientation is changed to achieve this.
    vec3 ground=normalize(vec3(-plot.z,1.,-plot.w));
    float above=dot(ground,(cameraPosition-anchor.xyz)/range);
    section=vec3(vertex.y*h,fine,smoothstep(.239,.77,above));
    pigment=vec4(t,stroke.y,stroke.w,range);
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${coverageGLSL}
   ${dabGLSL}
   uniform sampler2D ink,slopeInk,brush;
   uniform vec4 soilBounds;
   varying vec3 point,facing;
   varying vec4 pigment;
   varying vec2 cut;
   varying vec3 section;
   void main(){
    vec4 blade=texture2D(ink,cut);
    // Canvas mips average transparent black into a distant tuft.
    // Recover its pigment before mixing it with the rest of the field.
    blade.rgb=clamp(blade.rgb/max(.14,blade.a),0.,1.);
    float edge=abs(fract(cut.x*4.)-.5);
    float fine=section.y;
    float split=(blade.r-.52)*.88+(blade.b-.5)*.42;
    float roots=smoothstep(-.016,.31,section.x+.26*split);
    float bristle=smoothstep(.38,.94,split+.43+roots*.73);
    float clear=1.-smoothstep(.84,.992,pigment.x-.121*split);
    float cover=blade.a*(1.-smoothstep(.25,.484,edge))*clear;
    float coverage=brushCoverage(cover*(.42+.58*bristle),.47-.17*fine);
    float t=pigment.x;
    float far=smoothstep(8.,39.,pigment.w);
    vec2 p=point.xz;
    vec2 chart=(p-soilBounds.xy)*soilBounds.zw;
    vec3 soil=texture2D(slopeInk,chart).rgb;
    float d=dab(p*vec2(.43,.77));
    float band=dab(p*vec2(.071,.181)+d*.16);
    float fleck=(blade.r-.5)*.66+(blade.b-.5)*.28;
    float crest=smoothstep(.015,.85,t+.26*fleck);
    float top=smoothstep(.49,.98,t+.185*fleck);
    float grain=smoothstep(.17,.68,blade.g);
    vec3 ripe=mix(vec3(.817,.561,.227),vec3(1.,.772,.362),band);
    float strip=dab(vec2(.144*p.x,.473*p.y-.187*p.x)+.12*d);
    vec3 base=mix(ripe,soil,.73*pigment.z);
    base+=vec3(.149,.174,.099)*(strip-.52)+vec3(.143,.16,.106)*(band-.61);
    // Read a single sunlit swath in the distance. Let the dark
    // undergrowth show only through the nearer, open sides.
    float low=mix(.6,.78,smoothstep(9.,42.,pigment.w))-.253*fine;
    vec3 color=mix(vec3(.371,.202,.09),base,mix(low,1.,crest));
    color+=vec3(1.,.848,.484)*(.336*fleck+.044*pigment.y+.054*(d-.5)+.064*top);
    color+=grain*vec3(.091,.087,.057);
    vec3 n=normalize(facing);
    float sun=clamp(dot(n,beam)*.61+.39*beam.y+.29,0.,1.);
    float daylight=sun*(1.-shadowAt(point+vec3(0.,.079+.43*section.z,0.)));
    color*=.78+.247*daylight;
    color=mix(color,base*(.877+.13*daylight),far*(.65-.16*fine));
    // Root and shoulder share a dark broken stroke, even at walking
    // distance from the next bend.
    float heel=(1.-smoothstep(.246,.842,t+.21*fleck))*fine;
    vec3 leaf=mix(vec3(.202,.171,.083),vec3(.495,.385,.15),band);
    vec3 foot=mix(base*(.893+.129*daylight),leaf,fine*mix(.693,.179,far));
    color=mix(foot,color,(.28+.72*roots)*(1.-.318*heel));
    color+=vec3(.256,.203,.159)*heel*fleck;
    // Interleaved stems occlude the light at the base of each sheaf.
    // From above only the crown is visible, even on a steep grade.
    float occlusion=(1.-smoothstep(.16,.59,t+.18*fleck))*(1.-smoothstep(10.,26.,pigment.w));
    color*=1.-vec3(.37,.435,.49)*occlusion*(1.-section.z);
    vec2 scumble=mat2(.939,.344,-.344,.939)*p;
    float fibre=texture2D(brush,scumble*vec2(.058,.252)).g-.407;
    vec3 crown=base+vec3(1.,.801,.37)*(.87*fibre+.18*(d-.5)+.07*fleck);
    color=mix(color,crown*(.806+.202*daylight),section.z*.824);
    float haze=.88*smoothstep(67.,321.,pigment.w);
    color=mix(color,mix(vec3(.349,.446,.333),vec3(.361,.531,.618),smoothstep(118.,363.,pigment.w)),haze);
    gl_FragColor=vec4(wash(color,daylight,1.),coverage);
   }`
 })
}
