import { pitch, lift } from './garden-perspective.js'
import { lightSlope } from '../lighting.js'
import { sites, isAnimal } from './figures.js'
import { lawn, seine } from './garden-light.js'
import { clamp01, field, mix, tau, tint } from '../starry/terrain.js'

const { abs, atan2, sin, cos, ceil, max, min, hypot } = Math

// Sea level is y = 0 in every world. The polyline gives the shoreline
// in the source painting. Its intersection with that plane is a curve in xz.
// Overview bounds include the swept radius of the parasol or the lantern
// beam. Rise and vertical centre both depend on the sine of elevation.
export const worlds = {
  garden: {
    id: 'garden', pitch, lift,
    // Envelope of the right-hand crown and opposite rock edge over yaw.
    span: 1090, rise: s => 810 + 550*s - 210*s*s, centre: s => 171 - 137*s*s,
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
  const waterZ = art.waterZ ?? (v => (-art.Y(v, 0) * cos(pitch)) / sin(pitch))
  function height(x, z) {
    const side = z - waterZ(coast(shore, art.U(x,z))) + 2.2 * sin(0.063 * x) + 1.8 * sin(0.15 * z)
    const far = (id === 'garden' ? -337 : id === 'beacon' ? -342 : -319) - z
      + 8 * sin(0.02 * x) + 4 * cos(0.061 * x)
    if (far > 0) return (id === 'garden' ? 17 : 9) * clamp01(far / 48) * (1 + 0.2 * sin(x * 0.06))
    if (side <= 0) return 0
    if (id === 'garden') {
      // The bank rises into the foreground, with a shoulder under the
      // red parasol and a lower terrace on the left for the picnic.
      const rise = clamp01((z-184)/157)
      const ridge = clamp01((39-abs(x+5))/29)*clamp01((z-88)/190)*clamp01((348-z)/64)
      const front = clamp01((z-300)/40)
      const right = 13.6*clamp01((z-175)/180) + 1.88*clamp01((z-355)/13)
      const hill = 5 + 28*rise + right*clamp01((x+15-14*front)/(37-10*front))
        + 14*ridge
      const grass = .64*sin(.028*x+.022*z) + .33*cos(.057*z) + .12*field(x,z)
      const hollow = clamp01((x-7)/17)*clamp01((290-z)/70)*clamp01((z-100)/90)
      const picnic = clamp01((-x-14-3*front)/10)*clamp01((z-238)/50)
      return clamp01(side/65)*(max(2,hill-10*hollow+(19-hill)*picnic) + grass)
    }
    const roll = sin(0.012 * x + z * 0.009) + 0.72 * cos(0.025 * z - x * 0.013)
    const h = 12 + 3 * roll
    return clamp01(side / 112) * (h + 0.7 * field(x, z))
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
  function groundPoint(u,v) {
    // Trace the ray through the painted foot, including the changing
    // horizontal coordinate along the ray on a sloping river bank.
    let lo = -335, hi = 410
    for (let i=0; i<18; i++) {
      const z = (lo+hi)/2, y = art.Y(v,z)
      if (height(art.X(u,z,y),z)>y) lo=z
      else hi=z
    }
    const z = (lo+hi)/2, x = art.X(u,z,art.Y(v,z))
    return { x, z, floor: height(x,z) }
  }
  return { waterZ, groundZ, groundPoint, height }
}

// One boundary for the cliff and the underside, including the folds.
export function rockEdge(a) {
  const fold = sin(39 * a + 1.7) + .55 * sin(79 * a - 3)
  return [radius(a) - 55 + 6 * fold, -95 - 16 * sin(7 * a) - 9 * cos(23 * a) - 5 * sin(47 * a)]
}

export function terrain(scene) {
  const { id, art, height, rand, detail, mark, stone, sea, soil } = scene
  const garden = id === 'garden', river = id === 'river'
  const shadows = sites(scene).map(({ x, z, h, pose }) => {
    const seated = pose === 'sit' || pose === 'seatedDress' || pose === 'picnic' || pose === 'recline'
    if (isAnimal(pose)) {
      return { x, z, width: h*.36, depth: h*.16, animal: true }
    }
    const width = seated ? h * .43 : max(6, h * .123)
    return { x: seated ? x - width * .46 : x, z, width, depth: seated ? width * .59 : width * .83 }
  })
  function shade(x, z) {
    if (id === 'beacon') {
      // Diffuse shadow in the sand beneath the two rows of wooden piles.
      const shade = clamp01((x - 95) / 58) * clamp01((362 - x) / 45)
      return 1 - 0.09 * shade * clamp01((118 - abs(z + 17)) / 48)
    }
    let shadow = 0
    for (const spot of shadows) {
      const dz = (z - spot.z) / spot.depth
      if (abs(dz) > 1.6) continue
      const dx = (x - spot.x) / spot.width
      const foot = clamp01(1 - (dx * dx + dz * dz) * .67)
      const cast = clamp01(1 - ((dx - 1.15) ** 2 * .19 + (dz + .23 * dx) ** 2))
      const strength = spot.animal ? .16*foot+.08*cast : .37*foot+.19*cast
      shadow = max(shadow, strength)
    }
    return 1 - shadow
  }
  function surface(x, z, step, outside) {
    const y = height(x, z)
    const u = art.U(x,z,y), v = art.V(y, z)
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
    if (garden && layer === 3) rgb = lawn(rgb,u,v,noise)
    if (garden && water) rgb = seine(rgb,u,v,noise)
    if (outside > 0) layer = 15
    else if (layer === 3) rgb = tint(rgb, shade(x, z))
    const angle = river ? art.angle(u, v) : 0
    const tangent = water ? [1, 0, 0.24 * sin(x * 0.05 + z * 0.2) - 0.56 * sin(angle)]
      : [cos(angle), 0.035 * noise, -sin(angle)]
    mark(layer, [x, y - max(0, outside) * 0.48, z], rgb, step, tangent)
  }
  // Keep a continuous base grid for side views and steep pitches.
  // The annulus continues all the way around the island when zoomed in.
  for (const outer of [false, true]) {
    const step = (outer ? 6.4 : garden ? 3.35 : 2.45) * detail
    const limit = outer ? 830 : 424
    for (let a = -limit; a < limit; a += step) {
      for (let b = -limit; b < limit; b += step) {
        // Subdivide only the visible foreground of the perspective lens.
        // Keep the same fixed ground samples through the whole orbit.
        if (garden && !outer && b>25 && b<396 && abs(a)*art.scale(b,0)<393) {
          const n = Math.round(art.scale(b,0))
          const gap = step/n
          for (let i=0; i<n; i++) for (let j=0; j<n; j++) {
            const x = a+gap*(i+.47*(rand()-.5)), z = b+gap*(j+.47*(rand()-.5))
            surface(x,z,gap,0)
          }
          continue
        }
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
  const [lx, lz] = lightSlope[id]
  const step = 5.1 * detail
  const count = ceil(tau * 495 / step)
  for (let col = 0; col < count; col++) {
    const a = tau * col / count, c = cos(a), s = sin(a)
    const r = radius(a), h = height(c * r, s * r)
    const [base, low] = rockEdge(a)
    const facing = c * lx + s * lz
    const n = ceil(hypot(h - low, r - base) / step)
    for (let row = 0; row <= n; row++) {
      const t = row / n
      const seam = sin(39 * a + 1.7 * t) + 0.55 * sin(79 * a - 3 * t)
      // Fold the bedding planes between the fixed shoreline and the
      // shared rockEdge. The cap still meets the last row at t = 1.
      const stratum = sin(22 * t + 2 * sin(9 * a) + .42 * seam)
      const d = r - t ** 2 * 55 + t * 6 * seam + sin(Math.PI * t) * (4 * stratum + 3 * seam)
      const y = h + (low - h) * t
      const shade = (1.14 - .57 * t + .12 * seam + .15 * stratum) * (1 + .38 * facing)
      const lip = clamp01(1 - (h - y) / (h ? 12 : 18))
      const color = mix(tint(stone, shade), h ? soil : sea, lip * .86)
      mark(5, [c * d, y, s * d], color, step, [s, 0.25 * seam, -c])
    }
  }
  // Sample from the shared seam inward. Stagger rings to avoid radial
  // spokes and increase coverage near steep ridges at grazing angles.
  const rings = ceil(470 / (step * 1.22))
  for (let row = 0; row <= rings; row++) {
    const f = 1 - row / rings
    const cols = max(1, ceil(count * f))
    for (let col = 0; col < cols; col++) {
      const a = tau * (col + (row ? .38 * rand() : 0)) / cols
      const [edge, low] = rockEdge(a)
      const r = edge * f
      const y = -155 + (155 + low) * f ** 3
      const tone = .39 + .17 * f + .065 * sin(31 * f + 4 * sin(9 * a)) + rand() * .09
      mark(5, [r * cos(a), y, r * sin(a)], tint(stone, tone), step * 1.38, [-sin(a), .09, cos(a)])
    }
  }
}
