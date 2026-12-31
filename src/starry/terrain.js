import { lightSlope } from '../lighting.js'
// Right-handed scene: x east, y up, z south. All elevations, houses and
// trees share the same continuous ground function, including the hidden north slope.
const { sin, cos, exp, abs, pow, PI } = Math
export const tau = PI * 2
export const clamp01 = (x) => Math.min(1, Math.max(0, x))
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const tint = (a, t) => [a[0] * t, a[1] * t, a[2] * t]
export const field = (x, z) =>
  sin(0.083 * x + 0.063 * z + 1.4 * sin(z * 0.051)) +
  cos(0.115 * z - 0.03 * x) +
  0.58 * sin(0.236 * x + 0.143 * z)
const hill = (x, z) => exp(-x * x - z * z)
export function height(x, z) {
  return (
    5 +
    95 * hill((x - 293) / 137, (z + 12) / 156) +
    46 * hill((x + 133) / 154, (z + 156) / 89) +
    27 * hill((x + 248) / 91, (z + 76) / 81) +
    8 * hill((x - 52) / 154, (z + 258) / 96) +
    9 * sin(x * 0.021 + z * 0.008) * cos(z * 0.019) +
    2.5 * sin(x * 0.04 - z * 0.033) +
    1.15 * sin(z * 0.056 + x * 0.088)
  )
}
export function rim(a) {
  const u = cos(a),
    v = sin(a)
  const r =
    (1 + 0.011 * sin(9 * a) + 0.008 * cos(17 * a) + 0.004 * sin(51 * a)) /
    pow(pow(abs(u), 1.165) + pow(abs(v), 1.165), 1 / 1.165)
  return [344 * u * r, 317 * v * r]
}
export function road(z) {
  return -z * 0.215 + 17 * sin(z * 0.022 + 0.6) + 8 * cos(z * 0.034) + 24
}
function trail(x, z) {
  // A bend in the village lane and a thinner path behind the church.
  const u = x - road(z)
  const v = z - 28 - 22 * sin(0.035 * x) - 0.13 * x
  return Math.min(abs(u) / (13 + 3 * sin(0.05 * z)), abs(v) / (7 + 1.6 * sin(0.035 * x)))
}
function floorPaint(scene, x, z) {
  const { rand, source } = scene
  const v = field(x, z),
    w = field(x * 0.42, z * 0.36),
    p = trail(x, z)
  const grain = rand()
  const grass = clamp01(0.49 + 0.19 * w + 0.085 * v + 0.17 * sin(z * 0.04 + x * 0.01))
  let color = mix([22, 43, 109], [40, 109, 164], grass)
  // Weave old pigment back into the meadow using only pixels classified
  // as pasture. Roofs, trees and ground shadows have their own geometry.
  const tex = source.pigment(x + 400, 515 + 0.435 * z - height(x, z) * 0.9, 3)
  if (tex) color = mix(color, tex, 0.42)
  const track = clamp01((1.44 - p + v * 0.15 + grain * 0.52) * 1.35)
  const glints = rand()
  color = mix(color, mix([73, 117, 166], [173, 211, 190], grain * 0.88 + 0.17 * w), track * 0.91)
  if (glints > 0.937 && track < 0.13)
    color = mix(color, glints > 0.993 ? [164, 175, 91] : [105, 165, 194], 0.78)
  const ao = scene.shade.at(x, z)
  let tone = (0.98 + 0.088 * v + 0.063 * w + 0.37 * (rand() - 0.5)) * ao
  const sun = height(x - 2, z + 1) - height(x + 2, z - 1)
  tone *= 1 + sun * 0.046
  const light = scene.shade.light(x, z)
  color = tint(color, tone)
  if (light > 0.01) color = mix(color, [227, 155, 67], 0.31 * light)
  return color
}

