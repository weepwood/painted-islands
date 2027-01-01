import { lightSlope } from '../lighting.js'
import { height, mix, tint, field, clamp01, tau } from './terrain.js'
const { sin, cos, ceil, abs, max, min, exp } = Math
// x, z, width, depth, wall height, roof rise, yaw. The last cluster lies
// on the far bank of the ridge and becomes visible from the north.
export const village = [
  [56, 104, 65, 34, 38, 20, -0.32],
  [-198, 111, 42, 30, 31, 16, -0.53],
  [-153, 172, 43, 29, 24, 17, 0.81],
  [-252, 49, 33, 29, 29, 13, 0.42],
  [-265, -39, 38, 29, 35, 18, -0.62],
  [-132, -73, 41, 31, 26, 15, 1.21],
  [-28, -62, 42, 32, 30, 14, -0.28],
  [28, 225, 43, 29, 22, 13, -0.38],
  [49, 167, 36, 28, 22, 12, 1.31],
  [110, 144, 37, 28, 32, 19, -0.75],
  [-49, 83, 41, 31, 27, 14, 0.24],
  [127, 52, 48, 34, 36, 15, -0.38],
  [151, -45, 42, 34, 35, 21, -0.19],
  [200, -21, 40, 29, 23, 12, 1.08],
  [249, -31, 40, 33, 31, 19, -0.36],
  [269, 32, 34, 27, 32, 16, 0.36],
  [95, -113, 49, 27, 26, 12, 0.44],
  [16, -141, 41, 29, 22, 12, -0.38],
  [-87, -158, 43, 30, 21, 14, -1.1],
  [-154, -149, 36, 28, 30, 16, -0.42],
  [-188, -90, 39, 28, 25, 14, 0.61],
]
const walls = [
  [47, 63, 117],
  [63, 75, 126],
  [46, 68, 116],
  [63, 81, 125],
  [64, 72, 108],
]
const roofs = [
  [21, 35, 79],
  [30, 41, 93],
  [36, 43, 93],
  [33, 47, 102],
  [24, 37, 69],
]
const ink = [13, 22, 50],
  lamp = [255, 210, 94]
const dist = (x, y) => Math.sqrt(x * x + y * y)

