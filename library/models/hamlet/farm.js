import {mason,rubble} from './mason.js'
import {OAK,ROCK} from '../../../src/materials/house-paint.js'
import {facade} from './wall.js'
import {portico,hipRoof,chimney} from './tiles.js'
const sage=0x51756b,blue=0x44616a,shale=0x6b6d51
export function farm(root,mat,{seed=115,roofHeight=1,foot=0}={}){
 const m=mason(root,mat,53527+seed)
 const {local,box,brick,pick}=m
 if(foot>0)m.block(0,-foot*.5,0,8.22,foot+.088,5.56,0x978366,ROCK)
 // The half-closed shutters on the near corner frame the sunlit return.
 box(0,2.64,0,7.39,5.236,4.801,0x372c2a,OAK,0)
 local(0,0,2.742,0,()=>{
  facade(m,8.13,[
   [-2.72,1.143,.623,.959],[-.873,.328,1.403,2.244,'door'],[2.26,1.046,.872,1.157,'square',[2.887,2.38],blue],
   [-2.89,3.182,.864,1.188,'square',[2.573,2.872],shale],[-.723,3.136,.836,1.343,'arch'],[1.934,3.067,1.076,1.289,'square',[2.917,.543],sage]
  ])
  portico(m,-1.179,2.318,4.693,1.548)
  for(let j=0;j<3;j++){
   local(-.863,0,.105+j*.307,.018*j,()=>{
    const h=.342-.108*j
    brick(0,h*.5,0,1.933+j*.167,h,.446,pick(rubble),ROCK,.037)
   })
  }
 })
 local(4.065,0,0,Math.PI/2,()=>facade(m,5.484,[
  [-.821,1.17,.722,.971,'square',[2.668,2.782],shale],
  [-1.249,3.079,.841,1.219,'arch'],[1.017,3.152,.776,1.104,'square',[.053,.133],sage]
 ]))
 local(0,0,-2.742,Math.PI,()=>facade(m,8.13,[
  [-2.32,1.216,.622,.993],[1.6,1.206,.836,1.061,'square',[1.772,2.718],blue],
  [-2.637,3.16,.83,1.16,'square',[2.732,1.824],sage],[.244,3.21,.708,1.239,'arch'],[2.026,3.11,.714,1.056]
 ]))
 local(-4.065,0,0,-Math.PI/2,()=>facade(m,5.484,[
  [-1.2,1.13,.762,1.14],[.94,3.144,.859,1.256,'square',[.633,2.775],blue]
 ]))
 hipRoof(m,roofHeight)
 chimney(m,1.924,-.675,8.11+2.24*(roofHeight-1))
 m.finish('红瓦石屋')
 return mat
}
