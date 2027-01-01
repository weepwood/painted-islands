import { lightSlope } from '../lighting.js'
import { height, tau, field, mix, tint, clamp01 } from './terrain.js'

const { sin, cos, ceil, sqrt, pow } = Math
// x, z, height, radius, lateral sweep. The tallest tree has three
// distinct secondary leaders, rooted close to the basilica's lower lane.
export const trees = [
  [-113, 182, 239, 16, 14],
  [-127, 205, 159, 10, 12],
  [-89, 182, 139, 11, 5],
  [-108, 218, 112, 11, -3],
  [-72, 228, 107, 11, -12],
  [92, 35, 107, 10, 10],
  [154, 21, 96, 9, -1],
  [220, -73, 76, 10, 6],
  [130, -145, 103, 12, 9],
  [155, -129, 85, 8, -6],
  [-64, -116, 79, 10, -6],
  [-46, -105, 58, 7, 7],
  [-110, -188, 86, 10, -7],
  [-218, -82, 104, 9, -8],
  [62, -161, 54, 8, 6],
  [13, 129, 62, 7, -4],
]

function cypress(scene, [x, z, h, r, lean], id) {
  const { point, rand, shade } = scene
  // Keep the close needles fine enough for the painted view. The same
  // samples travel all the way around the island.
  const detail = scene.detail * (id < 4 ? .62 : 1)
  // Hold the foreground group together as one dark olive silhouette.
  const foliage = (rgb, light) => id < 4
    ? [rgb[0] * light * 0.94, rgb[1] * light * 0.73, rgb[2] * light * 0.61]
    : tint(rgb, light)
  const ground = height(x, z)
  const phase = id * 2.17
  const [lx, lz] = lightSlope.starry
  const moon = a => lx * cos(a) + lz * sin(a)
  // Wrap colours from the cypress on the canvas around each crown.
  function bark(a, t) {
    const u = 207 + 17 * cos(2 * a + phase + 3 * sin(8 * t + phase)) + 7 * sin(5 * a - 11 * t)
    const v = 579 - 200 * t + 12 * sin(a * 3 + phase)
    const c = scene.source.original(scene.source.originalIndex(u, v))
    return [c[0] * 1.07, c[1] * 1.52, c[2] * 1.72]
  }
  shade.mark(x - r * 0.66, z + 4, r * 2.1, r * 1.4, 0.63)
  // Each tree has its own wind-bent centreline and a twisted crown,
  // built from overlapping lobes. The brush follows the growth of each lobe.
  function spine(t) {
    return [
      x + lean * pow(t, 1.45) + r * 0.19 * sin(phase + 9 * t) * t,
      ground - 3 + h * t,
      z + 0.39 * r * t * sin(phase + 5.3 * t) + 0.18 * lean * t,
    ]
  }
  function trunk(t, angle) {
    const [cx, cy, cz] = spine(t)
    const envelope = pow(Math.max(0, sin(Math.PI * pow(t, 0.69))), 0.5)
    const volume = 0.06 + 0.91 * envelope + 0.12 * sin(7.1 * t + phase) * (1 - t)
    const wave = angle * 7 + phase + 4.6 * sin(5 * t + phase)
    const lobes = 1 + 0.1 * sin(wave) + 0.086 * sin(angle * 3 + 9 * t) + 0.058 * cos(15 * angle + 17 * t)
    const radius = r * volume * lobes
    return [cx + radius * cos(angle), cy, cz + radius * sin(angle) * 0.88]
  }
  const step = 1.72 * detail
  for (let i = 0; i <= ceil(h / step); i++) {
    const t = Math.min(1, (i * step) / h)
    const n = ceil((tau * r * (0.43 + 0.74 * sin(t * Math.PI))) / step)
    for (let j = 0; j < n; j++) {
      const a = ((j + rand() * 0.53) * tau) / n
      const b = Math.min(1, t + (0.5 * rand() * step) / h)
      const p = trunk(b, a)
      const end = trunk(Math.min(1, b + 0.018), a + sin(a * 4 + 18 * t) * 0.044)
      const dir = [end[0] - p[0], Math.max(1, end[1] - p[1]), end[2] - p[2]]
      const folds =
        0.17 * sin(a * 7 + 4.6 * sin(t * 5 + phase)) +
        0.085 * cos(a * 14 + t * 17) +
        0.071 * sin(a * 21 - t * 26)
      const light = clamp01(0.41 + 0.32 * moon(a) + folds + 0.1 * field(a * 28, p[1] * 0.38) + 0.12 * t)
      let color = mix([10, 19, 38], [34, 86, 76], light)
      color = mix(color, bark(a, b), 0.32)
      if (rand() < 0.075) color = mix(color, [109, 124, 76], light * 0.55)
      if (cos(a + 0.65) > 0.68 && rand() < 0.19) color = mix(color, [47, 97, 127], 0.58)
      // Cool edge light picks out just the shoulders of the rising lobes.
      const rim = clamp01((moon(a) + folds - .46) * 2.3) * (.12 + .31 * t)
      color = mix(color, [82, 137, 160], rim)
      const size = 0.76 + rand() * 0.4
      point(7, p, foliage(color, 0.82 + 0.29 * rand()), dir, step * size * (4.5 + rand() * 3), 2.59 * step)
    }
  }
  // The twisting peripheral sprays give the silhouette a brush-cut edge.
  for (let j = 0; j < ceil((h * 0.8) / detail); j++) {
    const t = 0.025 + 0.854 * rand(),
      a = tau * rand(),
      k = rand(),
      length = (0.03 + 0.102 * k) * (1 - t * 0.49)
    // Bow the longer sprays away from the spine, then sweep their tips
    // upwards. The same derivative turns the oil strokes along each arc.
    const reach = r * k * (.25 + .48 * k * (1 - t))
    const light = clamp01(0.43 + 0.47 * moon(a) + rand() * 0.46)
    const color = mix([14, 27, 42], [48, 97, 86], light)
    for (let i = 0; i < 11; i++) {
      const u = i / 11,
        phi = a + 0.31 * u
      const p = trunk(t + u * length, phi)
      const width = reach * sin(u * 2.24) + 0.89 * rand()
      const slope = 2.24 * reach * cos(u * 2.24) / (length * h)
      p[0] += cos(phi) * width
      p[2] += sin(phi) * width
      point(
        7,
        p,
        foliage(mix(color, bark(phi, t + u * length), 0.25), 0.8 + .35 * u * light + rand() * 0.36),
        [lean / h + slope * cos(phi) - .18 * sin(phi), 1, slope * sin(phi) + .27 * cos(phi)],
        (6 + rand() * 5) * detail,
        (2.8 - u) * detail,
      )
    }
  }
}

