import { clamp01, field, mix, tau, tint } from '../starry/terrain.js'

const { abs, atan2, sin, cos, ceil, max, min, hypot } = Math

// Sea level is y = 0 in every world. The polyline gives the shoreline
// in the source painting. Its intersection with that plane is a curve in xz.
// Overview bounds include the swept radius of the parasol or the lantern
// beam. Rise and vertical centre both depend on the sine of elevation.
export const worlds = {
  garden: {
    id: 'garden', pitch: 0.51, lift: -19,
    span: 1090, rise: s => max(810, 740 + 450 * s), centre: s => 138 - 73 * s,
    shore: [[-25, 74], [0, 61], [8, 57], [11, 48], [16, 39], [22, 34], [31, 31], [42, 27], [58, 23], [68, 17]],
    stone: [58, 62, 41], sea: [112, 145, 157], soil: [108, 136, 61],
  },
  beacon: {
    id: 'beacon', pitch: 0.38, lift: -76,
    span: 1150, rise: s => max(782, 575 + 680 * s), centre: () => 60,
    shore: [[-20, 68], [0, 64], [37, 53], [61, 42], [100, 41]],
    stone: [105, 87, 69], sea: [118, 151, 155], soil: [195, 178, 135],
  },
  river: {
    id: 'river', pitch: 0.356, lift: -104,
    span: 1090, rise: s => max(790, 445 + 595 * s), centre: s => 50 - 70 * s,
    shore: [[-20, 106], [0, 100], [15, 90], [38, 81], [52, 77], [65, 76], [78, 80], [92, 86], [100, 90]],
    stone: [30, 39, 68], sea: [26, 53, 91], soil: [69, 91, 113],
  },
}

export function coast(points, u) {
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i]
    if (u > x) continue
    const [a, b] = points[i - 1]
    return b + (y - b) * clamp01((u - a) / (x - a))
  }
  return points.at(-1)[1]
}

