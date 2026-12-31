import { readdirSync, readFileSync, statSync } from 'node:fs'
import { posix } from 'node:path'
import { checkSizes, firstPainting, images, validateOffline } from './artifacts.mjs'

const html = readFileSync('outputs/Painted-Islands.html', 'utf8')
validateOffline(html)
const files = readdirSync('dist', { recursive: true }).filter(file => statSync('dist/' + file).isFile())
const bytes = file => statSync('dist/' + file).size
const total = list => [...list].reduce((sum, file) => sum + bytes(file), 0)
const scripts = files.filter(file => file.endsWith('.js'))
if (!scripts.length) throw Error('dist 中没有 JS')
for (const file of images) {
  if (!files.includes(file)) throw Error('dist 缺少画作资源 ' + file)
}

// Model the initial page with no open dialogs. View sheets are lazy CSS
// backgrounds and the independent fallback copies load only on failures.
const entry = readFileSync('dist/index.html', 'utf8')
// The initializer constructs this module worker after decoding the first
// painting. Its shared imports are already preloaded by the page.
const worker = scripts.find(file => posix.basename(file).startsWith('generate.worker-'))
if (!worker) throw Error('dist 缺少建景 Worker')
const first = new Set(['index.html', worker, ...firstPainting])
for (const [, file] of entry.matchAll(/\b(?:src|href)=["']\.\/([^"']+)["']/gi)) first.add(file)
for (const file of files.filter(name => /\.(?:woff2|jpg)$/.test(name) && name.startsWith('assets/'))) {
  if (!html.includes(readFileSync('dist/' + file, 'base64'))) throw Error('离线字体或视角图缺失 ' + file)
}
for (const file of first) {
  if (!files.includes(file)) throw Error('dist 缺少首屏文件 ' + file)
  if (!file.endsWith('.css')) continue
  const css = readFileSync('dist/' + file, 'utf8')
  for (const [, font] of css.matchAll(/url\(\s*['"]?([^'")]+\.woff2)/gi))
    first.add(posix.join(posix.dirname(file), font))
}
for (const file of first) console.log('首屏', file, bytes(file), 'B')
console.log('自包含校验通过。dist', files.length, '个文件，JS', scripts.length, '个，首屏预计', first.size, '个')
checkSizes({ dist: total(files), js: total(scripts), first: total(first), offline: Buffer.byteLength(html) })