function shrub(scene, x, z, r, id) {
  const { point, rand, detail, shade } = scene
  const y = height(x, z)
  shade.mark(x - 3, z, r * 1.2, r, 0.46)
  const n = ceil((2.6 * r * r) / (detail * detail))
  for (let i = 0; i < n; i++) {
    const a = tau * rand(),
      v = rand()
    const size = r * (0.87 + 0.18 * rand() + 0.13 * cos(a * 5 + v * 3 + id))
    const w = sqrt(1 - v * v) * size
    const light = clamp01(0.23 + 0.45 * v + 0.23 * cos(a) + 0.11 * sin(4 * a + 5 * v) + 0.16 * rand())
    let color = mix([15, 29, 55], [42, 98, 107], light)
    if (i % 8 === 0) color = mix(color, [92, 141, 116], light * 0.48)
    point(
      7,
      [x + cos(a) * w, y - 3 + v * size * 1.15, z + sin(a) * w],
      color,
      [-sin(a), v * 0.46, cos(a)],
      (4 + rand() * 4) * detail,
      3.2 * detail,
    )
  }
}
export function grove(scene) {
  trees.forEach((tree, id) => cypress(scene, tree, id))
  for (const [i, [x, z, r]] of [
    [-245, 18, 22],
    [-224, 24, 16],
    [-214, -14, 24],
    [-192, -43, 18],
    [-76, 34, 21],
    [-96, 45, 13],
    [-87, 63, 19],
    [119, -53, 25],
    [112, -81, 19],
    [80, -94, 23],
    [55, -102, 14],
    [47, -151, 23],
    [203, 39, 18],
    [184, 61, 14],
    [27, 131, 16],
    [-108, 141, 22],
    [-120, 129, 14],
    [-139, 153, 12],
    [-216, 119, 13],
    [-117, -118, 20],
    [5, -127, 18],
    [-30, -150, 14],
    [-20, 270, 12],
    [142, 105, 15],
    [-254, -67, 12],
  ].entries())
    shrub(scene, x, z, r, i)
}
