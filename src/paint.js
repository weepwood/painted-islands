import { asset } from './assets.js'
import * as THREE from 'three'
import { buildLandscape } from './landscape.js'
import { reliefLayers, groundDepth } from './relief.js'
import { buildIsland } from './starry/model.js'

export const works = [
  {
    id: 'starry',
    title: 'The Starry Night',
    zh: '星月夜',
    artist: '文森特·梵高',
    year: '1889',
    file: 'starry-night',
    frame: [400, 429, 703, 585],
    crop: [0.011, 0.01, 0.975, 0.978],
    night: true,
    atmosphere: 0,
    theme: {
      accent: '#e7c47a',
      accentRgb: '231,196,122',
      ink: '#d8e5ff',
      inkRgb: '216,229,255',
      panel: '#07162d',
      panelRgb: '7,22,45',
      fog: '#315784',
      fogRgb: '49,87,132',
    },
  },
  {
    id: 'garden',
    title: 'A Sunday on La Grande Jatte',
    zh: '大碗岛的星期天下午',
    artist: '乔治·修拉',
    year: '1884–1886',
    file: 'sunday-la-grande-jatte',
    // Relief frames store the half-size of the painted area followed by
    // the full stage size, including the extra field of view at the sides.
    frame: [327, 216.5, 694, 433],
    crop: [0.073, 0.092, 0.86, 0.817],
    dots: true,
    atmosphere: 1,
    theme: {
      accent: '#d9c56f',
      accentRgb: '217,197,111',
      ink: '#e4edc7',
      inkRgb: '228,237,199',
      panel: '#10261d',
      panelRgb: '16,38,29',
      fog: '#5f8d66',
      fogRgb: '95,141,102',
    },
  },
  {
    id: 'beacon',
    title: 'The Lighthouse at Honfleur',
    zh: '翁弗勒尔灯塔',
    artist: '乔治·修拉',
    year: '1886',
    file: 'lighthouse-honfleur',
    frame: [306, 244, 660, 488],
    dots: true,
    atmosphere: 2,
    theme: {
      accent: '#c9d29a',
      accentRgb: '201,210,154',
      ink: '#d7ece2',
      inkRgb: '215,236,226',
      panel: '#112b31',
      panelRgb: '17,43,49',
      fog: '#62949a',
      fogRgb: '98,148,154',
    },
  },
  {
    id: 'river',
    title: 'Starry Night Over the Rhône',
    zh: '罗讷河上的星夜',
    artist: '文森特·梵高',
    year: '1888',
    file: 'starry-night-rhone',
    frame: [302, 233.5, 746, 467],
    crop: [0.01, 0.012, 0.98, 0.978],
    night: true,
    atmosphere: 3,
    theme: {
      accent: '#efc875',
      accentRgb: '239,200,117',
      ink: '#e8dbbd',
      inkRgb: '232,219,189',
      panel: '#1d2032',
      panelRgb: '29,32,50',
      fog: '#596d92',
      fogRgb: '89,109,146',
    },
  },
]
export const themeFor = (work) =>
  work.theme || {
    accent: '#e7c47a',
    accentRgb: '231,196,122',
    ink: '#d8e5ff',
    inkRgb: '216,229,255',
    panel: '#07162d',
    panelRgb: '7,22,45',
    fog: '#315784',
    fogRgb: '49,87,132',
  }
export const layers = [
  '背景',
  '天空',
  '云',
  '地面',
  '水面',
  '岩层',
  '建筑',
  '树木',
  '人物',
  '船',
  '星光',
  '灯束',
  '画布',
  '星云笔锋',
  '海鸥',
  '远空与水面',
  '远岸与山脊',
  '近岸与山坡',
]
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
function generator(seed) {
  let s = seed
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
}

async function load(url) {
  const img = new Image()
  img.src = url
  await img.decode()
  return img
}

