import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { PNG } from 'pngjs'
import { plates, plan } from './plates.mjs'

const video = process.argv[2]
if (!video) throw new Error('用法 npm run bake -- /path/to/reference.mp4')
const N = 1200,
  scale = N / 800
const out = 'public/reliefs'
mkdirSync(out, { recursive: true })
function png(path, data) {
  const frame = new PNG({ width: N, height: N })
  for (let k = 0; k < data.length; k++) {
    frame.data.fill(data[k], k * 4, k * 4 + 3)
    frame.data[k * 4 + 3] = 255
  }
  writeFileSync(path, PNG.sync.write(frame, { colorType: 0 }))
}
function inside(points, x, y) {
  let yes = false
  for (let j = points.length - 2, i = 0; i < points.length; j = i, i += 2) {
    const ay = points[i + 1],
      by = points[j + 1]
    if (ay > y != by > y && x < ((points[j] - points[i]) * (y - ay)) / (by - ay) + points[i]) yes = !yes
  }
  return yes
}
// The soft navy studio background changes with the lighting of each shot.
function visible(id, x, y, r, g, b, layer) {
  // Reject all interface elements before thresholding foreground paint.
  if (y > 664 && (x < 245 || x > 588)) return false
  if (id === 'starry') {
    if ((layer === 168 && y > 280) || (x > 201 && x < 605 && y > 260 && y < 545)) return true
    if (
      y > 425 &&
      inside(
        [
          54, 510, 139, 464, 166, 441, 290, 424, 720, 435, 750, 441, 737, 593, 619, 619, 548, 661, 477, 682,
          383, 713, 331, 699, 229, 638, 142, 610, 71, 573,
        ],
        x,
        y,
      )
    )
      return true
    if (y > 500) return b > 36 || g > 37 || r > 37
    if (y > 385) return b > 56 || g > 42 || r > 42
    return b > 74 || g > 53 || r > 48 || (x > 175 && x < 235 && y > 272 && b < 34)
  }
  if (id === 'garden') return r > 43 || g > 63 || b > 79 || (y > 449 && y < 542 && x > 324 && x < 580)
  if (id === 'beacon') {
    if (y < 312 && (x < 397 || x > 441)) return false
    if (y < 359 && x > 370 && x < 398) return false
    if (y > 443 && y < 497 && x > 604 && x < 670) return true
    if (x > 390 && x < 446 && y > 318 && y < 356 && Math.abs(x - 418) > 16) return false
    return r > 60 || g > 77 || b > 96
  }
  // River lights, broken cloud streaks and the skyline occupy separate silhouettes.
  if (x > 697 && y > 603) return false
  if (y < 364 && !(x > 247 && x < 274 && y > 334) && !(x > 321 && x < 350 && y > 357)) {
    const floor = 78 + 7 * Math.exp(-((x - 398) ** 2) / 26000)
    return r > 82 || g > 87 || b > floor
  }
  if (y < 455 && (x < 176 || x > 624)) return false
  if (
    y < 416 &&
    !inside(
      [
        189, 415, 233, 406, 250, 385, 255, 332, 270, 336, 276, 379, 304, 385, 323, 372, 330, 351, 347, 353,
        353, 374, 401, 359, 424, 379, 437, 354, 452, 359, 465, 380, 516, 377, 581, 401, 618, 441, 194, 445,
      ],
      x,
      y,
    )
  )
    return false
  if (y > 450 && y < 600 && x > 209 && x < 580) return true
  return b > 47 || r > 35 || g > 39
}
for (const plate of plates) {
  const {
    id,
    time,
    bounds: [l, t, r, b],
  } = plate
  const raw = execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-ss',
      String(time),
      '-i',
      video,
      '-frames:v',
      '1',
      '-vf',
      `scale=${N}:${N}:flags=lanczos`,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      'pipe:1',
    ],
    { maxBuffer: 16e6 },
  )
  const layers = new Uint8Array(N * N),
    depth = new Uint8Array(N * N)
  const defs = plan(plate)
  // First rasterize the hand-drawn occlusion order, then cut out the silhouette.
  for (const region of defs) {
    const { x0, x1, y0, y1, points, bulge, z, layer } = region
    for (let j = Math.floor(y0 * scale); j < y1 * scale; j++)
      for (let i = Math.floor(x0 * scale); i < x1 * scale; i++) {
        const x = (i + 0.5) / scale,
          y = (j + 0.5) / scale,
          k = j * N + i
        if (x < l || x > r || y < t || y > b || !inside(points, x, y)) continue
        const dx = (2 * x - x1 - x0) / (x1 - x0),
          dy = (2 * y - y1 - y0) / (y1 - y0)
        const d =
          (typeof z === 'function' ? z(x, y) : z) + bulge * Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy))
        if (!Number.isFinite(d)) throw new Error(plate.id + ' invalid depth at ' + [x, y])
        layers[k] = layer * 24
        depth[k] = Math.max(1, Math.min(255, 128 + Math.round(d / 2)))
      }
  }
  for (let k = 0; k < N * N; k++) {
    const x = (k % N) / scale,
      y = Math.floor(k / N) / scale
    if (!layers[k] || !visible(id, x, y, raw[k * 3], raw[k * 3 + 1], raw[k * 3 + 2], layers[k])) {
      layers[k] = depth[k] = 0
      if (x < l || y < t || x > r || y > b || (y > 664 && (x < 245 || x > 588))) raw.fill(0, k * 3, k * 3 + 3)
    }
  }
  // Fill pinholes caused by dark paint inside the silhouette. Drop isolated dust.
  for (let pass = 0; pass < 2; pass++) {
    const copy = layers.slice()
    for (let k = N * 4; k < N * N - N * 4; k++) {
      let count = 0,
        near = 0
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          if (copy[k + i + N * j]) {
            count++
            near = k + i + N * j
          }
        }
      if (!copy[k] && count >= 14) {
        layers[k] = copy[near]
        depth[k] = depth[near]
      }
      if (copy[k] && count < 4) layers[k] = depth[k] = 0
    }
  }
  // The recording has a few stray dust particles outside the sculpture.
  // Keep disconnected stars, clouds and sails, but drop isolated specks.
  const seen = new Uint8Array(N * N),
    queue = new Int32Array(N * N)
  const neighbours = [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1]
  for (let k = 0; k < layers.length; k++) {
    if (!layers[k] || seen[k]) continue
    queue[0] = k
    seen[k] = 1
    let end = 1
    for (let head = 0; head < end; head++) {
      const point = queue[head]
      for (const neighbour of neighbours) {
        const p = point + neighbour
        if (!layers[p] || seen[p]) continue
        seen[p] = 1
        queue[end++] = p
      }
    }
    if (end < 90) for (let m = 0; m < end; m++) layers[queue[m]] = depth[queue[m]] = 0
  }
  const ranges = new Map()
  for (let k = 0; k < layers.length; k++) {
    if (!layers[k]) continue
    if (!depth[k]) throw new Error(plate.id + ' missing depth at pixel ' + k)
    const layer = layers[k] / 24,
      range = ranges.get(layer) || [255, 0]
    range[0] = Math.min(range[0], depth[k])
    range[1] = Math.max(range[1], depth[k])
    ranges.set(layer, range)
  }
  console.log('Layers and depth ranges', Object.fromEntries(ranges))
  const prefix = `${out}/${id}`
  png(prefix + '-layers.png', layers)
  png(prefix + '-depth.png', depth)
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      N + 'x' + N,
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      '-pix_fmt',
      'yuvj444p',
      '-q:v',
      '1',
      prefix + '-pigment.jpg',
    ],
    { input: raw },
  )
  console.log(
    id,
    layers.reduce((a, v) => a + !!v, 0),
    'samples',
  )
}