// Paint the hillside in a jittered Cartesian lattice rather than a polar
// fan, whose centre would waste most of the particles.
export function terrain(scene) {
  const { rand, point, detail } = scene
  const step = 1.89 * detail
  for (let z = -330; z <= 330; z += step)
    for (let x = -355; x <= 355; x += step) {
      const u = x + step * 0.44 * (rand() - 0.5),
        v = z + step * 0.44 * (rand() - 0.5)
      const a = Math.atan2(v / 317, u / 344)
      const [rx, rz] = rim(a)
      if (u * u + v * v > rx * rx + rz * rz + 1100) continue
      const p = trail(u, v)
      const angle =
        (p < 1.13
          ? Math.atan2(2, road(v + 1) - road(v - 1))
          : 0.48 * field(u * 0.38, v * 0.46) + 0.3 * sin(v * 0.05)) +
        (rand() - 0.5) * 0.68
      const dx = cos(angle),
        dz = sin(angle)
      const y = height(u, v)
      point(
        3,
        [u, y + (rand() - 0.5) * 1.7, v],
        floorPaint(scene, u, v),
        [dx, height(u + dx, v + dz) - y, dz],
        step * (2.7 + rand() * 1.35),
        step * 2.29,
      )
    }
  // Closed, tapered skirt with mineral seams. Independently sample
  // each rock stratum so the edge stays legible from below and behind.
  const n = Math.ceil(1170 / detail)
  for (let j = 0; j < n; j++) {
    const a = (tau * (j + 0.32 * rand())) / n
    const [x, z] = rim(a),
      [x1, z1] = rim(a + 0.008)
    const top = height(x, z)
    const [lx, lz] = lightSlope.starry
    const face = (lx * (z1 - z) - lz * (x1 - x)) / Math.hypot(x1 - x, z1 - z)
    const base = -69 + 4 * field(0.16 * x, 0.18 * z) + 2 * cos(29 * a)
    const count = Math.ceil((top - base) / (2 * detail))
    for (let k = 0; k <= count; k++) {
      const t = clamp01((k + 0.36 * (rand() - 0.5)) / count)
      const band = t + 0.041 * sin(11 * a + t * 3) + 0.012 * sin(28 * a + t * 6)
      const ridge = 0.41 * sin(band * 28) + 0.32 * cos(band * 68) + 0.17 * sin(band * 170)
      const ledge = sin(PI * t) * (.016 * ridge + .019 * sin(17 * a + 2 * t))
      const r = 1 - .024 * t - .055 * t ** 6 + ledge + .006 * (rand() - .5)
      const y = top + (base - top) * t
      const shade =
        0.5 + 0.38 * cos(3 * a + 0.2) + 0.21 * field(x * 0.56, y * 0.35) + 0.18 * sin(31 * a + t * 2)
      let color = mix([15, 23, 58], [39, 65, 108], clamp01(shade))
      // Run pigment from the distant indigo ridge along the rock strata.
      const px = 668 + 46 * sin(11 * a + 0.48 * band)
      const py = 554 + 22 * band - 8 * sin(11 * a + 0.48 * band) + 3 * sin(31 * a)
      const ore = scene.source.original(scene.source.originalIndex(px, py))
      color = mix(color, tint(ore, 0.84), 0.32)
      color = mix(
        color,
        [79, 121, 150],
        0.24 * clamp01(ridge) + 0.51 * exp(-t * 24) + 0.28 * exp(-((band - 0.68) ** 2) * 1200),
      )
      const tone = (.92 + .34 * rand() + .32 * face + .16 * ridge) * (1 - .34 * t)
      point(
        5,
        [x * r, y, z * r],
        tint(color, tone),
        [x1 - x, (rand() - 0.5) * 0.9, z1 - z],
        (7 + rand() * 5) * detail,
        4.94 * detail,
      )
    }
  }
  // Equidistant, staggered rings keep the underside dense between spokes.
  const rows = Math.ceil(62 / detail)
  for (let row = 0; row <= rows; row++) {
    const f = 1 - row / rows
    const cols = Math.max(1, Math.ceil(440 * f / detail))
    const shift = rand()
    for (let j = 0; j < cols; j++) {
      const a = tau * (j + shift) / cols
      const [x, z] = rim(a)
      const base = -69 + 4 * field(.16 * x, .18 * z) + 2 * cos(29 * a)
      const y = base * f - 96 * (1 - f) + 1.5 * sin(25 * f)
      const ore = [17 + rand() * 10, 27 + rand() * 13, 51 + rand() * 20]
      point(5, [x * .921 * f, y, z * .921 * f],
        tint(ore, .79 + .13 * sin(f * 46 + 5 * cos(5 * a)) + .1 * f),
        [-sin(a), 0, cos(a)], 12 * detail, 10 * detail)
    }
  }
}

// Occlusion and warm reflected light baked once into a small world-space grid.
export function illumination() {
  const n = 384,
    shadow = new Float32Array(n * n).fill(1),
    glow = new Float32Array(n * n)
  const index = (x, z) => Math.round(x / 2 + 192) + n * Math.round(z / 2 + 192)
  function mark(x, z, rx, rz, weight, light = false) {
    for (let j = -Math.ceil(rz); j <= rz; j++)
      for (let i = -Math.ceil(rx); i <= rx; i++) {
        const at = index(x + 2 * i, z + 2 * j)
        const influence = exp(-4 * ((i * i) / (rx * rx) + (j * j) / (rz * rz))) * weight
        if (light) glow[at] = Math.max(glow[at], influence)
        else shadow[at] *= 1 - influence
      }
  }
  return { mark, at: (x, z) => shadow[index(x, z)], light: (x, z) => glow[index(x, z)] }
}
