import { image, images, validateOffline } from './artifacts.mjs'
import { build } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const catalogue = Object.fromEntries(images.map(file => [file, image(file)]))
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
        if (id === resolve('src/create-worker.js')) {
          return "export { default as createWorker } from './generate.worker.js?worker&inline'"
        }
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
validateOffline(html)
mkdirSync('outputs', { recursive: true })
writeFileSync('outputs/Painted-Islands.html', html)
console.log('已生成 outputs/Painted-Islands.html')
