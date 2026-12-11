// Garantit que le site reste entièrement bilingue : mêmes clés, mêmes variables, aucun texte vide.
import { readFileSync } from 'node:fs'

const load = (lang) => JSON.parse(readFileSync(new URL(`../src/i18n/locales/${lang}.json`, import.meta.url), 'utf8'))
const flatten = (node, prefix = '') =>
  Object.entries(node).flatMap(([key, value]) => (typeof value === 'object' ? flatten(value, `${prefix}${key}/`) : [[prefix + key, value]]))
const variables = (text) => [...text.matchAll(/\{\{\s*(\w+)/g)].map((m) => m[1]).sort().join()

const fr = new Map(flatten(load('fr')))
const en = new Map(flatten(load('en')))
// errors/* : sans traduction anglaise, le message du serveur (déjà en anglais) est affiché
const problems = [
  ...[...fr.keys()].filter((k) => !en.has(k) && !k.startsWith('errors/')).map((k) => `absent en anglais : ${k}`),
  ...[...en.keys()].filter((k) => !fr.has(k)).map((k) => `absent en français : ${k}`),
  ...[...fr, ...en].filter(([, text]) => !text.trim()).map(([k]) => `vide : ${k}`),
  ...[...fr].filter(([k, text]) => en.has(k) && variables(text) !== variables(en.get(k))).map(([k]) => `variables différentes : ${k}`),
]
if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`${fr.size} textes, français et anglais alignés.`)
