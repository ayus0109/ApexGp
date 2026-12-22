// Test-only bundle. Keep production free of auto-driving or debug hooks.
import { build } from 'vite'
import { resolve } from 'node:path'

await build({
  build: { outDir: resolve(process.argv[2]) },
  logLevel:'error',
  plugins:[{
    name:'benchmark-controls',
    enforce:'pre',
    transform(code,id){
      if(!id.endsWith('/src/main.js'))return
      const statement='race.step(1 / 120, command)'
      if(!code.includes(statement))throw Error('Cannot locate simulation step')
      return `import {driver} from '../tools/lap-driver.js'\n` + code.replace(statement,
        'race.step(1 / 120, driver(race)); window.testRace = race')
    },
  }],
})
