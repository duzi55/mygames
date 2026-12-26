// A whole load of gouache, a broken edge and a few trailing bristles.
// Both terrain coats and roads choose the pigment at the centre of a mark.
export function dryStroke(ctx,x0,z0,unit,bristleMin,r,compact=false){
 return function stroke(x,z,len,span,angle,tint,alpha){
  ctx.save();ctx.translate((x-x0)*unit,(z-z0)*unit);ctx.rotate(angle)
  ctx.globalAlpha=alpha;ctx.fillStyle=tint
  const u=len*unit,v=span*unit,arch=r(-.38,.38)
  ctx.beginPath()
  // Tiny dry chips occupy only a few texels. Keep their slanted ends but
  // skip subpixel bristles and the full outline used by broad marks.
  if(compact&&u<16&&v<4){
   ctx.moveTo(-.53*u,-.33*v);ctx.lineTo(.46*u,-.43*v)
   ctx.lineTo(.39*u,.41*v);ctx.lineTo(-.43*u,(.33+arch)*v)
   ctx.fill();ctx.restore()
   return
  }
  for(const dir of [1,-1])for(let j=0;j<=10;j++){
   const d=(j*.2-1)*dir,t=1-d*d
   ctx.lineTo(d*u*.5+r(-.09,.09)*u,v*(arch*t+dir*(.21+.27*t)+r(-.14,.12)))
  }
  ctx.closePath();ctx.fill()
  if(span>bristleMin&&(!compact||v>5))for(let i=0;i<5;i++){
   const side=r(-.58,.58)
   ctx.globalAlpha=alpha*r(.23,.78)
   ctx.fillRect(u*r(-.74,-.19),v*side,u*r(.38,1.14),v*r(.022,.084))
  }
  ctx.restore()
 }
}
