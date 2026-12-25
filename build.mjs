// Default build: validate manifest and generate the modular web site in dist/.
// Use `npm run build:offline` when a standalone single-file HTML export is needed.
import {buildWeb} from './scripts/web.mjs'

await buildWeb()
