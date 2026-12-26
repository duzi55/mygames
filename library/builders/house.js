import {buildHouses} from '../models/hamlet/settlement.js'

export const builders={
 house:(asset,params,content)=>buildHouses(content,asset.id.slice(6),params)
}
