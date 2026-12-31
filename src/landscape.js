import { mountainRings } from './starry/landscape.js'
import { clamp01, mix, tint } from './starry/terrain.js'

const { cos, sin, exp } = Math
const palettes = {
  garden: {
    sky: [125, 164, 189], haze: [241, 224, 187], water: [139, 177, 191],
    bank: [92, 129, 118], sun: [194, 190, 112], shade: [49, 76, 71],
  },
  beacon: {
    sky: [133, 173, 198], haze: [250, 223, 186], water: [122, 166, 170],
    bank: [139, 156, 163], sun: [233, 220, 168], shade: [65, 115, 139],
  },
  river: {
    sky: [13, 28, 66], haze: [65, 104, 135], water: [27, 59, 76],
    bank: [21, 36, 63], sun: [255, 196, 78], shade: [12, 36, 60],
  },
}

// The three reliefs share the 800-unit coordinates of their masks. Each
// extension bends in depth behind the subject and turns with the same root.
export function buildLandscape(id, detail, rand, put) {
  if (id === 'starry') return mountainRings(detail, rand, put)
  const palette = palettes[id]
  const garden = id === 'garden', night = id === 'river'
  const horizon = garden ? 48 : night ? 29 : 62
  const wave = (x, y) => sin(0.24 * y + 0.019 * x + 1.9 * sin(x * 0.042)) + 0.6 * cos(0.41 * y - x * 0.017)
  const lights = (x) => Math.max(0, cos(x * 0.046 + 1.75 * sin(x * 0.011))) ** 8

  function band(layer, spacing, bottom, edge, paint) {
    const step = spacing * detail
    for (let col = -455; col <= 455; col += step) {
      const top = edge(col)
      for (let row = top; row >= bottom; row -= step) {
        const x = col + step * (rand() - 0.5) * 0.39
        const y = row + step * (rand() - 0.5) * 0.39
        const [z, rgb, angle] = paint(x, y, top - row)
        const grain = (night ? 0.76 : 0.89) + (night ? 0.48 : 0.22) * rand()
        put(layer, x, y, z + 2 * rand(), tint(rgb, grain),
          step * (night ? 3.9 + 1.3 * rand() : 2.95), step * 2.7, angle + (rand() - 0.5) * 0.32)
      }
    }
  }

  // A vaulted sky descends to water. The surface folds forward below the
  // horizon, so an oblique view separates the shore from the reflected sky.
  band(15, 3.8, -334, () => 334, (x, y) => {
    const height = y - horizon
    const bend = 0.00026 * x * x
    if (height > 0) {
      const cloud = sin(0.029 * y + 1.24 * sin(0.016 * x)) + 0.39 * cos(0.089 * y - 0.023 * x)
      const air = clamp01(0.98 - height / 275 + 0.19 * cloud)
      let color = mix(palette.sky, palette.haze, air)
      if (night && height > 65 && rand() > 0.993) color = [243, 208, 129]
      return [-334 + bend + 12 * cloud, color, 0.32 * sin(x * 0.018 + y * 0.025)]
    }
    const ripple = wave(x, y)
    let color = mix(palette.water, palette.haze, clamp01(0.51 + 0.17 * ripple + height / 540))
    if (night) color = mix(color, palette.sun, lights(x + 4 * ripple) * (0.15 + 0.72 * rand()))
    return [-326 + bend - 1.27 * height + 2 * ripple, color, 0.075 * ripple]
  })

  // A wooded bank at La Grande Jatte, receding headlands at Honfleur
  // and a broken row of quayside roofs on the Rhône.
  const bank = (x) => {
    if (garden) return 78 + 17 * sin(x * 0.042) + 12 * cos(x * 0.091) + 6 * sin(x * 0.16)
    if (night) return 55 + 12 * sin(x * 0.029) + 7 * sin(Math.floor(x / 14) * 8)
    return 79 + 10 * cos(x * 0.025) + 4 * sin(x * 0.065)
  }
  band(16, 3.2, horizon - 8, bank, (x, y, depth) => {
    const sun = clamp01(0.31 + 0.25 * sin(0.071 * x + y * 0.027) + 0.43 * exp(-depth / 7))
    let color = mix(palette.bank, night ? palette.haze : palette.sun, sun * (garden ? 1 : 0.54))
    if (night && lights(x) > 0.48 && rand() > 0.75) color = palette.sun
    return [-237 + 0.36 * depth + 9 * sin(x * 0.035), color, garden ? 0.86 : 0.13]
  })

  // Closer bands pass in front of the original cut edge. Keep their crests
  // below the figures, lighthouse foundations and boats, including in tilt.
  const crest = (x) => -171 + 0.00053 * x * x + 8 * sin(0.034 * x) + 4 * cos(x * 0.066)
  band(17, 3.35, -319, crest, (x, y, depth) => {
    const ripple = wave(x, y)
    const z = 241 + 0.78 * depth + 4 * ripple
    if (garden && Math.abs(x) > 196 + 39 * sin(0.032 * y)) {
      const leaves = sin(x * 0.14 + 0.035 * y) + 0.56 * cos(0.082 * y - x * 0.13)
      const sun = clamp01(0.28 + 0.21 * leaves + 0.49 * exp(-depth / 22) + 0.28 * (rand() - 0.5))
      return [z + 11 * leaves, mix(palette.shade, palette.sun, sun), 1.4 + 0.4 * leaves]
    }
    const light = clamp01(0.42 + 0.19 * ripple + 0.33 * exp(-depth / 21))
    let color = mix(palette.shade, palette.water, light)
    const glint = night ? lights(x + 9 * ripple) : Math.max(0, ripple - 0.58)
    color = mix(color, night ? palette.sun : palette.haze, glint * (0.24 + 0.75 * rand()))
    return [z, color, 0.08 * ripple]
  })
}
