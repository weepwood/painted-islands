import { mix, tint } from '../starry/terrain.js'

const { cos, sin, abs } = Math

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
    if (p[1] > 34 && p[1] < cap - 12 && Math.abs(c) < .18 && p[1] % 44 < 12) return iron
    return tint(plaster, 1 - 0.17 * c + 0.04 * s)
  }
  // Breakwater, footing, tapered masonry, balcony and glazed lantern.
  box(6, x + 10, -2, z, 74, 11, 46, () => stone)
  box(6, x + 37, -3, z + 18, 41, 10, 68, () => tint(stone, 1.12))
  spindle(6, x, z, 4, 22, 25, 17, paint)
  spindle(6, x, z, 20, cap, 17, 12, paint, 1.58 * detail)
  spindle(6, x, z, cap - 4, cap + 2, 13, 17, () => iron, 1.35 * detail)
  spindle(10, x, z, cap, lamp + 7, 8, 8, (p, c) =>
    mix([119, 113, 83], [253, 221, 136], 0.9 - 0.7 * abs(c)), 1.18 * detail)
  spindle(6, x, z, lamp + 7, lamp + 17, 12, 0.7, () => iron, 1.3 * detail)
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    const post = (r, y) => [x + r * cos(a), y, z + r * sin(a)]
    line(6, post(16, cap), post(16, cap + 6), 1.25, iron)
    const next = a + Math.PI / 6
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
      if (side === 'front' && art.layer(u, v) === 6) return art.rgb(u, v)
      if (side === 'base' || side === 'top') return timber
      const plank = .91 + .09 * sin(p[1] * .59) + .055 * sin(a * 97)
      const bay = a * (side === 'back' ? 4 : 3) % 1
      if (b < .06 || b > .92 || bay < .05) return timber
      if (b > .33 && b < .73 && bay > .26 && bay < .79) {
        if (b < .38 || b > .69 || abs(bay - .52) < .044) return [173, 149, 115]
        return b < .51 ? [64, 67, 63] : [80, 96, 97]
      }
      return tint(tile, plank * (side === 'west' ? 1.2 : 0.87))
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
        2.45 * detail, p => tint(tile, (side === 1 ? 0.79 : 1.27) + 0.11 * sin(p[2] * 0.56)))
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
