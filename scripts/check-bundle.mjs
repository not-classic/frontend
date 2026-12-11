// Budget de performance : ce que télécharge un visiteur à l'ouverture du site (après npm run build). Échoue si dépassé.
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const BUDGET_KB = { entry: 235, total: 900 }
const assets = new URL('../dist/assets/', import.meta.url)
const size = (file) => gzipSync(readFileSync(new URL(file, assets))).length / 1024
const scripts = readdirSync(assets).filter((f) => f.endsWith('.js'))
const entry = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8').match(/assets\/(index-[^"]+\.js)/)?.[1]
const measured = { entry: size(entry), total: scripts.reduce((sum, f) => sum + size(f), 0) }

let failed = false
for (const [name, kb] of Object.entries(measured)) {
  const over = kb > BUDGET_KB[name]
  failed ||= over
  console.log(`${over ? '✗' : '✓'} ${name === 'entry' ? 'JavaScript initial' : 'JavaScript total'} : ${kb.toFixed(0)} Ko gzip (budget ${BUDGET_KB[name]} Ko)`)
}
process.exit(failed ? 1 : 0)
