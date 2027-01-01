import { tau, tint } from '../starry/terrain.js'

const { ceil, cos, sin, max, hypot } = Math

// Every primitive emits coloured, oriented strokes into the same depth
// buffer. Lengths are measured along the surface, including the hidden side.
export function geometry(point, rand, detail, oil) {
  function mark(layer, p, rgb, step, tangent = [1, 0, 0], length = 1) {
    const grain = 0.94 + 0.12 * rand()
    point(layer, p, tint(rgb, grain), tangent,
      step * length * (oil ? 3.55 : 2.65), step * (oil ? 2.1 : 2.45))
  }
  function line(layer, a, b, width, rgb, spacing = 1) {
    const axis = b.map((v, i) => v - a[i])
    const n = max(1, ceil(hypot(...axis) / (1.35 * detail * spacing)))
    for (let i = 0; i <= n; i++) {
      const p = a.map((v, j) => v + axis[j] * i / n)
      point(layer, p, rgb, axis, max(4 * detail * spacing, width), width * Math.sqrt(detail))
    }
  }
  function face(layer, base, u, v, step, paint) {
    const du = ceil(hypot(...u) / step), dv = ceil(hypot(...v) / step)
    for (let row = 0; row <= dv; row++) {
      for (let col = 0; col <= du; col++) {
        const a = (col + (rand() - 0.5) * 0.45) / du
        const b = (row + (rand() - 0.5) * 0.45) / dv
        const p = base.map((x, i) => x + u[i] * a + v[i] * b)
        mark(layer, p, paint(p, a, b), step, u)
      }
    }
  }
  function box(layer, x, y, z, w, h, d, paint, step = 2.8 * detail) {
    const base = [x - w / 2, y, z - d / 2]
    const side = [w, 0, 0], up = [0, h, 0], depth = [0, 0, d]
    for (const sign of [0, 1]) {
      const origin = [base[0] + sign * w, y, base[2] + sign * d]
      face(layer, [base[0], y, origin[2]], side, up, step, (p, a, b) => paint(p, sign ? 'front' : 'back', a, b))
      face(layer, [origin[0], y, base[2]], depth, up, step, (p, a, b) => paint(p, sign ? 'east' : 'west', a, b))
      face(layer, [base[0], y + sign * h, base[2]], side, depth, step, (p, a, b) => paint(p, sign ? 'top' : 'base', a, b))
    }
  }
  function ring(layer, x, y, z, rx, rz, step, paint, deform) {
    const n = max(6, ceil(tau * max(rx, rz) / step))
    const shift = rand()
    for (let i = 0; i < n; i++) {
      const a = (i + shift + (rand() - 0.5) * 0.36) * tau / n
      const c = cos(a), s = sin(a)
      const r = deform ? deform(a) : 1
      const p = [x + rx * c * r, y + (rand() - 0.5) * step * 0.48, z + rz * s * r]
      mark(layer, p, paint(p, c, s), step, [-s, 0, c])
    }
  }
  function spindle(layer, x, z, low, high, bottom, top, paint, step = 2 * detail) {
    const n = ceil(hypot(high - low, top - bottom) / step)
    for (let i = 0; i <= n; i++) {
      const r = bottom + (top - bottom) * i / n
      ring(layer, x, low + (high - low) * i / n, z, r, r, step, paint)
    }
  }
  return { mark, line, face, box, ring, spindle, detail, rand }
}