export function radius(a) {
  const r = 412 + 4 * sin(7 * a) + 2 * sin(19 * a) + 1.4 * sin(41 * a)
  return r / (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** 0.2
}

export function topography(world, art) {
  const { id, pitch, shore } = world
  const waterZ = v => (-art.Y(v, 0) * cos(pitch)) / sin(pitch)
  function height(x, z) {
    const side = z - waterZ(coast(shore, art.U(x))) + 2.2 * sin(0.063 * x) + 1.8 * sin(0.15 * z)
    const far = (id === 'garden' ? -337 : id === 'beacon' ? -342 : -319) - z
      + 8 * sin(0.02 * x) + 4 * cos(0.061 * x)
    if (far > 0) return (id === 'garden' ? 17 : 9) * clamp01(far / 48) * (1 + 0.2 * sin(x * 0.06))
    if (side <= 0) return 0
    const roll = sin(0.012 * x + z * 0.009) + 0.72 * cos(0.025 * z - x * 0.013)
    const h = id === 'garden' ? 19 + 7 * roll + 6 * sin(x * 0.025) : 12 + 3 * roll
    // The grass slopes down into the left foreground below the picnickers.
    const terrace = id === 'garden' ? 1 - 0.86 * clamp01((-x - 75) / 105) * clamp01((z - 202) / 126) : 1
    return terrace * clamp01(side / 112) * (h + 0.7 * field(x, z))
  }
  // Invert the reference projection on the actual uneven ground. Every
  // object's base uses the same function as the paint under its feet.
  function groundZ(x, v) {
    let lo = -440, hi = 440
    for (let i = 0; i < 15; i++) {
      const z = (lo + hi) / 2
      if (art.V(height(x, z), z) < v) lo = z
      else hi = z
    }
    return (lo + hi) / 2
  }
  return { waterZ, groundZ, height }
}

const strata = a => 95 + 16 * sin(7 * a) + 9 * cos(23 * a) + 5 * sin(47 * a)

export function terrain(scene) {
  const { id, art, height, groundZ, rand, detail, mark, stone, sea, soil } = scene
  const garden = id === 'garden', river = id === 'river'
  const shadows = art.figures.map(({ rows, foot }) => {
    const [, left, right] = rows.at(-1)
    const x = art.X((left + right) / 2)
    const width = 5 + (art.X(right) - art.X(left)) / 2
    return { x, z: groundZ(x, foot), width }
  })
  function shade(x, z) {
    if (id === 'beacon') {
      // Diffuse shadow in the sand beneath the two rows of wooden piles.
      const shade = clamp01((x - 95) / 58) * clamp01((362 - x) / 45)
      return 1 - 0.09 * shade * clamp01((118 - abs(z + 17)) / 48)
    }
    for (const spot of shadows) {
      const dz = (z - spot.z) / min(15, spot.width)
      if (abs(dz) > 1) continue
      const dx = (x - spot.x - 4) / (spot.width + 6)
      if (dx * dx + dz * dz < 1) return 0.66 + 0.34 * (dx * dx + dz * dz)
    }
    return 1
  }
  function surface(x, z, step, outside) {
    const y = height(x, z)
    const u = art.U(x), v = art.V(y, z)
    const water = y === 0
    let layer = water ? 4 : 3
    let rgb
    const distance = max(0, -u, u - 100, -v, v - 100)
    const noise = field(x, z)
    const base = water ? sea : soil
    if (distance > 12 || outside > 10) {
      rgb = tint(base, 0.88 + 0.12 * noise + 0.09 * sin(x * 0.015 + z * 0.045))
    } else {
      if (!water && z < -295) {
        layer = 2
        rgb = river ? [28, 46, 71] : art.pigment(2, u, v)
      } else {
        const bank = river ? 5 : id === 'beacon' && v >= 84 - (u - 30) * 0.1 ? 5 : 3
        rgb = art.pigment(water ? 4 : bank, u, v)
      }
      const fade = clamp01(max(distance / 12, outside / 10))
      if (fade) rgb = mix(rgb, tint(base, 0.9 + 0.13 * noise), fade)
    }
    if (id === 'beacon' && layer !== 2) {
      // Wet sand darkens toward the sea, with reflected light under the pier.
      rgb = tint(rgb, 0.948 + 0.088 * clamp01((x - 90) / 65))
    }
    if (outside > 0) layer = 15
    else if (layer === 3) rgb = tint(rgb, shade(x, z))
    const angle = river ? art.angle(u, v) : 0
    const tangent = water ? [1, 0, 0.24 * sin(x * 0.05 + z * 0.2) - 0.56 * sin(angle)]
      : [cos(angle), 0.035 * noise, -sin(angle)]
    mark(layer, [x, y - max(0, outside) * 0.48, z], rgb, step, tangent)
  }
  // Uniform world-space spacing preserves side views and steep pitches.
  // The annulus continues all the way around the island when zoomed in.
  for (const outer of [false, true]) {
    const step = (outer ? 6.4 : garden ? 2.28 : 2.45) * detail
    const limit = outer ? 830 : 424
    for (let a = -limit; a < limit; a += step) {
      for (let b = -limit; b < limit; b += step) {
        const x = a + step * (rand() - 0.5) * 0.47
        const z = b + step * (rand() - 0.5) * 0.47
        const distance = hypot(x, z)
        if (distance > limit * (outer ? 1 : 1.42)) continue
        const edge = distance - radius(atan2(z, x))
        if (outer ? edge < -step * 0.4 : edge > 0) continue
        surface(x, z, step, outer ? max(0.01, edge) : 0)
      }
    }
  }
  // Rock strata fold inward and close under the centre of the island.
  const step = 5.1 * detail
  const count = ceil(tau * 495 / step)
  for (let col = 0; col < count; col++) {
    const a = tau * col / count, c = cos(a), s = sin(a)
    const r = radius(a), h = height(c * r, s * r)
    const cut = strata(a)
    const n = ceil((cut + h) / step)
    for (let row = 0; row <= n; row++) {
      const t = row / n
      const seam = sin(39 * a + 1.7 * t) + 0.55 * sin(79 * a - 3 * t)
      const d = r - t ** 2 * 55 + t * 6 * seam
      const y = h - (cut + h) * t
      const shade = 1.1 - 0.56 * t + 0.13 * seam + 0.09 * sin(y * 0.42 + 6 * a)
      mark(5, [c * d, y, s * d], tint(stone, shade), step, [s, 0.25 * seam, -c])
    }
  }
  for (let r = 0; r < 480; r += step * 1.55) {
    const cols = max(1, ceil(tau * r / (step * 1.55)))
    for (let j = 0; j < cols; j++) {
      const a = tau * j / cols, edge = radius(a) - 55
      if (r > edge + 8) continue
      const cut = strata(a)
      const y = -155 + (155 - cut) * (r / edge) ** 3
      mark(5, [r * cos(a), y, r * sin(a)], tint(stone, 0.4 + rand() * 0.23), step * 1.6)
    }
  }
}