function read(img, w, h, crop = [0, 0, 1, 1], smooth = true) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingEnabled = smooth
  ctx.imageSmoothingQuality = 'high'
  const [x, y, u, v] = crop
  ctx.drawImage(img, x * img.width, y * img.height, u * img.width, v * img.height, 0, 0, w, h)
  return ctx.getImageData(0, 0, w, h).data
}

// Principal tangent of the local structure tensor. Averaging the double
// angle preserves brush direction when adjacent gradients have opposite signs.
function directions(rgb, w, h) {
  const l = new Float32Array(w * h),
    angles = new Float32Array(w * h)
  const d = new Float32Array(w * h),
    e = new Float32Array(w * h)
  for (let i = 0; i < l.length; i++) l[i] = 0.24 * rgb[i * 4] + 0.61 * rgb[i * 4 + 1] + 0.15 * rgb[i * 4 + 2]
  for (let i = w + 1; i < l.length - w - 1; i++) {
    const x = l[i + 1] - l[i - 1],
      y = l[i + w] - l[i - w]
    d[i] = y * y - x * x
    e[i] = 2 * x * y
  }
  for (let i = 2 * w + 2; i < l.length - 2 * w - 2; i++) {
    let a = 0,
      b = 0
    for (let j = i - 2 * w; j <= i + 2 * w; j += w) {
      a += d[j - 2] + d[j - 1] + d[j] + d[j + 1] + d[j + 2]
      b += e[j - 2] + e[j - 1] + e[j] + e[j + 1] + e[j + 2]
    }
    angles[i] = 0.5 * Math.atan2(b, a)
  }
  return angles
}

class Strokes {
  constructor(count, spatial = false) {
    this.count = 0
    this.positions = new Float32Array(count * 3)
    this.pigment = new Uint8Array(count * 4)
    this.brush = new Float32Array(count * 3)
    if (spatial) this.tangents = new Int8Array(count * 3)
  }
  add(x, y, z, r, g, b, seed, width, height, angle) {
    const i = this.count++,
      n = 3 * i,
      k = 4 * i
    if (n >= this.positions.length) {
      for (const name of ['positions', 'pigment', 'brush', 'tangents']) {
        const previous = this[name]
        if (!previous) continue
        this[name] = new previous.constructor(previous.length * 2)
        this[name].set(previous)
      }
    }
    this.positions[n] = x
    this.positions[n + 1] = y
    this.positions[n + 2] = z
    this.pigment[k] = r
    this.pigment[k + 1] = g
    this.pigment[k + 2] = b
    this.pigment[k + 3] = seed * 255
    this.brush[n] = width
    this.brush[n + 1] = height
    this.brush[n + 2] = angle
  }
  surface(p, color, tangent, width, height, seed) {
    const i = this.count * 3
    this.add(
      p[0],
      p[1],
      p[2],
      clamp(color[0], 0, 255),
      clamp(color[1], 0, 255),
      clamp(color[2], 0, 255),
      seed,
      width,
      height,
      0,
    )
    const s = 127 / (Math.hypot(...tangent) || 1)
    for (let j = 0; j < 3; j++) this.tangents[i + j] = Math.round(s * tangent[j])
  }
  geometry() {
    const geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
    )
    geo.setIndex([0, 1, 2, 0, 2, 3])
    geo.setAttribute('origin', new THREE.InstancedBufferAttribute(this.positions.slice(0, this.count * 3), 3))
    geo.setAttribute(
      'ink',
      new THREE.InstancedBufferAttribute(this.pigment.slice(0, this.count * 4), 4, true),
    )
    geo.setAttribute('stroke', new THREE.InstancedBufferAttribute(this.brush.slice(0, this.count * 3), 3))
    if (this.tangents)
      geo.setAttribute(
        'fibre',
        new THREE.InstancedBufferAttribute(this.tangents.slice(0, this.count * 3), 3, true),
      )
    geo.instanceCount = this.count
    return geo
  }
}

