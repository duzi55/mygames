import * as T from 'three'

// Keep the ground camera's framing and world pose, including a parent rig or
// tiled view offset. The separate depth range resolves paint at km distances.
export function skyCamera(source,target=new T.PerspectiveCamera()){
 if(!source.isPerspectiveCamera||source===target)throw new TypeError('远景需要独立的透视相机')
 source.updateWorldMatrix(true,false)
 target.copy(source,false)
 source.matrixWorld.decompose(target.position,target.quaternion,target.scale)
 target.near=1200
 target.far=72000
 target.updateProjectionMatrix()
 target.updateMatrix()
 target.updateMatrixWorld(true)
 return target
}
