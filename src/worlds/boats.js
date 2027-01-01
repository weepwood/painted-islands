import { lightSlope } from '../lighting.js'
import { coast } from './terrain.js'
import { mix, tint } from '../starry/terrain.js'

const { abs, ceil, sin, PI } = Math

// Keel and gunwales follow the same bent hull. Build both sides and an
// inset deck, then either rig a sail or lay thwarts across the open boat.
export function boat(scene, u, v, length, beam, skew, sail = 0) {
  const { art, waterZ, detail, mark, line, id } = scene
  const garden = id === 'garden'
  const z = waterZ(v), x = art.X(u,z)
  const step = (garden ? 1.32 : 1.85) * detail
  const n = ceil(length / step)
  const wood = garden ? [92, 68, 51] : [21, 32, 60]
  const trim = garden ? [210, 166, 108] : [109, 133, 150]
  const height = beam * 0.84
  const [lx, lz] = lightSlope[id]
  for (let i = 0; i <= n; i++) {
    const t = 2 * i / n - 1
    const dx = length * t / 2
    const w = beam * (1 - t * t)
    const y = height * (0.86 + 0.36 * abs(t) ** 4)
    const centre = z + skew * dx
    for (const side of [-1, 1]) {
      for (let j = 0; j <= ceil(y / step); j++) {
        const h = j / ceil(y / step)
        // A narrow waterline, flared bilge and rolled gunwale. Follow
        // the derivative of the sheer and the changing half-beam in x.
        const flare = .46 + .54 * h + .14 * sin(PI*h)
        const p = [x + dx, h * y, centre + side * w * flare]
        const slope = skew - side * flare * 4 * t * beam / length
        const tangent = [1, 2.88 * height * h * t**3 / length, slope]
        const uv = [art.U(p[0],p[2],p[1]), art.V(p[1], p[2])]
        const color = art.layer(...uv) === 9 ? mix(wood, art.rgb(...uv), side > 0 ? .84 : .26) : wood
        const light = side * (lz - slope * lx)
        const rail = tint(trim, 1.08 + .25 * light + .15 * sin(15*t))
        const planks = tint(color, .58 + .46 * h + .22 * light)
        mark(9, p, h === 1 ? rail : planks, step, tangent)
      }
    }
    const seat = abs(t) < .8 && abs(sin(PI * 4 * t)) < .16
    const inside = w * (seat ? .94 : .78)
    for (let j = -inside; j <= inside; j += step) {
      const edge = inside ? abs(j) / inside : 0
      const level = seat ? .88 : .38 + .19 * edge**2
      const paint = seat ? tint(trim, .94 - .29 * edge) : tint(wood, .84 - .31 * edge)
      mark(9, [x + dx, level * y, centre + j], paint, step, seat ? [0,0,1] : [1,0,skew])
    }
    if (i === 0 || i === n) {
      line(9, [x + dx,0,centre], [x + dx,y + beam * .42,centre], step * 1.76, trim)
    }
  }
  if (!sail) {
    if (!garden) {
      // Run a slack mooring line from the bow to a post on the near bank.
      const bow = x - 0.5 * length
      const post = bow + 24
      const bank = waterZ(coast(scene.shore, art.U(post))) + 12
      const foot = scene.height(post, bank)
      scene.spindle(6, post, bank, foot - 1, foot + 11, 2.2, 2.2, () => wood)
      const start = [bow, 1.2 * height, z - skew * length / 2]
      const bend = [(bow + post) / 2, 3, (start[2] + bank) / 2]
      line(6, start, bend, 1.35, wood)
      line(6, bend, [post, foot + 9, bank], 1.35, wood)
      line(9, [x - 8, height, z], [x + 20, height + 4, z + beam * 1.6], 1.8, trim)
      line(9, [x - length * 0.43, height, z], [x - length * 0.33, height + 21, z], 2.7, wood)
    }
    return
  }
  line(9, [x, 1, z], [x, sail + 3, z], 1.45, wood)
  for (let y = height; y < sail; y += step) {
    const t = (y - height) / (sail - height)
    for (let b = -0.38 * length * (1 - t); b < 0.23 * length * (1 - t); b += step) {
      const billow = 4 * sin(PI * t) * (1 - (b / length) ** 2)
      const p = [x + b, y, z + 0.32 * b + billow]
      const rgb = art.pigment(9, art.U(p[0],p[2],p[1]), art.V(y, p[2]))
      const canvas = mix(rgb, [234,220,184], .52)
      mark(9, p, tint(canvas, .98 + .16*sin(PI*t)), step, [0, 1, 0])
      mark(9, [p[0],y,p[2] - 1], tint(canvas, .81), step, [0, 1, 0])
    }
  }
}
