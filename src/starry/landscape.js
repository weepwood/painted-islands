import { clamp01, mix, tau, tint } from './terrain.js'

const { sin, cos, exp, ceil } = Math

// Three concentric surfaces. Sample by arc length, closing the last column
// against the first one. Integer angular harmonics keep the seams continuous.
export function mountainRings(detail, rand, put) {
  function ring(layer, radius, spacing, bottom, summit, paint) {
    const step = spacing * detail
    const columns = ceil(tau * radius / step)
    for (let j = 0; j < columns; j++) {
      const theta = tau * j / columns
      const top = summit(theta)
      for (let row = top; row >= bottom; row -= step) {
        const a = theta + (rand() - 0.5) * 0.32 * tau / columns
        const y = row + (rand() - 0.5) * step * 0.36
        const [r, rgb, angle] = paint(a, y, top - row)
        put(layer, r * sin(a), y, -r * cos(a), rgb,
          step * (3.2 + 1.3 * rand()), step * 2.65, angle + 0.34 * (rand() - 0.5))
      }
    }
  }

  // Cobalt and turquoise bands bend around the outside of the existing
  // star belt. Shorter, brighter marks break the crests of the currents.
  ring(15, 572, 6.8, -426, () => 426, (a, y) => {
    const wind = 0.044 * y + 2.9 * sin(5 * a) + 1.3 * cos(13 * a + y * 0.018)
    const curl = sin(wind + 0.76 * sin(9 * a + 0.015 * y))
    const light = clamp01(0.39 + 0.24 * curl + 0.14 * cos(3 * wind) + 0.19 * sin(8 * a - 0.028 * y))
    let color = mix([16, 39, 94], [65, 137, 181], light)
    if (y < 0) color = mix(color, [13, 30, 67], clamp01(-y / 225))
    if (y > 75 && rand() > 0.995) color = mix(color, [255, 219, 131], 0.32 + 0.65 * rand())
    return [572 + 10 * curl, tint(color, 0.86 + 0.31 * rand()), -0.52 * cos(5 * a) + 0.21 * sin(wind)]
  })

  // A second skyline crosses the lower cloud bank, with blue folds,
  // sunken lanes and small clusters of amber windows on the far slopes.
  const ridge = (a) => 4 + 23 * sin(4 * a) + 14 * cos(9 * a) + 6 * sin(17 * a) + 3 * cos(39 * a)
  ring(16, 484, 4.7, -151, ridge, (a, y, depth) => {
    const lane = sin(15 * a + 0.021 * y) + 0.5 * cos(31 * a - 0.08 * y)
    const fold = 0.45 + 0.19 * lane + 0.16 * sin(0.25 * depth + 3 * a) + 0.2 * exp(-depth / 14)
    let color = mix([14, 32, 82], [60, 117, 161], clamp01(fold))
    if (depth > 31 && lane > 0.6 && rand() > 0.96) color = [237, 169 + 52 * rand(), 80]
    return [484 + 11 * lane, tint(color, 0.86 + 0.26 * rand()), 0.39 * cos(4 * a) - 0.32 * sin(9 * a)]
  })

  // The near side of the lower terrace passes in front of the cliff.
  // Its radius increases towards the viewer along each furrow.
  const brow = (a) => -193 + 21 * sin(5 * a) - 9 * cos(13 * a) + 5 * sin(21 * a)
  ring(17, 430, 5.4, -393, brow, (a, y, depth) => {
    const furrow = sin(19 * a + 0.039 * y + 1.3 * cos(6 * a)) + 0.58 * sin(0.19 * depth + 7 * a)
    const light = clamp01(0.29 + 0.22 * furrow + 0.4 * exp(-depth / 25) + 0.32 * (rand() - 0.5))
    const color = mix([9, 24, 52], [47, 105, 133], light)
    const gold = rand() > 0.985 && furrow > 0.67
    return [411 + 0.34 * depth + 8 * furrow, gold ? [174, 155, 78] : color, 0.38 * cos(5 * a) + 0.17 * furrow]
  })
}
