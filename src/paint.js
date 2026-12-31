import { lowSamples } from './quality.js'
import { frameImport, importBudget } from './import/world.js'
import { abortable, decodeImage } from './loading.js'
import { asset } from './assets.js'
import * as THREE from 'three'
import { prepareBuffers } from './prepare.js'
import { worlds } from './worlds/terrain.js'
import { clamp, landscapeBuffers } from './generate.js'
export { clamp }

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

function geometry({ origin, ink, stroke, fibre }) {
  const geo = new THREE.InstancedBufferGeometry()
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
  )
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.setAttribute('origin', new THREE.InstancedBufferAttribute(origin, 3))
  geo.setAttribute('ink', new THREE.InstancedBufferAttribute(ink, 4, true))
  geo.setAttribute('stroke', new THREE.InstancedBufferAttribute(stroke, 3))
  if (fibre) geo.setAttribute('fibre', new THREE.InstancedBufferAttribute(fibre, 3, true))
  geo.instanceCount = origin.length / 3
  return geo
}

function assemble({ buffers, ...piece }) {
  return { ...piece, geometry: geometry(buffers) }
}

export function landscapePieces(detail) {
  return landscapeBuffers(detail).map(assemble)
}

function paintingPixels(image, work, longest) {
  const aspect = (image.width * (work.crop?.[2] || 1)) / (image.height * (work.crop?.[3] || 1))
  const w = Math.max(1, Math.round(longest * Math.min(1, aspect)))
  const h = Math.max(1, Math.round(longest / Math.max(1, aspect)))
  return { w, h, aspect, rgba: read(image, w, h, work.crop) }
}

// Use the same canvas, crop and smoothing rules on every path. Only numeric
// inputs and pixel buffers cross the thread boundary, never a local file URL.
function readJob(work, flat, samples, [painting, pigment, layers]) {
  const low = samples === lowSamples
  const touch = samples < 600
  const { id, dots } = work
  if (flat) return { kind: 'flat', dots, map: paintingPixels(painting, work, Math.round(samples * 0.85)) }
  if (id === 'starry') {
    const map = {
      rgba: read(pigment, 800, 800),
      zone: read(layers, 800, 800, undefined, false),
      original: read(painting, 1024, 810),
    }
    return { kind: 'starry', map, detail: low ? 2.4 : touch ? 1.58 : 1 }
  }
  if (work.url) {
    const budget = low ? importBudget.low : touch ? importBudget.touch : importBudget.desktop
    return { kind: 'import', budget, map: paintingPixels(painting, work, budget.longest) }
  }
  const detail = low ? 2.4 : touch ? 1.62 : 1
  const map = paintingPixels(painting, work, Math.round(820 / detail))
  map.frame = work.frame
  return { kind: 'riverside', id, dots, detail, map }
}

export async function sample(work, flat, samples, { retry, beforeSample, profile, signal } = {}) {
  const starry = work.id === 'starry' && !flat
  const images = [decodeImage(work.url || asset('artworks/' + work.file + '.jpg'), '原画', retry)]
  if (starry) images.push(
    decodeImage(asset('reliefs/starry-pigment.jpg'), '颜料图', retry),
    decodeImage(asset('reliefs/starry-layers.png'), '分层遮罩', retry),
  )
  const sources = await abortable(Promise.all(images), signal)
  signal?.throwIfAborted()
  profile?.mark('decodeMs')
  if (beforeSample) await beforeSample()
  profile?.mark('yieldMs')
  const result = await prepareBuffers(() => readJob(work, flat, samples, sources), signal, profile)
  signal?.throwIfAborted()
  const pieces = result.pieces.map(assemble)
  const count = pieces.reduce((n, p) => n + p.geometry.instanceCount, 0)
  const scene = { work, pieces, count, width: result.width, height: result.height, flat }
  // Restore functions locally and keep the gallery's original work identity.
  if (!flat) scene.orbital = true
  if (result.world) {
    scene.imported = true
    scene.world = frameImport(result.world)
  } else if (!flat && !starry) {
    const world = worlds[work.id]
    scene.world = result.lights ? { ...world, lights: result.lights } : world
  }
  return scene
}
