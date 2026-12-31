import { mix, tint } from '../starry/terrain.js'
import { walkers } from './figures.js'
import { boat } from './boats.js'

const { cos, sin, abs, min, max } = Math

export function quayDepth(x) {
  return -305 + 14 * cos(0.014 * x + 3.2) + 7 * sin(0.038 * x)
}

// The quay and its reflections share the same light positions.
export function quayLights(art) {
  return [16.6, 27.5, 37.5, 45.6, 55.4, 58.6, 65.7, 81.5, 94.5].map(u => {
    const x = art.X(u), z = quayDepth(x) + 9
    return [x, max(15, min(34, art.Y(43, z))), z]
  })
}

export function river(scene) {
  const { art, box, face, mark, line, detail, rand } = scene
  const slate = [26, 36, 63], gold = [255, 201, 80]
  // Use the same nine sources as the moving reflections. The warm pool
  // falls away before reaching the rear of the next house.
  function lamplight([x,y,z], color) {
    let nearest = Infinity
    for (const [a,b,c] of scene.lights) {
      nearest = min(nearest, (x-a)**2 + (y-b)**2 + (z-c)**2)
    }
    return mix(color, gold, .41 * max(0, 1 - nearest / 1350)**2)
  }
  // The riverside facades follow the bend. Separate walls and a pair
  // of sloping roofs give each house a silhouette from all four sides.
  for (let x = -314; x < 318;) {
    const w = 15 + rand() * 24, d = 16 + rand() * 21
    const front = quayDepth(x), u = art.U(x)
    const low = 5, high = max(13, art.Y(43 - 1.9 * cos(x * 0.024) + rand() * 2.6, front))
    const roof = high + 3 + rand() * 6
    const wall = mix(slate, [49, 78, 100], rand())
    const paint = (p, side, a, b) => {
      if (side === 'front' && abs(p[0]) < 302) {
        const plaster = art.pigment(6, art.U(p[0]), art.V(p[1], p[2]))
        return lamplight(p, tint(plaster, b > .87 ? .76 : 1))
      }
      if (side !== 'base' && side !== 'top' && b > 0.43 && b < 0.68 && a * 3 % 1 > 0.71) {
        return rand() > 0.26 ? [191, 136, 52] : slate
      }
      const facing = side === 'back' ? 1.22 : side === 'west' ? 1.07 : .85
      const shade = b > .87 ? .69 : .87 + .27 * b
      return lamplight(p, tint(wall, facing * shade))
    }
    box(6, x, low, front - d / 2, w, high - low, d, paint, 2.48 * detail)
    const ridge = front - d / 2
    line(6, [x - w / 2, roof + 1, ridge], [x + w / 2, roof + 1, ridge], 3, tint(wall,1.32))
    for (const sign of [-1, 1]) {
      const eave = ridge + sign * (d / 2 + 1)
      line(6, [x - w / 2, high, eave], [x + w / 2, high, eave], 3, slate)
      face(6, [x - w / 2, roof, front - d / 2], [w, 0, 0], [0, high - roof, sign * d / 2],
        2.9 * detail, (p, a, b) => {
          p[1] += 1.15 * sin(Math.PI * b)
          const tile = tint(wall, .74 - sign * .23 + rand() * .32)
          return lamplight(p, b < .2 ? mix(tile, [110, 149, 177], .4) : tile)
        })
    }
    for (const end of [-1, 1]) {
      for (let y = high; y < roof; y += detail * 1.75) {
        const half = d * (roof - y) / (roof - high) / 2
        const dx = x + w * end / 2
        line(6, [dx, y, front - d / 2 - half], [dx, y, front - d / 2 + half], 4.2, wall)
      }
    }
    box(6, x, -1, front - d / 2, w + 5, 9, d + 14, p => lamplight(p, tint(art.pigment(6, u, art.V(4, p[2])), .87)))
    for (const sign of [-1, 1]) {
      const dx = x + sign * w / 3
      line(6, [dx, 0, front + 6], [dx, 10, front + 6], 3, slate)
    }
    x += w + 2
  }
  // The fragmented, mainly vertical bands in the oil painting are sampled
  // directly on the water. Place a lamp at the head of each reflected band.
  for (const [x, y, z] of scene.lights) {
    line(6, [x, 0, z], [x, y, z], 2, slate)
    for (let i = 0; i < 47 / detail ** 2; i++) {
      const a = rand() * Math.PI * 2, r = rand() * 4.6
      const dz = (rand() - .5) * 4
      mark(6, [x + r * cos(a), y + r * sin(a), z + dz], tint(gold, 1.19 - r * 0.08), 1.35 * detail)
    }
  }
  boat(scene, 16.7, 72.3, 153, 12, -0.29)
  boat(scene, 36.5, 76.7, 126, 15, -0.26)
  boat(scene, 57, 74.6, 143, 14, 0.035)
  walkers(scene)
}
