import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
import { writeFile, mkdir, mkdtemp, rm, rename } from 'node:fs/promises'
import { resolve } from 'node:path'

import { depthViews, settings, qualityViews, qualityPairs, qualityPhases, qualityName } from './settings.js'

const { quality, depth, orbit, movie, fps, duration, frameCount, filename } = settings(process.argv[2])
if (movie) execFileSync('ffmpeg', ['-version'])
await mkdir('outputs', { recursive: true })
const folder = movie ? await mkdtemp('outputs/.frames-') : 'outputs'
const origin = 'http://127.0.0.1:5194'
const stills = [
  'starry',
  'garden',
  'beacon',
  'river',
  'canvas',
  'turn',
  ...Array.from({ length: 8 }, (_, i) => 'view-' + i * 45),
  'above',
  'below',
  'swirl','turn-in','turn-out','ribbon','wake',
  'cloud',
  'rain',
  'lift','break','gather','fall','land',
]
const depthStills = ['starry', 'garden', 'beacon', 'river'].flatMap(id =>
  depthViews.map(([name]) => 'depth-' + id + '-' + name),
)
const qualityStills = [
  ...['starry', 'garden', 'beacon', 'river'].flatMap(id => qualityViews.map(([name]) => id + '-' + name)),
  ...qualityPairs.flatMap(([i, j]) => qualityPhases.map(t => qualityName(i, j, t))),
]
const expected = movie
  ? ['wind', ...Array.from({ length: frameCount }, (_, i) => String(i).padStart(4, '0'))]
  : quality ? qualityStills : depth ? depthStills : stills
let count = 0
let writing = false

async function encode() {
  const moviePath = resolve(folder, filename)
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-framerate',
      String(fps),
      '-i',
      folder + '/%04d.jpg',
      '-f',
      'f32le',
      '-ar',
      '48000',
      '-ac',
      '1',
      '-i',
      folder + '/wind.f32',
      '-vf',
      'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v',
      'libx264',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-preset',
      'fast',
      '-crf',
      '16',
      '-af',
      'volume=12dB,afade=t=in:d=0.4,afade=t=out:st=' + (duration - 1) + ':d=1',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-movflags',
      '+faststart',
      moviePath,
    ],
    { stdio: 'inherit' },
  )
  await rename(moviePath, resolve('outputs', filename))
  await rm(folder, { recursive: true })
}

async function capture(req, res) {
  const name = req.url.slice(1)
  const sound = name === 'wind'
  const size = Number(req.headers['content-length'])
  const mime = sound ? 'application/octet-stream' : 'image/jpeg'
  if (
    writing ||
    req.method !== 'POST' ||
    req.headers.origin !== origin ||
    name !== expected[count] ||
    req.headers['content-type'] !== mime ||
    !Number.isSafeInteger(size) ||
    (sound ? size !== duration * 48000 * 4 : size < 2 || size > 5000000)
  ) {
    res.writeHead(400).end()
    return
  }
  writing = true
  try {
    const parts = []
    for await (const bytes of req) parts.push(bytes)
    const blob = Buffer.concat(parts)
    if (!sound && blob.readUInt16BE(0) !== 65496) throw Error('未收到 JPEG 帧')
    await writeFile(resolve(folder, sound ? 'wind.f32' : name + '.jpg'), blob)
    count++
    if (!movie || count % 48 === 0) console.log('已保存', name)
    if (count === expected.length && movie) await encode()
    res.end('ok')
    if (count === expected.length) {
      console.log('导出完成，文件位于 outputs')
      await server.close()
    }
  } catch (error) {
    console.error(error)
    res.writeHead(500).end()
    await server.close()
    process.exitCode = 1
  } finally {
    writing = false
  }
}
const server = await createServer({
  configFile: false,
  cacheDir: 'node_modules/.vite-export',
  server: { host: '127.0.0.1', port: 5194, strictPort: true, hmr: false, ws: false, watch: null },
  plugins: [
    {
      name:'no-live-reload-on-export',
      transformIndexHtml(html){
        return html.replace('<script type="module" src="/@vite/client"></script>','')
      }
    },
    {
      name: 'render-export',
      configureServer(s) {
        s.middlewares.use('/capture', capture)
      },
    },
  ],
})
await server.listen()
console.log('请用浏览器打开', origin + '/scripts/render/' + (quality ? '?quality' : depth ? '?depth' : orbit ? '?orbit' : movie ? '?movie' : ''))