// Use an independent stream so changes to the island do not relocate
// the surroundings. Coarser sampling also widens the marks on touch screens.
export function landscapePieces(work, detail, map) {
  const rand = generator(190117)
  const groups = {}
  const capacity = work.id === 'starry' ? [67000, 22000, 19000] : [36000, 26000, 29000]
  buildLandscape(work.id, detail, rand, (id, x, y, z, rgb, length, width, angle) => {
    const layer = (groups[id] ??= new Strokes(Math.ceil(capacity[id - 15] / detail ** 2)))
    layer.add(
      x, y, z,
      clamp(rgb[0], 0, 255), clamp(rgb[1], 0, 255), clamp(rgb[2], 0, 255),
      rand(), length, width, angle,
    )
  }, map)
  return Object.entries(groups).map(([id, data]) => ({
    id: Number(id),
    geometry: data.geometry(),
    extension: true,
  }))
}

async function starryIsland(work, samples) {
  const [map, painting] = await Promise.all([
    reference(work, 800),
    load(asset('artworks/' + work.file + '.jpg')),
  ])
  const original = read(painting, 1024, 810)
  const pixel = (buffer, k) => [buffer[4 * k], buffer[4 * k + 1], buffer[4 * k + 2]]
  const source = {
    index: (x, y) => Math.floor(y) * 800 + Math.floor(x),
    pixel: (k) => pixel(map.rgba, k),
    ids: map.ids,
    angle: directions(map.rgba, 800, 800),
    originalIndex: (x, y) => Math.floor(y) * 1024 + Math.floor(x),
    original: (k) => pixel(original, k),
    originalAngle: directions(original, 1024, 810),
    pigment(x, y, layer) {
      const k = this.index(x, y)
      return this.ids[k] === layer ? this.pixel(k) : null
    },
  }
  const groups = {}
  const detail = samples < 600 ? 1.58 : 1
  const rand = generator(186906)
  for (const [id, count] of Object.entries({
    2: 235000,
    3: 78000,
    5: 135000,
    6: 176000,
    7: 120000,
    10: 46000,
    13: 11000,
  }))
    groups[id] = new Strokes(Math.ceil(count / detail ** 2), true)
  const point = (id, p, color, tangent, len, size) => groups[id].surface(p, color, tangent, len, size, rand())
  buildIsland({ source, point, rand, detail })
  const pieces = Object.entries(groups).map(([id, data]) => ({ id: Number(id), geometry: data.geometry() }))
  pieces.push(...landscapePieces(work, detail))
  return {
    orbital: true,
    pieces,
    work,
    width: 752,
    height: 614,
    flat: false,
    count: pieces.reduce((n, p) => n + p.geometry.instanceCount, 0),
  }
}

async function reference(work, samples) {
  const base = 'reliefs/' + work.id
  const [pigment, layers, depth] = await Promise.all(
    ['-pigment.jpg', '-layers.png', '-depth.png'].map((s) => load(asset(base + s))),
  )
  const w = samples
  const rgba = read(pigment, w, w)
  const zone = read(layers, w, w, undefined, false)
  const relief = read(depth, w, w, undefined, false)
  const ids = new Uint8Array(w * w),
    z = new Float32Array(w * w)
  for (let i = 0; i < ids.length; i++) {
    ids[i] = clamp(Math.round(zone[i * 4] / 24), 0, 10)
    z[i] = 2 * (relief[i * 4] - 128)
  }
  return { w, h: w, rgba, ids, z, frame: work.frame }
}

function paintingPixels(image, work, longest) {
  const aspect = (image.width * (work.crop?.[2] || 1)) / (image.height * (work.crop?.[3] || 1))
  const w = Math.max(1, Math.round(longest * Math.min(1, aspect)))
  const h = Math.max(1, Math.round(longest / Math.max(1, aspect)))
  return { w, h, aspect, rgba: read(image, w, h, work.crop) }
}

