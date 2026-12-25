import {shrine} from './shrine.js'
export function build(season){
 const seasonPaint=shrine()
 seasonPaint.apply(season)
 return {seasonPaint}
}

export const view={gate:true,homeTilt:.47,shadowSpan:26}
