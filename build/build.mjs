/**
 * Build the browser half as the module-loader wrapper this deployment expects:
 *
 *   window.__ModuleLoader__.load({
 *     id: "dsh-file-manager",
 *     factory: function (require) { ... return module.exports }
 *   })
 *
 * React, ReactDOM, and the automatic JSX runtime come from the page's module
 * table; the bundle duplicates none of them. Everything else, including the
 * logic helpers, is bundled.
 */
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ENTRY = join(ROOT, 'src', 'client', 'index.jsx')
const OUT = join(ROOT, 'lib', 'client.js')
const PACKAGE_ID = 'dsh-file-manager'
const EXTERNALS = ['react', 'react-dom', 'react/jsx-runtime']

const result = await build({
  entryPoints: [ENTRY],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: ['chrome120'],
  jsx: 'automatic',
  external: EXTERNALS,
  logLevel: 'warning',
  charset: 'utf8',
})

const output = result.outputFiles?.[0]
if (output === undefined) throw new Error('esbuild produced no client output')

const wrapped = `window.__ModuleLoader__.load({
\tid: ${JSON.stringify(PACKAGE_ID)},
\tfactory: function (require) {
\t\tvar module = { exports: {} };
\t\tvar exports = module.exports;
${output.text}
\t\treturn module.exports;
\t},
});
`

await mkdir(dirname(OUT), { recursive: true })
await writeFile(OUT, wrapped, 'utf8')
console.log(`wrote ${OUT} (${Buffer.byteLength(wrapped, 'utf8')} bytes)`)