async function relief(work, samples) {
  const image = await load(asset('artworks/' + work.file + '.jpg'))
  const budget = work.id === 'garden' ? 550 : 500
  const { w, h, rgba } = paintingPixels(image, work, Math.round(budget / (samples < 600 ? 1.55 : 1)))
  const detail = work.id === 'garden' ? read(image, w * 2, h * 2, work.crop) : null
  return { w, h, rgba, ...reliefLayers(work.id, w, h, rgba), detail, frame: work.frame }
}

async function painting(work, samples, flat) {
  const image = await load(work.url || asset('artworks/' + work.file + '.jpg'))
  const { w, h, aspect, rgba } = paintingPixels(image, work, Math.round(samples * 0.85))
  const ids = new Uint8Array(w * h),
    z = new Float32Array(w * h)
  const width = 690 * Math.min(1, aspect),
    height = width / aspect
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i,
        a = i / w,
        b = j / h
      if (rgba[k * 4 + 3] < 64) continue
      ids[k] = flat ? 12 : b < 0.4 ? 1 : 3
      const l = (rgba[4 * k] * 0.25 + rgba[4 * k + 1] * 0.65 + rgba[4 * k + 2] * 0.1) / 255
      z[k] = flat ? 0 : (b - 0.5) * 105 + Math.sin(a * Math.PI) * 35 + l * 20
    }
  return { w, h, rgba, ids, z, frame: [width / 2, height / 2, width, height] }
}

// Recover the small, contrasting touches lost when averaging the canvas:
// sail tips, hat brims and the specks of sunlight between the leaves.
// A 3 × 3 tile contributes at most one extra dot, on its parent's surface.
function stipple(map, groups, step) {
  const { w, h, rgba, detail, ids, z, frame: [cx, cy] } = map
  const rnd = generator(1886)
  for (let top = 0; top < h; top += 3) {
    for (let left = 0; left < w; left += 3) {
      let best = 72, index = -1
      for (let y = 2 * top; y < 2 * Math.min(h, top + 3); y++) {
        for (let x = 2 * left; x < 2 * Math.min(w, left + 3); x++) {
          const i = 4 * (y * 2 * w + x)
          const j = 4 * ((y >> 1) * w + (x >> 1))
          const contrast = Math.abs(detail[i] - rgba[j]) + Math.abs(detail[i + 1] - rgba[j + 1])
            + Math.abs(detail[i + 2] - rgba[j + 2])
          if (contrast > best) {
            best = contrast
            index = i / 4
          }
        }
      }
      if (index < 0) continue
      const x = index % (2 * w), y = Math.floor(index / (2 * w))
      const k = (y >> 1) * w + (x >> 1)
      const size = step * (0.91 + 0.4 * rnd())
      groups[ids[k]].add(
        (x + 0.5) * step / 2 - cx, cy - (y + 0.5) * step / 2, z[k] + 2.6,
        detail[index * 4], detail[index * 4 + 1], detail[index * 4 + 2],
        rnd(), size, size * 0.91, Math.PI * rnd(),
      )
    }
  }
}

// Continue the terrain beneath objects, at half the linear resolution.
// A short fan of probes finds paint at a similar height, favouring the
// nearest bank, patch of lawn or more distant foliage over a stretched edge.
function backfill(work, map, groups, rnd, step) {
  const { w, h, rgba, ids, z, frame: [cx, cy] } = map
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const k = y * w + x
      if (ids[k] < 6 || ids[k] === 10) continue
      const depth = groundDepth(work.id, 100 * x / w, 100 * y / h) - 8
      let source = -1
      const sign = rnd() < 0.5 ? -1 : 1
      for (let r = 2; r < w / 3 && source < 0; r *= 1.55) {
        for (const side of [sign, -sign]) {
          const col = x + side * Math.round(r + 3 * rnd())
          const row = y + Math.round((rnd() - 0.5) * (3 + r * 0.35))
          if (col < 0 || col >= w || row < 0 || row >= h) continue
          const j = row * w + col
          if (ids[j] < 6 || (ids[j] === 7 && z[j] < z[k] - 24)) {
            source = j
            break
          }
        }
      }
      if (source < 0) continue
      const pixel = source * 4
      groups[ids[source]].add(
        (x + 0.5) * step - cx, cy - (y + 0.5) * step, Math.min(depth, z[k] - 7),
        rgba[pixel], rgba[pixel + 1], rgba[pixel + 2], rnd(),
        step * 6.2, step * 5.5, rnd() * Math.PI,
      )
    }
  }
}

