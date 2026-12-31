import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'
import { works } from '../src/paint.js'

const plates = ['reliefs/starry-pigment.jpg', 'reliefs/starry-layers.png']
const originals = works.map(work => 'artworks/' + work.file + '.jpg')
export const firstPainting = [originals[0], ...plates]
export const images = [...originals, ...plates, ...works.map(work => 'fallback/' + work.id + '.jpg')]

export function image(name) {
  const type = { png: 'png', jpg: 'jpeg', svg: 'svg+xml' }[name.split('.').at(-1)]
  return 'data:image/' + type + ';base64,' + readFileSync('public/' + name, 'base64')
}

export function validateOffline(html) {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  if (scripts.length !== 1 || scripts[0][1].trim() || !scripts[0][2].trim())
    throw Error('离线版需要一个内嵌的经典脚本，请检查入口替换')
  const [, , code] = scripts[0]
  try {
    new Script(code)
  } catch (error) {
    throw new SyntaxError('离线脚本语法无效 ' + error.message)
  }
  if (/\b(?:import|fetch)\s*\(\s*['"`](?!data:|blob:)/i.test(code) ||
      /\bnew\s+Worker\s*\(\s*(?:new\s+URL\s*\(\s*)?['"`](?!data:|blob:)/i.test(code) ||
      /\.(?:src|href)\s*=\s*['"`](?:\.\.?\/|\/|https?:)/i.test(code))
    throw Error('离线脚本仍有外部请求')
  // Inspect only markup and CSS. The notices include plain-text URLs and the
  // script constructs CSS strings for locally generated image previews.
  const markup = html.replace(scripts[0][0], '')
  for (const match of markup.matchAll(/\b(?:src|href|poster|srcset|data)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    const value = (match[1] ?? match[2] ?? match[3]).trim()
    if (!/^(?:data:|#)/i.test(value) || /,\s*[^,\s]+\s+[\d.]+[wx]\b/i.test(value))
      throw Error('离线 HTML 仍有外部引用 ' + match[0].slice(0, 100))
  }
  if (/@import\b/i.test(markup)) throw Error('离线 CSS 不应含有 @import')
  for (const match of markup.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) {
    if (!/^(?:data:|#)/i.test(match[1].trim())) throw Error('离线 CSS 仍有外部引用 ' + match[1].slice(0, 100))
  }
  if (!markup.includes(image('moon.svg'))) throw Error('未内嵌图标 moon.svg')
  if (!markup.includes('data:font/woff2;base64,')) throw Error('未内嵌字体')
  for (const file of images) {
    if (!code.includes(JSON.stringify(file) + ':' + JSON.stringify(image(file)))) throw Error('未内嵌资源或内容损坏 ' + file)
  }
}

// Raw bytes after the two fixes in REVIEW_2026-12-31.md. Use the same
// baseline for warnings and hard failures so small changes can't ratchet it.
export const baseline = { dist: 7367126, js: 603791, first: 2341218, offline: 8645088 }

export function checkSizes(sizes, log = console.log) {
  const failed = []
  for (const [name, base] of Object.entries(baseline)) {
    const bytes = sizes[name]
    if (!Number.isSafeInteger(bytes) || bytes <= 0) throw Error(name + ' 未找到有效产物')
    const limit = Math.floor(base * 1.10)
    const delta = (100 * (bytes / base - 1)).toFixed(2)
    const line = `${name} ${bytes} B（基线 ${base} B，变化 ${delta}%，上限 ${limit} B）`
    if (bytes > limit) failed.push(line)
    log((bytes > limit ? '::error::' : bytes > base * 1.05 ? '::warning::' : '') + line)
  }
  if (failed.length) throw Error('产物体积超限（+10%）\n' + failed.join('\n'))
}
