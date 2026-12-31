import { coast } from './terrain.js'
import { tint } from '../starry/terrain.js'

const { abs, ceil, sin, PI } = Math

// Keel and gunwales follow the same bent hull. Build both sides and an
// inset deck, then either rig a sail or lay thwarts across the open boat.
export function boat(scene, u, v, length, beam, skew, sail = 0) {
  const { art, waterZ, detail, mark, line, id } = scene
  const garden = id === 'garden'
  const x = art.X(u), z = waterZ(v)
  const step = (garden ? 1.32 : 1.85) * detail
  const n = ceil(length / step)
  const wood = garden ? [92, 68, 51] : [21, 32, 60]
  const trim = garden ? [210, 166, 108] : [109, 133, 150]
  const height = beam * 0.84
  for (let i = 0; i <= n; i++) {
    const t = 2 * i / n - 1
    const dx = length * t / 2
    const w = beam * (1 - t * t)
    const y = height * (0.86 + 0.36 * abs(t) ** 4)
    const centre = z + skew * dx
    for (const side of [-1, 1]) {
      for (let j = 0; j <= ceil(y / step); j++) {
        const h = j / ceil(y / step)
        const p = [x + dx, h * y, centre + side * w * (0.54 + 0.46 * h)]
        const uv = [art.U(p[0]), art.V(p[1], p[2])]
        const color = art.layer(...uv) === 9 ? art.rgb(...uv) : wood
        mark(9, p, h === 1 ? trim : tint(color, 0.86 + h * 0.17), step, [1, 0, skew])
      }
    }
    for (let j = -w; j <= w; j += step) {
      const seat = !garden && abs(sin(PI * 4 * t)) < 0.13
      mark(9, [x + dx, (seat ? 0.91 : 0.52) * y, centre + j], seat ? trim : wood, step)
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
      const rgb = art.pigment(9, art.U(p[0]), art.V(y, p[2]))
      mark(9, p, tint(rgb, 1.06), step, [0, 1, 0])
    }
  }
}
