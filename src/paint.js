import { asset } from './assets.js'
import * as THREE from 'three'
import { buildLandscape } from './landscape.js'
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
    frame: [397, 448, 645, 432],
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
    frame: [403, 454, 620, 440],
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
    frame: [400, 454, 675, 489],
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
export function landscapePieces(work, detail) {
  const rand = generator(190117)
  const groups = {}
  const capacity = work.id === 'starry' ? [67000, 22000, 19000] : [43000, 4000, 15500]
  buildLandscape(work.id, detail, rand, (id, x, y, z, rgb, length, width, angle) => {
    const layer = (groups[id] ??= new Strokes(Math.ceil(capacity[id - 15] / detail ** 2)))
    layer.add(
      x, y, z,
      clamp(rgb[0], 0, 255), clamp(rgb[1], 0, 255), clamp(rgb[2], 0, 255),
      rand(), length, width, angle,
    )
  })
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

// A concealed continuation of the far surface seals small disocclusions
// when the viewer moves. Keep this repair inside the original silhouette.
function backfill(map, groups, rnd, step) {
  const {
    w,
    h,
    rgba,
    ids,
    z,
    frame: [cx, cy],
  } = map
  // Continue the sky or grass all the way behind thin foreground objects.
  // Each row meets its neighbour at the original depth on both sides.
  for (let row = 1; row < h - 1; row++) {
    let x = 1
    while (x < w - 1) {
      const k = row * w + x
      if (ids[k] < 6 || ids[k] > 9) {
        x++
        continue
      }
      const begin = x
      while (x < w - 1 && ids[row * w + x] === ids[k]) x++
      const left = k - 1,
        right = row * w + x
      if (!ids[left] || !ids[right] || x - begin > 90 / step) continue
      if (Math.max(z[left], z[right]) > z[k] - 10 || ids[left] === 10 || ids[right] === 10) continue
      for (let i = begin; i < x; i++) {
        const t = (i - begin + 1) / (x - begin + 1)
        const source = t + 0.16 * (rnd() - 0.5) < 0.5 ? left : right
        const at = source + (source === left ? -1 : 1) * Math.floor(2 + rnd() * 9)
        const pixel = 4 * (ids[at] === ids[source] ? at : source)
        const zz = z[left] + (z[right] - z[left]) * t - 3
        groups[ids[source]].add(
          (i + 0.5) * step - cx,
          cy - (row + 0.5) * step,
          zz,
          rgba[pixel],
          rgba[pixel + 1],
          rgba[pixel + 2],
          rnd(),
          step * 3.5,
          step * 2.6,
          rnd() * 3,
        )
      }
    }
  }
  for (let j = 2; j < h - 2; j++)
    for (let i = 2; i < w - 2; i++) {
      const k = j * w + i
      if (!ids[k]) continue
      for (const offset of [-1, 1, -w, w]) {
        const near = k + offset
        if (!ids[near] || ids[near] === ids[k] || z[near] - z[k] < 12) continue
        const layer = groups[ids[k]]
        const max = Math.min(61, (z[near] - z[k]) * (offset % w ? 0.22 : 0.14)) / step
        for (let p = 1; p < max; p += 1.65) {
          const n = k + offset * Math.round(p)
          if (!ids[n] || z[n] < z[k] + 7) break
          const x = (i + 0.5 + (offset % w) * p) * step - cx
          const y = cy - (j + 0.5 + Math.trunc(offset / w) * p) * step
          // Sample a wedge of the adjacent background instead of smearing
          // a single edge pixel across the whole newly exposed strip.
          const span = Math.min(12, p * 0.54 + 1)
          const side = offset % w ? w : 1
          let sample = k
          for (let tries = 0; tries < 3; tries++) {
            const at = k - offset * Math.round(1 + span * rnd()) + side * Math.round((rnd() - 0.5) * span)
            if (ids[at] === ids[k] && Math.abs(z[at] - z[k]) < 22) {
              sample = at
              break
            }
          }
          if (ids[k] === 10 && p > 3) continue
          const c = 0.92 + 0.075 * rnd()
          layer.add(
            x,
            y,
            z[k] - 2,
            rgba[sample * 4] * c,
            rgba[sample * 4 + 1] * c,
            rgba[sample * 4 + 2] * c,
            rnd(),
            step * 4.5,
            step * 3.1,
            rnd() * 3,
          )
        }
      }
    }
}

export async function sample(work, flat, samples) {
  if (work.id === 'starry' && !flat) return starryIsland(work, samples)
  const diorama = !flat && !work.url
  const map = diorama ? await reference(work, samples) : await painting(work, samples, flat)
  const { w, h, rgba, ids, z, frame } = map
  const [cx, cy, width, height] = frame
  const step = (diorama ? 800 : width) / w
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
        jitter = work.dots ? 0.72 : 0.54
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
  if (diorama) backfill(map, groups, rnd, step)
  if (diorama && work.id === 'beacon') {
    const beam = (groups[11] = new Strokes(2400))
    for (let i = 0; i < 2400; i++) {
      const t = rnd(),
        side = (rnd() + rnd() - 1) * 50 * t
      beam.add(
        15 + 270 * t,
        175 + side,
        -62 + (rnd() - 0.5) * t * 42,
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
  if (diorama) pieces.push(...landscapePieces(work, samples < 600 ? 1.58 : 1))
  return {
    pieces,
    width,
    height,
    flat,
    work,
    count: pieces.reduce((a, p) => a + p.geometry.instanceCount, 0),
  }
}
