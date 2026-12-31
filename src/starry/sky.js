import { tau, clamp01, tint, mix } from './terrain.js'
const { sin, cos, asin } = Math

// The atmosphere is a world-space ring. Only its distant arc is visible
// so a viewer never has to look through the near sky to see the village.
export function heavens(scene) {
  const { detail, source, point, rand } = scene
  const radius = 388
  function dust(layer, theta, y, angle, rgb, r, scale = 1) {
    const jitter = (rand() - 0.5) * 0.31
    const u = cos(angle + jitter),
      v = sin(angle + jitter)
    point(
      layer,
      [r * sin(theta), y, -r * cos(theta)],
      rgb,
      [u * cos(theta), v, u * sin(theta)],
      (6.3 + rand() * 3.2) * detail * scale,
      3.32 * detail * scale,
    )
  }
  // The front arc follows the original arrangement of stars and swirls.
  for (let col = 68; col < 717; col += 1.46 * detail) {
    const sx = col + 0.6 * rand()
    const theta = asin((sx - 400) / radius)
    for (let y = 123; y < 427; y += 1.47 * detail) {
      const sy = y + rand() * 0.69
      if (
        sy > 414 + 10 * sin(0.027 * sx) + rand() * 9 ||
        (sx < 87 + 8 * sin(0.056 * sy) + 5 * cos(0.18 * sy) && sy > 305 + 9 * sin(0.26 * sx))
      )
        continue
      const tree = 192 + 0.224 * (sy - 246)
      const reach = 14 + 0.088 * (sy - 246)
      const at = source.index(sx, sy)
      let layer = source.ids[at]
      let rgb = source.pixel(at)
      let angle = source.angle[at]
      // The tree has moved into the foreground. Continue the cloud through
      // its former silhouette, using the streamlines at both edges.
      const left = tree - reach - 5,
        right = tree + reach + 1
      if (sy > 239 && sx > left && sx < right && sy < 391 + 6 * sin(0.21 * sx)) {
        const blend = clamp01((sx - left) / (right - left))
        const bend = 5 * sin(blend * Math.PI) * sin(sy * 0.054)
        const a = source.index(left - 7 * blend, Math.min(351, sy - 0.18 * (sx - left) + bend))
        const b = source.index(right + 7 * (1 - blend), Math.min(382, sy + 0.18 * (right - sx) + bend))
        const da = source.angle[a],
          db = source.angle[b]
        rgb = mix(source.pixel(a), source.pixel(b), blend)
        angle = da + blend * 0.5 * Math.atan2(sin(2 * (db - da)), cos(2 * (db - da)))
        layer = 2
      }
      if (layer !== 1 && layer !== 2 && layer !== 10) continue
      // Preserve the negative space inside the yellow crescent. Pick up
      // more of its vertical halo to compensate for the high sky's slope.
      const lunar = Math.hypot((sx - 646) / 59, (sy - 263) / 72)
      if (lunar < 1.12) {
        const k = source.originalIndex(922 + 1.48 * (sx - 646), 141 + 1.12 * (sy - 263))
        rgb = mix(rgb, tint(source.original(k), 1.06), clamp01(6 * (1.12 - lunar)))
        angle = source.originalAngle[k]
      }
      if(sy>197 && sy<224 && sx>197 && sx<234 && rgb[0]>67 && rgb[2]<rgb[0]*1.48)continue
      const r =
        radius + 5 * sin(theta * 13 + 0.034 * sy) + 1.8 * cos(theta * 17 + 0.078 * sy) + (rand() - 0.5) * 3
      dust(layer === 10 ? 10 : 2, theta, 429 - sy, angle, rgb, r)
    }
  }

  // An unbroken belt of wind. Warp the streamlines of the original sky
  // around the horizon, sharing pigment where each passage overlaps.
  const wave = (a) => Math.sin(a * 7 + 1.5 * Math.sin(a * 4)) + 0.58 * Math.cos(a * 13 - 3 * Math.cos(3 * a))
  for (let a = 0.68; a < tau - 0.67; a += 0.00447 * detail) {
    const phase = a + 0.04 * cos(5 * a)
    const start = clamp01(Math.min(a - 0.68, tau - 0.67 - a) * 2.86)
    const k = wave(phase)
    const centre = 82 + 15 * k + 9 * cos(phase * 7.5)
    const width = (111 + 22 * sin(phase * 9) + 11 * sin(phase * 15)) * start
    const top = centre + width
    const bottom = centre - width * 0.81
    const r = 410 + 4 * sin(8 * a)
    for (let y = bottom - 11; y < top + 11; y += 1.63 * detail) {
      const t = y - centre
      if (Math.max(y - top, bottom - y) > 5 * sin(y * 1.28 + a * 86) + rand() * 8) continue
      const theta = a + 0.0019 * rand()
      const h = y + rand() * 0.77
      const u = (a - 0.59) * 0.53 + 0.082 * sin(a * 2) + 0.016 * cos(h * 0.053)
      const ix = 532 - 225 * cos(u * tau)
      const iy = 293 - 1.23 * t + 18 * cos(theta * 12) + 5 * sin(ix * 0.029 + t * 0.095)
      const at = source.originalIndex(ix, iy)
      const c = source.original(at)
      const m = (0.81 + 0.072 * cos(17 * theta) + 0.074 * cos(t * 0.098)) * (0.78 + 0.22 * start)
      const pigment = tint([Math.min(c[0], c[2] * 0.76) * 0.87, c[1], c[2] * 1.14], m)
      let dir = source.originalAngle[at] * Math.sign(sin(u * tau))
      dir += 0.21 * cos(theta * 9) + 0.23 * sin(theta * 14)
      dust(2, theta, h, dir, pigment, r + 2.3 * sin(t * 0.1 + theta * 17), 1.1)
    }
  }

  // Larger whorls are selected from distinct areas of the two sources.
  // The broken elliptical outline follows the strokes, rather than a crop line.
  for (const [centre, altitude, w, h, sx, sy, dx, dy, reverse] of [
    [1.53, 109, 208, 123, 515, 288, 234, 174, 1],
    [3.16, 121, 220, 116, 392, 306, 148, 96, 0],
    [4.77, 104, 196, 104, 678, 341, 203, 109, 0],
  ]) {
    for (let x = -w; x < w; x += 1.62 * detail)
      for (let y = -h; y < h; y += 1.65 * detail) {
        const a = x / w,
          b = y / h
        const rr = a * a + b * b
        const fade = clamp01(
          (1 - rr) * 2.35 + 0.19 * sin(y * 0.22 + x * 0.013) + 0.15 * cos(x * 0.13 + y * 0.08),
        )
        if (fade < rand()) continue
        const ix = sx + dx * a * (reverse ? -1 : 1),
          iy = sy - dy * b
        const frame = centre === 3.16
        const at = frame ? source.index(ix, iy) : source.originalIndex(ix, iy)
        const color = frame ? source.pixel(at) : source.original(at)
        const rotation = (frame ? source.angle[at] : source.originalAngle[at]) * (reverse ? -1 : 1)
        const base = frame ? color : [color[0] * 0.85, color[1] * 1.05, color[2] * 1.16]
        const value = tint(base, 0.9 + 0.13 * rand())
        const theta = centre + asin((x + rand() * 0.7) / radius)
        dust(
          2,
          theta,
          altitude + y + rand() * 0.69,
          rotation,
          value,
          385 - 4 * fade + 3 * cos(y * 0.089 + theta * 21),
        )
      }
  }
  // Isolated stars stand in front of the belt. The northern moon uses the
  // actual crescent in Van Gogh's canvas, including the ring of short marks.
  for (const [a, h, r, sx, sy, s, moon] of [
    [1.22, 238, 30, 249, 163, 21],
    [1.48, 235, 42, 473, 182, 40],
    [1.89, 193, 26, 251, 241, 30],
    [2.19, 250, 22, 305, 181, 27],
    [2.42, 135, 33, 325, 387, 43],
    [2.72, 195, 68, 922, 141, 91, true],
    [3.005, 266, 24, 164, 196, 29],
    [3.28, 232, 31, 251, 241, 27],
    [3.72, 199, 40, 473, 182, 39],
    [4.06, 99, 26, 249, 163, 19],
    [4.11, 247, 26, 525, 272, 32],
    [4.47, 190, 24, 164, 196, 30],
    [4.62, 241, 33, 473, 182, 38],
    [4.92, 204, 39, 325, 387, 40],
    [5.07, 121, 22, 249, 163, 21],
  ]) {
    for (let u = -r; u < r; u += 1.36 * detail)
      for (let v = -r; v < r; v += 1.37 * detail) {
        const x = u / r,
          y = v / r,
          dist = x * x + y * y
        if (dist > 1 - 0.16 * rand() + 0.06 * sin(u + v)) continue
        const at = moon ? source.originalIndex(sx + s * x, sy - s * y) : source.index(sx + s * x, sy - s * y)
        const angle = moon ? source.originalAngle[at] : source.angle[at]
        let color = moon ? source.original(at) : source.pixel(at)
        if (moon) color = [color[0] * 1.12, color[1] * 1.14, color[2]]
        color = mix(color, [36, 76, 136], 0.38 * dist ** 2)
        dust(
          10,
          a + asin((u + rand() * 0.45) / 367),
          h + v + rand() * 0.5,
          angle,
          color,
          368 - r * 0.17 * (1 - dist) + rand() * 1.36,
          0.96,
        )
      }
  }
}
