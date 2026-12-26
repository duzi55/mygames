import * as T from 'three'
import {cloudPaint} from '../../src/materials/cloud-paint.js'
import {bytes} from './decode.js'

export function paintCloud(record){
 const {cloud,recipe}=record
 const [low,step,buffer]=cloud.strokes
 const data=new Uint16Array(bytes(buffer))
 const anchor=[],shape=[],axes=[],pigment=[]
 for(let q=0;q<data.length;q+=13){
  const value=k=>low[k]+data[q+k]*step[k]
  anchor.push(value(0),value(1),value(2))
  axes.push(value(4),value(5),value(6))
  shape.push(value(8),value(9),value(10),Math.round(value(11)))
  pigment.push(value(3),value(7),value(12))
 }
 const density=new T.Data3DTexture(new Uint8Array(bytes(cloud.data)),...cloud.dims)
 density.format=T.RGFormat
 density.magFilter=density.minFilter=T.LinearFilter
 density.needsUpdate=true
 const field={density,lo:new T.Vector3().fromArray(cloud.origin),pitch:0,invSize:new T.Vector3().fromArray(cloud.invSize)}
 const body=cloudPaint({anchor,axes,shape,pigment},field,recipe.params,cloud.flat,cloud.broad)
 body.matrix.fromArray(cloud.transform)
 body.matrixAutoUpdate=false
 return body
}
