import { Script } from 'node:vm'
import { build } from 'vite'
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const image = (name) => {
  const type = { png: 'png', jpg: 'jpeg', svg: 'svg+xml' }[name.split('.').at(-1)]
  const data = readFileSync('public/' + name, 'base64')
  return 'data:image/' + type + ';base64,' + data
}
const catalogue = {}
for (const folder of ['artworks', 'reliefs']) {
  for (const file of readdirSync('public/' + folder)) {
    if (!/\.(jpg|png)$/.test(file)) continue
    // Geometry is procedural. Only the pigment and label plates are sampled.
    if (folder === 'reliefs' && !['starry-pigment.jpg', 'starry-layers.png'].includes(file)) continue
    const path = folder + '/' + file
    catalogue[path] = image(path)
  }
}
// Build a single classic script so local file previews require no server,
// ES module fetches, cross-origin requests or browser configuration.
const result = await build({
  configFile: false,
  publicDir: false,
  plugins: [
    {
      name: 'embed-paintings',
      enforce: 'pre',
      load(id) {
        if (id === resolve('src/assets.js')) {
          return 'const images=' + JSON.stringify(catalogue) + '; export const asset = name=>images[name];'
        }
      },
    },
  ],
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    lib: { entry: resolve('src/main.js'), name: 'PaintedIslands', formats: ['iife'] },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const { output } = Array.isArray(result) ? result[0] : result
const js = output.find((i) => i.type === 'chunk').code
const style = output.find((i) => i.fileName.endsWith('.css')).source
const html = readFileSync('index.html', 'utf8')
  .replaceAll('./moon.svg', () => image('moon.svg'))
  .replace(
    '</body>',
    () =>
      '<template id="notices"><pre>' +
      readFileSync('public/NOTICES.txt', 'utf8').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</pre></template></body>',
  )
  .replace('</head>', () => '<style>' + style + '</style></head>')
  .replace(
    '<script type="module" src="./src/main.js"></script>',
    () => '<script>' + js.replaceAll('</script', '<\\/script') + '</script>',
  )
if (html.includes('src="./') || html.includes('href="./') || !html.includes('data:image/jpeg;base64,'))
  throw Error('离线版仍有外部依赖')
new Script(html.split('<script>')[1].split('</script>')[0])
for (const [name, data] of Object.entries(catalogue)) {
  if (!html.includes(data)) throw Error('未内嵌资源 ' + name)
}
if (!html.includes('data:font/woff2;base64,')) throw Error('未内嵌字体')
mkdirSync('outputs', { recursive: true })
writeFileSync('outputs/Painted-Islands.html', html)
console.log('已生成 outputs/Painted-Islands.html')
