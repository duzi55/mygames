import {cirrus} from '../../src/cloud.js'
import {paint} from '../../presets/风格化的树/trees.js'

export const builders={
 cloud:(a,p)=>{cirrus(paint(),p.seed)}
}
