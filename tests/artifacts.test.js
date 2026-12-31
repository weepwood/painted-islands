import { test } from 'node:test'
import assert from 'node:assert/strict'
import { baseline, checkSizes, image, images, validateOffline } from '../scripts/artifacts.mjs'

test('all four raw size budgets warn above 5% and fail above 10%', () => {
  for (const [name, base] of Object.entries(baseline)) {
    const run = bytes => {
      const lines = []
      checkSizes({ ...baseline, [name]: bytes }, line => lines.push(line))
      return lines.filter(line => line.startsWith('::warning::'))
    }
    assert.deepEqual(run(Math.floor(base * 1.05)), [])
    assert.equal(run(Math.floor(base * 1.05) + 1).length, 1)
    assert.equal(run(Math.floor(base * 1.10)).length, 1)
    assert.throws(() => run(Math.floor(base * 1.10) + 1), new RegExp('超限[\\s\\S]*' + name))
    assert.throws(() => run(0), /未找到有效产物/)
  }
})

test('portable HTML rejects relative, external and module references before publishing', () => {
  const script = '<script>void 0</script>'
  for (const fragment of [
    '<img src=artworks/x.jpg>', "<img src = '../missing'>", '<link HREF="//example.invalid/a">',
    '<video poster="/art.jpg">', '<source srcset="a.jpg 1x, b.jpg 2x">',
    "<style>p { background:url( './image.jpg' ) }</style>", '<style>@import "theme.css"</style>',
    '<style>p { background:url(https://example.invalid/image.jpg) }</style>',
  ]) assert.throws(() => validateOffline(fragment + script), /外部引用|@import/)
  assert.throws(() => validateOffline('<script type="module" src="./index.js"></script>'), /经典脚本/)
  assert.throws(() => validateOffline('<script>import("./chunk.js")</script>'), /外部请求/)
  assert.throws(() => validateOffline('<script>image.src="./art.jpg"</script>'), /外部请求/)
  assert.throws(() => validateOffline('<script>new Worker("./worker.js")</script>'), /外部请求/)
  assert.throws(() => validateOffline('<script>new Worker(new URL("worker.js", base))</script>'), /外部请求/)
  assert.throws(() => validateOffline('<script>let = </script>'), SyntaxError)
})

test('portable paintings include every backup and a damaged mask fails validation', () => {
  assert.equal(images.filter(file => file.startsWith('fallback/')).length, 4)
  const mask = 'reliefs/starry-layers.png'
  const code = JSON.stringify(Object.fromEntries(images.map(file => [file, image(file)])))
  const html = '<img src="' + image('moon.svg') + '"><style>@font-face{src:url(data:font/woff2;base64,AA==)}</style>' +
    '<script>const images=' + code + '</script>'
  validateOffline(html)
  assert.throws(() => validateOffline(html.replace(image(mask), 'damaged')), /starry-layers.png/)
})
