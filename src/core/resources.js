export function disposeObject(root){
 const resources=new Set()
 root.traverse(o=>{
  if(!o.geometry)return
  const m=o.material
  for(const x of [o.geometry,o.userData.full,o.userData.draft,m,m.map,m.uniforms?.brush?.value,m.uniforms?.soilInk?.value,m.uniforms?.slopeInk?.value,m.uniforms?.paintAtlas?.value,o.isInstancedMesh?o:null])
   if(x)resources.add(x)
 })
 resources.forEach(x=>x.dispose())
 root.removeFromParent()
}

// Snapshot children because disposing a root detaches it from its parent.
export function clearScene(scene){
 for(const root of scene.children.slice())disposeObject(root)
}
