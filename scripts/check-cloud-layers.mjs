import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {options} from './options.mjs'

const bundle=await build({...options,format:'esm',entryPoints:['src/environment/cloud-layers.js']})
const {cloudLayers,cloudProfiles,condensationLevel}=await import(
 'data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const {sun,dry,layers,shallow,veils,sheet}=cloudProfiles
const types=air=>cloudLayers(air).layers.map(layer=>layer.genus)

assert.deepEqual(condensationLevel({temperature:16,dewPoint:16,pressure:1000}),
 {height:0,temperature:16,pressure:1000})
assert.equal(condensationLevel({temperature:15,dewPoint:16}).height,0)
assert.throws(()=>condensationLevel({temperature:25}),RangeError)
assert.throws(()=>condensationLevel({temperature:25,dewPoint:18,pressure:0}),RangeError)
// MetPy's lcl() documentation example and test_lcl use moist heat capacity.
const ref=condensationLevel({temperature:33,dewPoint:28,pressure:943})
assert(Math.abs(ref.temperature-26.7592)<.05&&Math.abs(ref.pressure-877.0335)<1)
const warm=condensationLevel({temperature:30,dewPoint:20,pressure:1000})
assert(Math.abs(warm.temperature-17.662)<.1&&Math.abs(warm.pressure-864.213)<1.5)
let last=Infinity
for(let dewPoint=-12;dewPoint<=25;dewPoint++){
 const lcl=condensationLevel({temperature:25,dewPoint})
 assert(lcl.height<last&&lcl.height>=0)
 last=lcl.height
}
assert.deepEqual(types(sun),['Cu'])
assert.deepEqual(types(dry),[])
assert.deepEqual(types({...sun,thermal:0}),[])
assert.deepEqual(types({...sun,lapse:4}),[])
assert.deepEqual(types({...sun,cap:cloudLayers(sun).lcl.height-1}),[])
assert.equal(cloudLayers(sun).layers[0].asset,'sky.cumulus')
const low=cloudLayers(shallow).layers[0]
assert.equal(low.asset,'sky.fair')
assert.equal(low.base,762)
assert(low.base+low.depth<=shallow.cap)
assert.deepEqual(types(sheet),['St'])
assert.deepEqual(types({...sheet,sheet:{...sheet.sheet,rh:95}}),[])
assert.deepEqual(types({...sheet,sheet:{...sheet.sheet,inversion:0}}),[])
assert.deepEqual(types(veils),['Ci'])
assert.deepEqual(types(layers),['Cu','Ci'])
assert.deepEqual(cloudLayers(layers).layers.map(l=>l.base),[1524,7925])
assert.deepEqual(types({...layers,cap:400}),['Ci'])
for(const patch of [{rhi:94},{rhi:100},{iceSeeded:false},{temperature:-13},{amount:0}]){
 assert.deepEqual(types({...layers,upper:{...layers.upper,...patch}}),['Cu'])
}
for(const air of Object.values(cloudProfiles)){
 const data=cloudLayers(air)
 assert.deepEqual(cloudLayers(air),data)
 assert(data.layers.every(l=>l.base>=0&&l.depth>0&&l.amount>0&&l.amount<=1))
 console.log(air.label,'LCL',Math.round(data.lcl.height),'m',data.layers.map(l=>l.genus+' '+Math.round(l.base)+' m').join(' + '))
}
