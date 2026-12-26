import {palette} from './batches.js'
import {fir,autumn} from './brush.js'

// The campsite is our colour key. Let species differ in the midtones
// while keeping the same pine shadows and amber sunlit edges.
const pineTint=(stops,amount)=>{
 const accent=palette(stops)
 return t=>fir(t).lerp(accent(t),amount)
}
const gold=palette('623531 904325 af5b21 c97423 de9229 efa936 f4bf54 f8d274 ffe09b')
export const palettes={
 苹果树:pineTint('18352e 2e5336 527538 83a245 bbc454 e6d56a',.85),
 红枫:autumn,白桦:autumn,黑松:fir,冷杉:fir,银杏:gold,落叶松:gold,
 栎树:pineTint('203733 33503b 627c39 8fa041 b0b254 e7ce80',.58),
 蓝杉:pineTint('162736 1c3a44 295454 447875 679891 93b4a3 c8d3a0',.48),
 云杉:pineTint('172532 254342 2c5949 407358 809e63 e3da92',.28),
 圆柏:pineTint('192835 274643 345947 476b40 8c9e56 d9d994',.32),
 山樱:palette('582537 813745 a44951 c26560 dd816f eb9c7e f6c298 ffdbaf')
}
export const spruce=palette('172938 1e3c42 265056 316967 588473 88a583 b4c398')
export const needles=palette('13232c 173337 204746 2e5a48 3d714c 638547 a7af57')
export const longleafGold=palette('662632 993822 be521a dd7521 f39d29 fbc14e ffdf89')
export const lime=palette('143236 204740 35613d 527f3f 80a244 bcca60 f1db81')

// Stable names for the colour ramps in the reduced crown data. Both the
// library models and their proxies use the same paletteRow entries.
export const crownColours={...palettes,fir,autumn,spruce,needles,longleafGold,lime}
