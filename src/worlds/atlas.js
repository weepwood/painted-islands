import { gardenAtlas } from './garden-perspective.js'
import { contours } from './contours.js'

const { sin, cos, max, min, floor } = Math

// The frame is the projection of a reference camera. Use it
// only at construction time. No view-dependent texture fetches or billboards.
export function atlas(map, world, rand) {
  const { w, h, rgba, frame: [cx, cy], angles } = map
  const { id, pitch, lift } = world
  const { ids, figures } = contours(id, w, h, rgba)
  const nearest = new Map()
  const X = u => (u / 50 - 1) * cx
  const Y = (v, z) => ((1 - v / 50) * cy - lift + sin(pitch) * z) / cos(pitch)
  const U = x => 50 * (1 + x / cx)
  const V = (y, z) => 50 * (1 - (cos(pitch) * y - sin(pitch) * z + lift) / cy)
  const index = (u, v) => max(0, min(w - 1, floor(w * u / 100)))
    + w * max(0, min(h - 1, floor(h * v / 100)))
  const color = k => [rgba[4 * k], rgba[4 * k + 1], rgba[4 * k + 2]]

  // A multi-source flood fills behind silhouettes with paint from the
  // same material. Never repeat a hidden person on the ground or in the sky.
  function donors(layer) {
    if (nearest.has(layer)) return nearest.get(layer)
    const field = new Int32Array(ids.length).fill(-1)
    const queue = new Int32Array(ids.length)
    let end = 0
    for (let i = 0; i < field.length; i++) {
      if (ids[i] === layer) {
        field[i] = i
        queue[end++] = i
      }
    }
    if (!end) throw new Error('No pigment for ' + id + ' layer ' + layer)
    function visit(i, k) {
      if (field[i] === -1) {
        field[i] = k
        queue[end++] = i
      }
    }
    for (let start = 0; start < end; start++) {
      const i = queue[start], k = field[i]
      if (i % w) visit(i - 1, k)
      if (i % w < w - 1) visit(i + 1, k)
      if (i >= w) visit(i - w, k)
      if (i < ids.length - w) visit(i + w, k)
    }
    nearest.set(layer, field)
    return field
  }
  function pigment(layer, u, v) {
    const k = index(u, v)
    if (ids[k] === layer) return color(k)
    const field = donors(layer)
    const j = field[k]
    // Break up long runs of the same boundary colour in disocclusions.
    const a = 100 * (j % w + 0.5) / w, b = 100 * (floor(j / w) + 0.5) / h
    const radius = min(14, Math.hypot(u - a, v - b) * 0.72)
    const other = index(a + (rand() - 0.5) * radius, b + (rand() - 0.5) * radius)
    return color(ids[other] === layer ? other : j)
  }
  return {
    X, Y, U, V, figures, pigment,
    ...(id === 'garden' && { ...gardenAtlas(cx,cy), skyU: U, skyV: V }),
    layer: (u, v) => ids[index(u, v)],
    rgb: (u, v) => color(index(u, v)),
    angle: (u, v) => angles?.[index(u, v)] || 0,
  }
}
