import {spawnSync} from 'node:child_process'
import {writeFileSync,existsSync} from 'node:fs'
if(existsSync('.env.test'))process.loadEnvFile('.env.test')
const r=spawnSync(process.execPath,['--test','--test-reporter=spec','tests/unit/ui.test.mjs','tests/integration/sql.test.mjs','tests/integration/danh-gia.test.mjs','tests/e2e/claim.test.mjs'],{encoding:'utf8',env:{...process.env,TZ:'Asia/Ho_Chi_Minh',NO_COLOR:'1'}})
if(r.error)throw r.error
const log=r.stdout+r.stderr
writeFileSync('docs/test-results.txt',log.replaceAll(process.cwd(),'.'))
console.log(log)
process.exitCode=r.status||(/ℹ skipped [1-9]/.test(log)?1:0)