function cottage(scene, spec, id) {
  const { point, rand, detail, shade } = scene
  const [cx, cz, w, d, h, rise, yaw] = spec
  const church = id === 0
  const co = cos(yaw),
    si = sin(yaw)
  const local = (x, y, z) => [co * x + si * z, y, -si * x + co * z]
  const [lx, lz] = lightSlope.starry
  const moon = ([x, , z]) => x * lx + z * lz
  const level = height(cx, cz) + 1
  const world = (x, y, z) => {
    const bend = 0.76 * sin(0.23 * x + 0.16 * z + 0.05 * y) + 0.48 * cos(y * 0.27 + 0.22 * z)
    return [
      cx + co * x + si * z + bend,
      level + y + 1.07 * sin((x + id) * 0.16 + 0.043 * z) + 0.56 * cos(z * 0.28 + x * 0.05),
      cz - si * x + co * z + bend * 0.7,
    ]
  }
  const mark = (x, y, z, color, dir, len = 3.8, size = 2.54) => {
    point(6, world(x, y, z), color, local(...dir), len * detail, size * detail)
  }
  shade.mark(cx - 7, cz + 4, w * 0.86, d * 0.91, 0.63)
  const pigment = (u, v) => scene.source.original(scene.source.originalIndex(u, v))
  const wallColor = church ? [85, 100, 147] : walls[id % 5]
  const roofColor = church ? [37, 54, 109] : roofs[(id * 3) % 5]
  const rough = () => 0.77 + 0.38 * rand()
  const spacing = 1.08 * detail
  // Four actual walls with independent shutters, lintels, doors and windows.
  // Vertices extend down to the terrain on each slope, even at the back.
  function wall(side, halfX, halfZ, wallTop, peak, ox = 0, oz = 0, tower = false) {
    const gable = side >= 2,
      sign = side % 2 === 0 ? 1 : -1
    const half = gable ? halfZ : halfX,
      offset = (gable ? halfX : halfZ) * sign
    const uvec = gable ? [0, 0, 1] : [1, 0, 0]
    const normal = gable ? local(sign, 0, 0) : local(0, 0, sign)
    const light = 0.86 + .44 * moon(normal) + .065 * sin(id + 1.56 * side)
    const face = (u, y, overhang = 0) =>
      gable ? [ox + offset + overhang * sign, y, oz + u] : [ox + u, y, oz + offset + overhang * sign]
    const put = (u, y, extra, col, dir, len, size) => mark(...face(u, y, extra), col, dir, len, size)
    const count = tower ? 1 : max(2, Math.round((half * 2) / 13))
    const lit = (k, row) => (id * 31 + side * 11 + k * 3 + row * 8) % 7 < (church ? 5 : 4)
    const base = tower ? wallTop - 18 : wallTop * 0.48
    const door = !tower && !gable && (id + side) % 2 === 0 ? Math.floor((count - 1) / 2) : -1
    const ww = tower ? 2.5 : 1.95,
      wh = tower ? 4.7 : 3.85
    for (let j = 0; j < count; j++) {
      const u = -half + ((j + 0.5) * 2 * half) / count
      const [wx, , wz] = world(...face(u, 0, 4))
      if (lit(j, 0) && j !== door && !tower) shade.mark(wx, wz, 11, 10, 0.85, true)
    }
    const nx = ceil((half * 2) / spacing)
    for (let m = 0; m <= nx; m++) {
      const u = half * ((2 * m) / nx - 1)
      const top = wallTop + peak * (1 - abs(u) / half)
      const [x, , z] = world(...face(u, 0))
      const floor = tower ? 12 : min(0, height(x, z) - level) - 2.5
      for (let v = floor; v < top + 0.35; v += spacing) {
        const t = u + 0.35 * (rand() - 0.5),
          y = v + 0.5 * rand()
        const stone = field(t * 0.92, v * 1.77)
        const seam = sin(y * 1.34 + 0.2 * sin(t * 0.5))
        const bevel = abs(u) > half - 1.55
        let col = tint(wallColor, light * (0.86 + 0.124 * stone + 0.075 * seam + 0.27 * rand()))
        // A patch of the painted village wall broken up by the stone courses.
        const plaster = pigment(
          556 + 11 * sin(id + side + t * 0.14) + 0.7 * seam,
          697 + 11 * cos(id * 0.7 + y * 0.16),
        )
        col = mix(col, tint(plaster, light), 0.22)
        // The projecting eave and the stone plinth shade the plaster,
        // including the gable ends revealed on the far slope.
        const eave = clamp01(1 - (top - y) / 7)
        const foot = clamp01(1 - (y - floor) / 9)
        col = tint(col, bevel ? .61 : 1 - .53 * eave - .31 * foot)
        const j = min(count - 1, Math.floor(((u + half) * count) / (half * 2)))
        const ux = u - (-half + ((j + 0.5) * 2 * half) / count)
        const isDoor = j === door && y < 16
        const row = tower && y > wallTop - 11 ? 1 : 0
        const dy = y - (base + row * 11)
        const litPane = lit(j, row)
        const lampPower = tower ? 0.55 : 0.37
        if (litPane) col = mix(col, [245, 159, 65], lampPower * exp(-(ux * ux + dy * dy) / 38))
        const gate = abs(ux) < 3.35 && isDoor
        const frame = abs(ux) < ww + 1.6 && abs(dy) < wh + 1.65
        if (gate || frame) {
          col = ink
          if (gate && abs(ux) < 2.6) col = [59 + rand() * 30, 46, 54]
          if (!gate && litPane && abs(ux) < ww && abs(dy) < wh) {
            col = mix(lamp, [255, 246, 180], rand() * 0.82)
            if (abs(dy - 1.35) < 0.35 && ww > 2) col = tint(col, 0.62)
          }
        }
        const axis =
          frame || gate || bevel
            ? [0, 1, 0]
            : rand() < 0.34
              ? [0.07, 1, 0.12]
              : [uvec[0], 0.18 * stone, uvec[2]]
        put(t, y, rand() * 0.64, col, axis, frame ? 2.4 : 3.7 + rand() * 2, 2.45)
      }
    }
    for (let j = 0; j < count; j++) {
      const u = -half + ((j + 0.5) * 2 * half) / count
      if (j === door) continue
      for (let i = -3; i <= 3; i++) put(u + i, base - wh - 1.3, 1.2, tint(wallColor, 1.29), uvec, 2.4, 1.45)
      if (lit(j, 0)) {
        for (const q of [-1, 1])
          for (let i = 0; i < 9; i++)
            put(
              u + q * 1.15,
              base - wh + (2 * wh * i) / 8,
              1.05,
              q > 0 ? [255, 230, 132] : [255, 196, 79],
              [0, 1, 0],
              2.3,
              1.86,
            )
      }
    }
  }
  for (let side = 0; side < 4; side++) wall(side, w / 2, d / 2, h, side >= 2 ? rise : 0)
  for (const sign of [-1, 1]) {
    const slant = dist(rise, d / 2)
    const moonward = moon(local(0, 0, sign)) * rise / slant
    const nx = ceil((w + 5) / spacing),
      nz = ceil((slant + 3) / spacing)
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        const x = (i / nx - 0.5) * (w + 5)
        const v = (j / nz) * (1 + 2.6 / slant)
        const rib = 0.8 * sin(x * 1.4 + sign * 0.311) + 0.28 * sin(v * 34) + 0.65 * sin(x * 0.41 + v * 3)
        const light = 1.10 + .58 * moonward + .22 * rib + .29 * rand() + .1 * sin(id * .85)
        // Sloped blue roofs sampled in the village, wrapped along each gable.
        const tex = pigment(468 + x * 0.83 + 2 * sin(id + v * 5), 666 + 13 * v + 2.3 * cos(x * 0.23 + id))
        let color = tint(mix(roofColor, tex, 0.21), light)
        if ((i + id) % 13 === 0) color = mix(color, [127, 97, 84], 0.43)
        if (rand() > 0.926) color = mix(color, [94, 139, 175], 0.41)
        if (i < 2 || i > nx - 2 || j > nz - 2) color = ink
        if (j < 2) color = tint([85, 120, 162], 1 + .45 * moonward)
        const lap = (v * 6) % 1
        if (j >= 2 && lap < .24) color = tint(color, .75)
        mark(
          x + rand() * 0.32,
          h + rise * (1 - v) + 0.6 * rand() + 0.14 * rib + .84 * lap,
          (sign * v * d) / 2,
          color,
          [2.2 * rib, -rise, (sign * d) / 2],
          5.3,
          2.74,
        )
      }
  }
  // Every chimney has a lip and four shaded sides.
  if (!church && id % 3 === 1) {
    for (let i = 0; i < 15; i++)
      for (let j = 0; j < 15; j++) {
        const a = (tau * i) / 15,
          rad = j > 12 ? 3.15 : 2.36
        mark(
          -0.23 * w + rad * cos(a),
          h + rise - 6 + j,
          -3 + rad * sin(a),
          j === 14 ? ink : tint([82, 69, 89], (0.95 + 0.27 * cos(a)) * rough()),
          [0, 1, 0],
          2.6,
          2.05,
        )
      }
  }
  if (!church) return
  // The bell tower intersects the nave. Its four-sided spire tapers
  // around a common centreline. The ridge and finial remain visible in profile.
  const ox = -19,
    oz = 5,
    top = 78,
    spire = 46
  for (let i = 0; i < 4; i++) wall(i, 9.2, 9.2, top, 0, ox, oz, true)
  // Each spire face takes light in world coordinates. Flare the lower
  // courses over the belfry so the stone cornice has a real underside.
  for (let j = 0; j < spire; j++) {
    const rad = 11.5 * (1 - j / spire) ** 1.2 + 0.44
    const flare = 1 + .21 * clamp01(1 - j / 6)
    for (let i = 0; i < ceil(rad * 7); i++) {
      const a = (tau * i) / ceil(rad * 7)
      const size = flare * rad / max(abs(sin(a)), abs(cos(a)))
      const face = Math.round(a * 4 / tau) * tau / 4
      const edge = abs(a - face) > .68
      const light = moon(local(cos(face), 0, sin(face)))
      const col = mix(ink, [106, 145, 188], clamp01(.43 + .48 * light + (edge ? .32 : 0) + .08 * sin(j)))
      mark(
        ox + size * cos(a),
        top + j,
        oz + size * sin(a),
        tint(col, rough()),
        [-0.17 * cos(a), 1, -0.17 * sin(a)],
        3,
        2.35,
      )
    }
  }
  for (let i = 0; i < 10; i++) mark(ox, top + spire + i, oz, [173, 158, 99], [0, 1, 0], 2.6, 1.7)
  for (let i = -4; i <= 4; i++) mark(ox + i, top + spire + 6, oz, [205, 177, 98], [1, 0, 0], 2.2, 1.62)
}
export function buildings(scene) {
  village.forEach((house, i) => cottage(scene, house, i))
}
