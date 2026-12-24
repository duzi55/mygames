// Synchronous registry for offline HTML and source-level test harnesses.
// Pages uses the same five modules as separate entry points.
import * as trees from './plans/trees.js'
import * as forest from './plans/forest.js'
import * as camp from './plans/camp.js'
import * as meadow from './plans/meadow.js'
import * as shrine from './plans/shrine.js'
export const plans={trees,forest,camp,meadow,shrine}
