import {cirrus} from '../../src/environment/cloud.js'
import {paint} from '../../src/materials/brush.js'

export const builders={
 cloud:(a,p)=>{cirrus(paint(),p.seed)}
}
