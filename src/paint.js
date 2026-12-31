import { buildImport, importBudget } from './import/world.js'
import { decodeImage } from './loading.js'
import { asset } from './assets.js'
import * as THREE from 'three'
import { mountainRings } from './starry/landscape.js'
import { buildWorld } from './worlds/model.js'
import { buildIsland } from './starry/model.js'

export const works = [
  {
    id: 'starry',
    views: ['正面星空', '西侧柏树', '背坡灯火', '东侧山脊'],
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
    views: ['斜岸午后', '林间草地', '树后帆影', '伞下游人'],
    title: 'A Sunday on La Grande Jatte',
    zh: '大碗岛的星期天下午',
    artist: '乔治·修拉',
    year: '1884–1886',
    file: 'sunday-la-grande-jatte',
    // Frames store the half-size of the reference projection followed by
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
    views: ['白塔沙滩', '栈屋侧影', '背岸潮汐', '海岬远眺'],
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
    views: ['星河倒影', '沿岸灯火', '泊船远望', '码头夜色'],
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
  '画中远景',
  '画中地面',
  '画中主体',
  '侧壁与背面',
  '远景补绘',
  '地面补绘与岛沿',
]
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
function generator(seed) {
  let s = seed
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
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
export function landscapePieces(detail) {
  const rand = generator(190117)
  const groups = {}
  const capacity = [67000, 22000, 19000]
  mountainRings(detail, rand, (id, x, y, z, rgb, length, width, angle) => {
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

function starryIsland(work, samples, [painting, pigment, layers], profile) {
  const map = reference(pigment, layers, 800)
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
  profile?.mark('sampleMs')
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
  pieces.push(...landscapePieces(detail))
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

function reference(pigment, layers, w) {
  const rgba = read(pigment, w, w)
  const zone = read(layers, w, w, undefined, false)
  const ids = new Uint8Array(w * w)
  for (let i = 0; i < ids.length; i++) {
    ids[i] = clamp(Math.round(zone[i * 4] / 24), 0, 10)
  }
  return { rgba, ids }
}

function paintingPixels(image, work, longest) {
  const aspect = (image.width * (work.crop?.[2] || 1)) / (image.height * (work.crop?.[3] || 1))
  const w = Math.max(1, Math.round(longest * Math.min(1, aspect)))
  const h = Math.max(1, Math.round(longest / Math.max(1, aspect)))
  return { w, h, aspect, rgba: read(image, w, h, work.crop) }
}

function riversideIsland(work, image, samples, profile) {
  const detail = samples < 600 ? 1.62 : 1
  const map = paintingPixels(image, work, Math.round(820 / detail))
  map.frame = work.frame
  if (!work.dots) map.angles = directions(map.rgba, map.w, map.h)
  profile?.mark('sampleMs')
  const groups = {}
  const rand = generator(824819)
  // Reserve by surface. Touch sampling widens the marks and reduces the
  // surface count, while the small light and gull pools stay fixed.
  const garden = work.id === 'garden', river = work.id === 'river'
  const capacity = {
    1: river ? 150000 : 125000, 2: 18000, 3: river ? 30000 : 97000,
    4: river ? 71000 : 21000, 5: 23000, 6: river ? 48000 : 72000,
    7: 71000, 8: garden ? 165000 : 7000, 9: 7000, 10: 1800, 15: 39000,
  }
  function point(id, p, color, tangent, length, width) {
    const group = (groups[id] ??= new Strokes(
      id === 11 ? 2400 : id === 14 ? 141 : Math.ceil(capacity[id] / detail ** 2), true,
    ))
    group.surface(p, color, tangent, length, width, rand())
  }
  const world = buildWorld({ id: work.id, map, point, rand, detail })
  const pieces = Object.entries(groups).map(([id, data]) => ({
    id: Number(id),
    geometry: data.geometry(),
    extension: Number(id) === 15,
  }))
  return {
    work, world, pieces, orbital: true, flat: false,
    width: work.frame[2], height: work.frame[3],
    count: pieces.reduce((sum, p) => sum + p.geometry.instanceCount, 0),
  }
}

function importedIsland(work, image, samples, profile) {
  const budget = samples < 600 ? importBudget.touch : importBudget.desktop
  const map = paintingPixels(image, work, budget.longest)
  map.angles = directions(map.rgba, map.w, map.h)
  profile?.mark('sampleMs')
  const rand = generator(947153)
  const groups = {}
  const capacity = { 15: 17000, 18: 68000, 19: 78000, 20: 54000, 21: 33000, 22: 55000, 23: 43000 }
  const point = (id, p, rgb, tangent, length, width) => {
    const group = (groups[id] ??= new Strokes(Math.ceil(capacity[id] / budget.detail ** 2), true))
    group.surface(p, rgb, tangent, length, width, rand())
  }
  const world = buildImport(map, budget, rand, point)
  // Farther paint first so tapered translucent edges blend with the
  // underpainting. Depth testing resolves front/back ownership on orbit.
  const pieces = [22, 18, 15, 23, 19, 21, 20].filter(id => groups[id]).map((id, order) => ({
    id, order, geometry: groups[id].geometry(), extension: id === 15,
  }))
  return {
    work, world, pieces, imported: true, orbital: true, flat: false,
    width: Math.max(300, world.width), height: Math.max(300, world.height),
    count: pieces.reduce((sum, p) => sum + p.geometry.instanceCount, 0),
  }
}

export async function sample(work, flat, samples, { retry, beforeSample, profile } = {}) {
  const starry = work.id === 'starry' && !flat
  const images = [decodeImage(work.url || asset('artworks/' + work.file + '.jpg'), '原画', retry)]
  if (starry) images.push(
    decodeImage(asset('reliefs/starry-pigment.jpg'), '颜料图', retry),
    decodeImage(asset('reliefs/starry-layers.png'), '分层遮罩', retry),
  )
  const sources = await Promise.all(images)
  profile?.mark('decodeMs')
  if (beforeSample) await beforeSample()
  profile?.mark('yieldMs')
  if (starry) return starryIsland(work, samples, sources, profile)
  const [image] = sources
  if (!flat && !work.url) return riversideIsland(work, image, samples, profile)
  if (!flat) return importedIsland(work, image, samples, profile)
  const { w, h, aspect, rgba } = paintingPixels(image, work, Math.round(samples * 0.85))
  const width = 690 * Math.min(1, aspect), height = width / aspect
  const cx = width / 2, cy = height / 2
  const step = 2 * cx / w
  const rnd = generator(824819)
  const angles = work.dots ? null : directions(rgba, w, h)
  profile?.mark('sampleMs')
  const data = new Strokes(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (rgba[4 * i + 3] < 64) continue
      const a = rnd(),
        jitter = work.dots ? 0.72 : 0.54
      const px = (x + 0.5 + (rnd() - 0.5) * jitter) * step - cx
      const py = cy - (y + 0.5 + (rnd() - 0.5) * jitter) * step
      const u = 4 * i,
        red = rgba[u],
        green = rgba[u + 1],
        blue = rgba[u + 2]
      const dir = angles ? angles[i] + (rnd() - 0.5) * 0.32 : rnd() * Math.PI
      const dot = work.dots
      const length = dot ? 2.58 + rnd() * 0.65 : 2.85 + rnd() * 1.25
      data.add(
        px,
        py,
        (rnd() - 0.5) * 0.5,
        red,
        green,
        blue,
        a,
        step * length,
        step * (dot ? 2.55 : 2.24),
        dir,
      )
    }
  return { pieces: [{ id: 12, geometry: data.geometry() }], width, height, flat, work, count: data.count }
}
