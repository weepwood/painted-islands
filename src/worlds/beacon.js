import { lightSlope } from '../lighting.js'
import { clamp01, mix, tint } from '../starry/terrain.js'

const { cos, sin, abs, atan2, PI } = Math
const [lx, lz] = lightSlope.beacon

export const towerX = -31
export const towerZ = -260

function lighthouse({ art, spindle, box, detail, line, point, rand }) {
  const x = towerX, z = towerZ
  const stone = [143, 140, 114], iron = [78, 76, 62]
  const cap = art.Y(8.4, z)
  const lamp = art.Y(4.5, z)
  const paint = (p, c, s) => {
    const u = art.U(p[0]), v = art.V(p[1], p[2])
    const plaster = s > .28 && art.layer(u, v) === 6 ? art.rgb(u, v) : stone
    const y = p[1]
    const course = 4 * (y - 21) / (cap - 21)
    const band = course - Math.floor(course)
    const facing = c * lx + s * lz
    const light = .96 + .39 * facing
    // Projecting limestone courses, narrow shadow below each ledge.
    // The landings alternate by a quarter turn around the stairwell.
    if (y > 18 && y < cap - 4) {
      const cross = Math.floor(course) % 2 ? s : c
      const slit = Math.hypot(cross * 4.9, Math.max(0, band - .56) * 10)
      const window = band > .34 && slit < 1
      const reveal = window ? -1.65 : band < .078 ? 1.65 : 0
      p[0] += reveal * c
      p[2] += reveal * s
      if (window) return tint(iron, .6 + .34 * facing + .24 * slit)
      if (band < .078) return tint([179, 174, 144], light)
      if (band > .90) return tint(stone, .72 * light)
    }
    const occlusion = 1 - .34 * clamp01((y - cap + 15) / 12) - .26 * clamp01((17 - y) / 9)
    return tint(plaster, light * occlusion)
  }
  const foundation = (p, side, a, b) => {
    if (side === 'top') return tint(stone, 1.24)
    const light = side === 'west' ? 1.08 : side === 'front' ? .93 : .72
    return tint(stone, light * (.7 + .37 * b + .05 * sin(a * 24)))
  }
  // Breakwater, footing, tapered masonry, balcony and glazed lantern.
  box(6, x + 10, -2, z, 74, 11, 46, foundation)
  box(6, x + 37, -3, z + 18, 41, 10, 68, foundation)
  spindle(6, x, z, 4, 22, 25, 17, paint)
  spindle(6, x, z, 20, cap, 17, 12, paint, 1.58 * detail)
  spindle(6, x, z, cap - 4, cap + 2, 13, 17, (p, c, s) =>
    tint(iron, .93 + .41 * (lx*c + lz*s) + .11 * (p[1] - cap)), 1.35 * detail)
  // Six glazed bays between the posts. A warm lens sits between cooler
  // upper panes and the iron sill, visible from every azimuth.
  spindle(10, x, z, cap, lamp + 7, 8, 8, (p, c, s) => {
    const pane = .5 - .5 * cos(6 * atan2(s, c))
    const lens = clamp01(1 - abs(p[1] - lamp) / 11)
    return mix([94, 105, 102], [255, 241, 164], clamp01(.06 + .48 * pane + .74 * lens))
  }, 1.18 * detail)
  spindle(6, x, z, lamp + 7, lamp + 17, 12, .7, (p, c, s) =>
    tint(iron, .98 + .41 * (lx*c + lz*s) + .13 * cos(6 * atan2(s, c))), 1.3 * detail)
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6
    const post = (r, y) => [x + r * cos(a), y, z + r * sin(a)]
    line(6, post(16, cap), post(16, cap + 6), 1.25, iron)
    const next = a + PI / 6
    line(6, post(16, cap + 6), [x + 16 * cos(next), cap + 6, z + 16 * sin(next)], 1.38, iron)
    if (i % 2 === 0) line(6, post(8, cap), post(8, lamp + 7), 1.45, iron)
  }
  for (let i = 0; i < 2400; i++) {
    const t = rand(), a = rand() * Math.PI * 2
    const r = (3 + 34 * t) * rand() ** 0.72
    const core = 1 - r / (3 + 34 * t)
    point(11, [x + 270 * t, lamp + r * cos(a), z + r * sin(a)],
      [255, 195 + rand() * 40, 95 + 112 * core], [1, 0, 0], 3 + rand() * 5 + t * 5, 1.3 + rand() * 1.5)
  }
  for (let bird = 0; bird < 3; bird++) {
    for (let i = -23; i <= 23; i++) {
      const u = abs(i / 23)
      point(14, [i * 16 / 23, 16 * (0.87 * u - 0.75 * u * u), bird],
        [237, 243, 232], [1, 0, 0], 3.4, 0.62 + 2.2 * (1 - u))
    }
  }
}

