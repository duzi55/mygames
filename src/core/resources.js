// A scene may dispose a whole hierarchy at once. Let the individual asset
// owners release any shared buffers only after the last instance leaves.
const owners=new WeakMap()
export function shareResources(root,resources,release){
 owners.set(root,{resources,release})
}
export function disposeObject(root,shared){
 const resources=new Set(),leases=[]
 root.traverse(o=>{
  if(owners.has(o)){leases.push(owners.get(o));owners.delete(o)}
  if(!o.geometry)return
  const m=o.material
  for(const x of [o.geometry,o.userData.full,o.userData.draft,m,m.map,m.uniforms?.brush?.value,m.uniforms?.paintAtlas?.value,m.uniforms?.ink?.value,m.uniforms?.soilInk?.value,m.uniforms?.slopeInk?.value,m.uniforms?.wearInk?.value,o.isInstancedMesh?o:null])
   if(x?.dispose)resources.add(x)
 })
 for(const lease of leases)for(const resource of lease.resources)resources.delete(resource)
 resources.forEach(x=>{if(!shared?.has(x))x.dispose()})
 for(const lease of leases)lease.release()
 root.removeFromParent()
}

// Snapshot children because disposing a root detaches it from its parent.
export function clearScene(scene){
 for(const root of scene.children.slice())disposeObject(root)
}
