import {treeRow} from '../scenes.js'
import {forestTrees} from '../../presets/风格化的树/forest.js'
import {longleaf} from '../../presets/风格化的树/longleaf.js'
import {trees} from '../../presets/风格化的树/trees.js'

export const treeForms={
 longleaf:(a,p)=>longleaf({...p,height:p.canopy}),
 tree:(a,p)=>{forestTrees(()=>0,[treeRow({id:a.id,...p})])},
 signature:(a,p)=>{trees(true,a.part,p.seed)}
}
