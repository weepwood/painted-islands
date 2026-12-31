import { mix, tint } from '../starry/terrain.js'
import { walkers } from './figures.js'
import { boat } from './boats.js'

const { cos, sin, ceil, PI, max } = Math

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
    // Thin trunks still need a closed cross section in side views.
    const step = Math.min(3, 1.8 * detail)
    for (let y = h - 2; y < centre; y += step) {
      const f = (y - h) / (centre - h)
      const r = trunk * (1.1 - 0.43 * f + 0.45 * Math.exp(-f * 16))
      ring(7, x + lean * f ** 2, y, z, r, r, step, (p, c) => {
        const a = art.U(p[0]), b = art.V(y, p[2])
        return tint(art.layer(a, b) === 7 ? art.rgb(a, b) : bark, 0.93 - 0.25 * c)
      })
    }
    // Fork below the crown. The root of each branch follows the same
    // quadratic lean as the trunk, then splits into finer, rising twigs.
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + u, c = cos(a), s = sin(a)
      const y = centre - ry * (1.06 + .32 * rand())
      const f = (y - h) / (centre - h)
      const start = [x + lean * f ** 2, y, z]
      const joint = [x + lean * f + c * rx * .32, centre - ry * .82, z + s * rx * .3]
      const end = [x + lean + c * rx * .66, centre - ry * (.32 + .35 * rand()), z + s * rx * .56]
      line(7, start, joint, trunk * 1.32, bark)
      line(7, joint, end, trunk * .91, tint(bark, 1.15))
      line(7, joint, [end[0] - rx * .26 * s, end[1] + 17, end[2] + rx * .26 * c], trunk * .57, bark)
      // Outlying bunches overlap the fork tips and scallop the underside.
      const bunch = rx * (.22 + .11 * rand())
      for (let j = 0; j <= 12 / detail; j++) {
        const b = PI * (j * detail / 12 - .5)
        const r = bunch * cos(b)
        ring(7, end[0], end[1] + bunch * sin(b), end[2], r, r, 4 * detail,
          (p, east) => tint(art.pigment(7, u + 9 * (rand() - .5), 4 + 8 * rand()),
            .86 + .16 * sin(b) - .12 * east + .12 * rand()))
      }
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
        // Stagger leaf masses above the forks, leaving cooler pockets
        // between them. Fade the displacement out at both poles.
        const clump = cos(b) * (sin(8*c + 5*s + 3*b + u) + .44*cos(13*s - 8*b))
        const a = art.U(p[0]), v = art.V(p[1], p[2])
        const pigment = v > 0 && v < 28 && art.layer(a, v) === 7
          ? art.rgb(a, v) : art.pigment(7, u + 14 * (rand() - 0.5), 2 + 9 * rand())
        // Displace after pigment lookup so the same reference pixels
        // and random stream still feed all the figures and boats.
        p[1] += ry * .115 * clump
        p[0] += c * r * .065 * clump
        p[2] += s * r * .054 * clump
        const light = 1 + .31 * sin(b) + cos(b) * (-.24 * c + .09 * s) + .15 * clump + .18 * (rand() - .5)
        return tint(pigment, light)
      }, a => 1 + 0.072 * sin(7 * a + 4 * b) + 0.037 * cos(13 * a - 9 * b) + 0.035 * rand())
    }
    // Leave a small contact shadow even on the side hidden in the original.
    for (let j = 0; j < 270 / detail ** 2; j++) {
      const a = x + rand() * 51 - 4, b = z - .23 * (a - x) + 17 * (rand() - 0.5)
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
