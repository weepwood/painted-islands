import { tau, tint } from '../starry/terrain.js'

const { ceil, cos, sin, max, abs, hypot } = Math

// Every primitive emits coloured, oriented strokes into the same depth
// buffer. Lengths are measured along the surface, including the hidden side.
export function geometry(point, rand, detail, oil) {
  function mark(layer, p, rgb, step, tangent = [1, 0, 0], length = 1) {
    const grain = 0.94 + 0.12 * rand()
    point(layer, p, tint(rgb, grain), tangent,
      step * length * (oil ? 3.55 : 2.65), step * (oil ? 2.1 : 2.45))
  }
  function line(layer, a, b, width, rgb) {
    const axis = b.map((v, i) => v - a[i])
    const n = max(1, ceil(hypot(...axis) / (1.35 * detail)))
    for (let i = 0; i <= n; i++) {
      const p = a.map((v, j) => v + axis[j] * i / n)
      point(layer, p, rgb, axis, max(4 * detail, width), width * Math.sqrt(detail))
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

// A varying elliptical cross section for each figure. Width follows the
// contour, depth follows the anatomy, the skirt and the parasol separately.
export function walkers(scene) {
  const { art, groundZ, height, ring, detail, id, line } = scene
  for (const { rows, foot } of art.figures) {
    const bottom = rows.at(-1)
    const x = art.X((bottom[1] + bottom[2]) / 2)
    const z = groundZ(x, foot)
    const top = rows[0][0]
    const parasol = (foot === 88 || (foot === 56 && top < 15))
    const step = (id === 'river' ? 1.22 : 1.73) * detail
    const floor = height(x, z)
    const sections = []
    // Close hats, shoulders and hems, including abrupt width changes.
    // Following only the original rows leaves horizontal gaps from above.
    for (const [v, left, right] of rows) {
      const level = foot - (bottom[0] - v) * (foot - top) / (bottom[0] - top)
      const y = art.Y(level, z)
      const centre = (left + right) / 2
      const rx = max(0.7, art.X(right) - art.X(centre))
      const canopy = parasol && v < (foot === 88 ? 21 : 18)
      const rz = canopy ? rx * 0.84 : Math.min(rx * 0.91, 0.12 * (art.Y(top, z) - art.Y(foot, z)))
      const prev = sections.at(-1)
      if (prev && y >= prev[1] - step * 0.65 && v !== bottom[0]) continue
      sections.push([art.X(centre), y, rx, rz, v])
    }
    const cap = ([x, y, , , v]) => [x, y, 0, 0, v]
    sections.unshift(cap(sections[0]))
    sections.push(cap(sections.at(-1)))
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1], b = sections[i]
      const gap = max(abs(a[0] - b[0]) + abs(a[2] - b[2]), abs(a[3] - b[3]), abs(a[1] - b[1]))
      const count = ceil(gap / (step * 1.3))
      for (let j = 1; j <= count; j++) {
        const [cx, y, rx, rz, v] = a.map((value, k) => value + (b[k] - value) * j / count)
        ring(8, cx, y, z, rx, rz, step, (p, c, s) => {
          // Let the hem meet a sloping lawn, without bending the torso.
          if (y < floor + 16) {
            const blend = Math.min(1, 1 - (y - floor) / 16)
            p[1] += (height(p[0], p[2]) - floor) * blend
          }
          const u = art.U(cx + rx * c * 0.96)
          const sampleV = max(top, Math.min(bottom[0], art.V(p[1], p[2])))
          const rgb = art.layer(u, sampleV) === 8 ? art.rgb(u, sampleV) : art.pigment(8, u, v)
          return tint(rgb, 0.91 + 0.085 * s - 0.08 * c)
        })
      }
    }
    if (parasol) {
      const u = foot === 88 ? 85 : 48
      line(8, [art.X(u), art.Y(top + 4, z), z], [art.X(u - 1), art.Y(top + 22, z), z + 3], 2, [58, 47, 43])
    }
  }
}
