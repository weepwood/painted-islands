import { mix, tint } from '../starry/terrain.js'
import { walkers } from './geometry.js'
import { boat } from './boats.js'

const { cos, sin, ceil, PI, abs, max } = Math

// Trunk centre, foot row, crown underside, radii, trunk radius and lean.
export const grove = [
  [24.5, 34, 19, 83, 73, 4, -7],
  [37.2, 32, 13, 74, 69, 3, 21],
  [52.5, 38, 15, 83, 78, 5, -15],
  [64, 35, 16, 69, 72, 6, -12],
  [75.4, 37, 19, 85, 91, 5, 9],
  [96, 50, 25, 94, 94, 8, -12],
  [104, 65, 30, 72, 79, 8, 11],
  [86, 29, 18, 79, 82, 4, 7],
]

export function garden(scene) {
  const { art, groundZ, height, ring, line, detail, rand, mark } = scene
  for (const [u, foot, bottom, rx, ry, trunk, lean] of grove) {
    const x = art.X(u), z = groundZ(x, foot), h = height(x, z)
    const centre = art.Y(bottom, z) + ry + 9
    const bark = [68, 67, 48]
    const step = 1.8 * detail
    for (let y = h - 2; y < centre; y += step) {
      const f = (y - h) / (centre - h)
      const r = trunk * (1.1 - 0.43 * f + 0.45 * Math.exp(-f * 16))
      ring(7, x + lean * f ** 2, y, z, r, r, step, (p, c) => {
        const a = art.U(p[0]), b = art.V(y, p[2])
        return tint(art.layer(a, b) === 7 ? art.rgb(a, b) : bark, 0.93 - 0.25 * c)
      })
    }
    for (let i = 0; i < 6; i++) {
      const a = i * PI / 3 + 0.2
      line(7, [x + lean * 0.42, centre - ry * 1.1, z],
        [x + lean + cos(a) * rx * 0.72, centre + 0.25 * ry * sin(4 * a), z + sin(a) * rx * 0.67],
        trunk * 1.06, bark)
    }
    // Lobed crowns, including the high and far sides. Use the tree's own
    // palette even where it was occluded by a parasol in the reference.
    const spacing = 3.7 * detail
    const rows = ceil(PI * ry / spacing)
    for (let row = 0; row <= rows; row++) {
      const b = PI * (row / rows - 0.5)
      const r = max(0.6, rx * cos(b))
      const y = centre + ry * sin(b)
      ring(7, x + lean, y, z, r, r * 0.84, spacing, (p, c, s) => {
        const a = art.U(p[0]), v = art.V(p[1], p[2])
        const pigment = v > 0 && v < 28 && art.layer(a, v) === 7
          ? art.rgb(a, v) : art.pigment(7, u + 14 * (rand() - 0.5), 2 + 9 * rand())
        const light = 0.95 + 0.19 * sin(b) - 0.12 * c + 0.07 * s + 0.18 * (rand() - 0.5)
        return tint(pigment, light)
      }, a => 1 + 0.072 * sin(7 * a + 4 * b) + 0.037 * cos(13 * a - 9 * b) + 0.035 * rand())
    }
    // Leave a small contact shadow even on the side hidden in the original.
    for (let j = 0; j < 270 / detail ** 2; j++) {
      const a = x + rand() * 53, b = z + 5 * sin(a) + 15 * (rand() - 0.5)
      const y = height(a, b)
      if (y > 0) mark(3, [a, y + 0.6, b], mix([59, 75, 51], [96, 109, 58], rand()), 1.9 * detail)
    }
  }
  walkers(scene)
  for (const args of [
    [7.8, 24.3, 37, 4, -0.1, 35], [2.3, 29.3, 48, 6, 0.22],
    [17.7, 26.9, 62, 4.8, 0.13, 18], [21.5, 31, 40, 4, -0.08, 18],
    [30.2, 26.1, 49, 5.3, 0.08, 31],
  ]) boat(scene, ...args)

  // A broken line of low trees on the opposite bank.
  const step = detail * 3.6
  for (let x = -335; x <= 335; x += 24) {
    const z = -363 + 8 * sin(x * 0.08)
    const high = height(x, z) + 9 + 17 * rand()
    for (let y = 0; y < high; y += step) {
      const r = 19 * (1 - (y / high) ** 3)
      ring(2, x, y, z, r, r, step, p => art.pigment(2, art.U(p[0]), art.V(y, p[2])))
    }
  }
}