export async function sample(work, flat, samples) {
  if (work.id === 'starry' && !flat) return starryIsland(work, samples)
  const diorama = !flat && !work.url
  const map = diorama ? await relief(work, samples) : await painting(work, samples, flat)
  const { w, h, rgba, ids, z, frame } = map
  const [cx, cy, width, height] = frame
  const step = 2 * cx / w
  const rnd = generator(824819)
  const angles = work.dots ? null : directions(rgba, w, h)
  const counts = new Uint32Array(layers.length)
  for (const id of ids) counts[id]++
  const groups = counts.reduce((result, count, id) => {
    if (id && count) result[id] = new Strokes(Math.ceil(count * (diorama ? 1.14 : 1)) + (diorama ? 3500 : 0))
    return result
  }, {})
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        id = ids[i]
      if (!id) continue
      const a = rnd(),
        jitter = work.dots ? (diorama ? 0.59 : 0.72) : 0.54
      const px = (x + 0.5 + (rnd() - 0.5) * jitter) * step - cx
      const py = cy - (y + 0.5 + (rnd() - 0.5) * jitter) * step
      const u = 4 * i,
        red = rgba[u],
        green = rgba[u + 1],
        blue = rgba[u + 2]
      const dir = angles ? angles[i] + (rnd() - 0.5) * 0.32 : rnd() * Math.PI
      const dot = work.dots || id === 8
      const length = dot ? 2.58 + rnd() * 0.65 : (id < 3 || id === 4 ? 3.4 : 2.85) + rnd() * 1.25
      groups[id].add(
        px,
        py,
        z[i] + (rnd() - 0.5) * (flat ? 0.5 : 3.1),
        red,
        green,
        blue,
        a,
        step * length,
        step * (dot ? 2.55 : 2.24),
        dir,
      )
    }
  if (map.detail) stipple(map, groups, step)
  if (diorama) backfill(work, map, groups, rnd, step)
  if (diorama && work.id === 'beacon') {
    const beam = (groups[11] = new Strokes(2400))
    for (let i = 0; i < 2400; i++) {
      const t = rnd(),
        side = (rnd() + rnd() - 1) * 50 * t
      beam.add(
        -31 + 270 * t,
        222 + side,
        -86 + (rnd() - 0.5) * t * 42,
        255,
        191 + rnd() * 60,
        67,
        rnd(),
        1.4 + rnd() * 1.5,
        1.5,
        rnd() * 3,
      )
    }
  }
  if (diorama && work.id==='beacon'){
    const birds=groups[14]=new Strokes(180)
    for(let bird=0;bird<3;bird++)for(let i=-23;i<=23;i++){
      const u=Math.abs(i/23)
      const tip=1-u
      birds.add(i*16/23, 16*(.87*u-.75*u*u),bird, 237,243,232,rnd(), 3.4, .62+2.2*tip,0)
    }
  }
  const pieces = Object.entries(groups).map(([key, data]) => ({ id: Number(key), geometry: data.geometry() }))
  if (diorama) pieces.push(...landscapePieces(work, samples < 600 ? 1.58 : 1, map))
  return {
    pieces,
    width,
    height,
    flat,
    work,
    count: pieces.reduce((a, p) => a + p.geometry.instanceCount, 0),
  }
}
