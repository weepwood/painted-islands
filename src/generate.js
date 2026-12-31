import { bakeShadows } from './lighting.js'
import { buildImport } from './import/world.js'
import { buildWorld } from './worlds/model.js'
import { mountainRings } from './starry/landscape.js'
import { buildIsland } from './starry/model.js'

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
function generator(seed) {
  let s = seed
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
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

// Keep all CPU work independent of the DOM and WebGL. Both thread paths
// consume the same seeded streams in exactly the same order.
export function generate(job) {
  const { kind, map, dots } = job
  const start = performance.now()
  if (kind === 'starry') {
    map.ids = new Uint8Array(800 * 800)
    for (let i = 0; i < map.ids.length; i++) map.ids[i] = clamp(Math.round(map.zone[i * 4] / 24), 0, 10)
    map.angles = directions(map.rgba, 800, 800)
    map.originalAngle = directions(map.original, 1024, 810)
  } else if (!dots) {
    map.angles = directions(map.rgba, map.w, map.h)
  }
  const sampled = performance.now()
  let result
  switch (kind) {
    case 'starry': result = starryIsland(job); break
    case 'riverside': result = riversideIsland(job); break
    case 'import': result = importedIsland(job); break
    case 'flat': result = painting(job); break
    default: throw Error('Unknown scene type')
  }
  return { ...result, directionsMs: sampled - start, geometryMs: performance.now() - sampled }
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
  buffers() {
    const n = this.count
    const data = {
      origin: this.positions.slice(0, n * 3),
      ink: this.pigment.slice(0, n * 4),
      stroke: this.brush.slice(0, n * 3),
    }
    if (this.tangents) data.fibre = this.tangents.slice(0, n * 3)
    return data
  }
}

// Use an independent stream so changes to the island do not relocate
// the surroundings. Coarser sampling also widens the marks on touch screens.
export function landscapeBuffers(detail) {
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
    buffers: data.buffers(),
    extension: true,
  }))
}

function starryIsland({ map, detail }) {
  const { original } = map
  const pixel = (buffer, k) => [buffer[4 * k], buffer[4 * k + 1], buffer[4 * k + 2]]
  const source = {
    index: (x, y) => Math.floor(y) * 800 + Math.floor(x),
    pixel: (k) => pixel(map.rgba, k),
    ids: map.ids,
    angle: map.angles,
    originalIndex: (x, y) => Math.floor(y) * 1024 + Math.floor(x),
    original: (k) => pixel(original, k),
    originalAngle: map.originalAngle,
    pigment(x, y, layer) {
      const k = this.index(x, y)
      return this.ids[k] === layer ? this.pixel(k) : null
    },
  }
  const groups = {}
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
  const pieces = Object.entries(groups).map(([id, data]) => ({ id: Number(id), buffers: data.buffers() }))
  bakeShadows(pieces, 'starry', detail)
  pieces.push(...landscapeBuffers(detail))
  return { pieces, width: 752, height: 614 }
}

function riversideIsland({ id, map, detail }) {
  const groups = {}
  const rand = generator(824819)
  // Reserve by surface. Touch sampling widens the marks and reduces the
  // surface count, while the small light and gull pools stay fixed.
  const garden = id === 'garden', river = id === 'river'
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
  const world = buildWorld({ id, map, point, rand, detail })
  const pieces = Object.entries(groups).map(([id, data]) => ({
    id: Number(id),
    buffers: data.buffers(),
    extension: Number(id) === 15,
  }))
  bakeShadows(pieces, id, detail)
  return { pieces, lights: world.lights, width: map.frame[2], height: map.frame[3] }
}

function importedIsland({ map, budget }) {
  const rand = generator(947153)
  const groups = {}
  const capacity = { 15: 17000, 18: 68000, 19: 78000, 20: 54000, 21: 33000, 22: 55000, 23: 43000 }
  const point = (id, p, rgb, tangent, length, width) => {
    const group = (groups[id] ??= new Strokes(Math.ceil(capacity[id] / budget.detail ** 2), true))
    group.surface(p, rgb, tangent, length, width, rand())
  }
  const { rise, centre, rim, ...world } = buildImport(map, budget, rand, point)
  // Farther paint first so tapered translucent edges blend with the
  // underpainting. Depth testing resolves front/back ownership on orbit.
  const pieces = [22, 18, 15, 23, 19, 21, 20].filter(id => groups[id]).map((id, order) => ({
    id, order, buffers: groups[id].buffers(), extension: id === 15,
  }))
  return { pieces, world, width: Math.max(300, world.width), height: Math.max(300, world.height) }
}

function painting({ map, dots }) {
  const { w, h, aspect, rgba, angles } = map
  const width = 690 * Math.min(1, aspect), height = width / aspect
  const cx = width / 2, cy = height / 2
  const step = 2 * cx / w
  const rnd = generator(824819)
  const data = new Strokes(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (rgba[4 * i + 3] < 64) continue
      const a = rnd(),
        jitter = dots ? 0.72 : 0.54
      const px = (x + 0.5 + (rnd() - 0.5) * jitter) * step - cx
      const py = cy - (y + 0.5 + (rnd() - 0.5) * jitter) * step
      const u = 4 * i,
        red = rgba[u],
        green = rgba[u + 1],
        blue = rgba[u + 2]
      const dir = angles ? angles[i] + (rnd() - 0.5) * 0.32 : rnd() * Math.PI
      const length = dots ? 2.58 + rnd() * 0.65 : 2.85 + rnd() * 1.25
      data.add(
        px,
        py,
        (rnd() - 0.5) * 0.5,
        red,
        green,
        blue,
        a,
        step * length,
        step * (dots ? 2.55 : 2.24),
        dir,
      )
    }
  return { pieces: [{ id: 12, buffers: data.buffers() }], width, height }
}