function pier({ art, height, face, line, box, spindle, detail }) {
  const timber = [112, 96, 76], tile = [144, 128, 105]
  // x, front z, width, depth, floor and eaves. Both ends of each shed
  // remain open underneath. The rear row of piles has its own footings.
  for (const [x, front, w, d, floor, eaves, rise] of [
    [151, 69, 77, 72, 106, 204, 33],
    [257, 56, 142, 98, 122, 243, 23],
    [292, -59, 72, 97, 76, 147, 19],
  ]) {
    const back = front - d, left = x - w / 2
    const paint = (p, side, a, b) => {
      const u = art.U(p[0]), v = art.V(p[1], p[2])
      if (side === 'base' || side === 'top') return tint(timber, side === 'base' ? .58 : 1)
      const eave = 1 - .39 * clamp01((b - .81) / .16)
      if (side === 'front' && art.layer(u, v) === 6) return tint(art.rgb(u, v), eave)
      const light = side === 'west' ? 1.23 : side === 'east' ? .78 : .93
      const plank = .96 + .08 * sin(p[1] * .59) + .055 * sin(a * 97)
      const bay = a * (side === 'back' ? 4 : 3) % 1
      const opening = b > .33 && b < .73 && bay > .26 && bay < .79
      const frame = b < .38 || b > .69 || abs(bay - .52) < .044
      // Move the glazing behind the siding, keeping the sill proud.
      if (opening) {
        const offset = frame ? 1.8 : -3.2
        if (side === 'east' || side === 'west') p[0] += side === 'west' ? -offset : offset
        else p[2] += side === 'front' ? offset : -offset
        if (frame) return tint([179, 153, 112], light)
        return b < .51 ? [55, 61, 62] : [85, 107, 106]
      }
      if (b < .06 || b > .92 || bay < .05) return tint(timber, light * eave)
      return tint(tile, plank * light * eave)
    }
    box(6, x, floor, front - d / 2, w, eaves - floor, d, paint, 2.55 * detail)
    box(6, x, floor - 6, front - d / 2, w + 8, 7, d + 8, () => timber)
    line(6, [x, eaves + rise + 2, back - 6], [x, eaves + rise + 2, front + 6], 4, timber)
    for (const side of [-1, 1]) {
      const edge = x + side * (w / 2 + 6)
      line(6, [edge, eaves - 5, back - 5], [edge, eaves - 5, front + 5], 5, timber)
      const post = x + side * (w / 2 - 12)
      line(6, [post, floor - 12, back], [post, floor - 12, front], 5, timber)
      line(6, [post, height(post, back) + 9, back], [post, floor - 8, front], 3.6, timber)
      for (const z of [front + 5, back - 5]) {
        line(6, [x, eaves + rise, z], [edge, eaves - 4, z], 5, timber)
      }
      face(6, [x, eaves + rise, back - 5], [side * (w / 2 + 6), -rise - 4, 0], [0, 0, d + 10],
        2.45 * detail, (p, a) => {
          const course = a * 8 % 1
          p[1] += 1.4 * course
          const light = side === 1 ? .85 : 1.25
          return tint(tile, light + .11 * sin(p[2] * .56) + .21 * (course - .5))
        })
    }
    for (const z of [back, front]) {
      for (let h = 0; h < rise; h += 2 * detail) {
        const half = w * (1 - h / rise) / 2
        line(6, [x - half, eaves + h, z], [x + half, eaves + h, z], 4.4, tile)
      }
      for (let j = 0; j < 3; j++) {
        const post = left + 12 + (w - 24) * j / 2
        const y = height(post, z)
        spindle(6, post, z, y - 2, floor, 3.25, 2.7, (p, c) => tint(timber, 1 - c * 0.26), 1.57 * detail)
        if (j < 2) line(6, [post, y + 5, z], [post + (w - 24) / 2, floor - 4, z], 3, timber)
      }
      line(6, [left, floor - 14, z], [left + w, floor - 14, z], 6, timber)
    }
  }
}

export function beacon(scene) {
  const { art, mark, detail, rand } = scene
  lighthouse(scene)
  pier(scene)
  const step = 3.8 * detail
  for (let x = -325; x <= 325; x += step) {
    for (let z = -392; z < -338; z += step) {
      const y = (9 + 5 * sin(x * 0.021) + 3 * sin(x * 0.087)) * sin(Math.PI * (z + 392) / 54)
      mark(2, [x, y + rand(), z], art.pigment(2, art.U(x), art.V(y, z)), step)
    }
  }
}
