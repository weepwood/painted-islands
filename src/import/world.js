import { estimateDepth } from './depth.js'

const { sin, cos, max, min, abs, sqrt, ceil, floor, hypot, PI } = Math
const tau = 2 * PI
const clamp = (value, low, high) => min(high, max(low, value))
const pigment = (data, i) => [data[i], data[i + 1], data[i + 2]]
const shade = (rgb, factor) => [rgb[0] * factor, rgb[1] * factor, rgb[2] * factor]
const skyRadius = 720

export const importBudget = {
  desktop: { longest: 512, detail: 1, sides: 34000, backs: 68000 },
  touch: { longest: 320, detail: 1.6, sides: 13000, backs: 27000 },
  low: { longest: 224, detail: 2.3, sides: 6500, backs: 13000 },
}

function coordinates(aspect, depth) {
  const width = 690 * min(1, aspect), height = 690 / max(1, aspect)
  const { horizon, focus } = depth
  const half = max(302, height * 0.56)
  const s = max(0.14, height * (1 - horizon) / (2 * half)), c = sqrt(1 - s * s)
  const floorY = (height * (0.5 - horizon) - half * s) / c
  return frameImport({
    width, height, half, s, c, floorY, horizon, high: floorY,
    pitch: Math.asin(s),
    focus: [(focus[0] - 0.5) * width, (0.5 - focus[1]) * height],
  })
}

// The generated bounds (including the observed peak) are plain data. Reuse
// these exact projection functions after structured cloning across threads.
export function frameImport(world) {
  const { width, half, floorY } = world
  const rx = max(296, width * 0.555), rz = half * 1.11
  const rim = a => 1 / ((cos(a) / rx) ** 8 + (sin(a) / rz) ** 8) ** 0.125
  const reach = max(hypot(rx, rz) * 0.94, hypot(width / 2, half + 66))
  // Track the raised paint, including peaks outside the central crop.
  // Also fit the portion of the dome retained by the overview shader.
  const top = t => max(377, world.high * sqrt(1 - t * t) + reach * t + 18)
  const bottom = t => min(-178, (floorY - 105) * sqrt(1 - t * t) - reach * t - 18)
  return Object.assign(world, {
    rim,
    span: 2 * max(465, reach + 22),
    rise: t => top(t) - bottom(t),
    centre: t => (top(t) + bottom(t)) / 2,
  })
}

// The two donor maps never borrow a foreground outline. Break up long
// nearest-colour runs by scattering samples *inside* the donor region.
function underpaint(depth, rand) {
  const { cols, rows, colors, sky, ground } = depth
  function sample(field, u, v, spread = 0) {
    const x = clamp(floor(u * cols), 0, cols - 1), y = clamp(floor(v * rows), 0, rows - 1)
    const k = field[y * cols + x]
    if (k < 0) return field === sky ? [66, 104, 148] : [57, 85, 98]
    const a = k % cols, b = floor(k / cols)
    const radius = min(0.22 * max(cols, rows), spread + 0.63 * hypot(a - x, b - y))
    const i = clamp(floor(a + 0.5 + (rand() - 0.5) * radius), 0, cols - 1)
    const j = clamp(floor(b + 0.5 + (rand() - 0.5) * radius), 0, rows - 1)
    return pigment(colors, field[j * cols + i] * 3)
  }
  return {
    sky: (u, v, spread) => sample(sky, u, v, spread),
    ground: (u, v, spread) => sample(ground, u, v, spread),
  }
}

// Inverse orthographic projection keeps every original colour registered
// in the reference view. The sky meets a sphere, the floor meets a plane.
// A raised silhouette instead meets a rounded section above its support.
function subject({ map, world, depth, rand, point, budget }) {
  const { w, h, rgba, angles } = map
  const { width, height, c, s, horizon, half, floorY } = world
  const step = 690 / max(w, h)
  const maxThickness = min(63, 0.155 * min(width, height))
  const thickness = new Float32Array(w * h)
  const positions = new Float32Array(w * h * 2)
  const stride = 2
  let backs = 0, sides = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, k = 4 * i
      if (rgba[k + 3] < 64) continue
      const u = (x + 0.5) / w, v = (y + 0.5) / h
      const px = (u - 0.5) * width, py = (0.5 - v) * height
      const rgb = pigment(rgba, k)
      const angle = angles[i] + 0.24 * (rand() - 0.5)
      const dx = cos(angle), dy = sin(angle)
      const length = step * (2.85 + 1.08 * rand()), size = step * 2.18
      const hit = depth.lookup(x, y, k)
      const jitter = step * (rand() - 0.5) * 0.38
      if (!hit && v < horizon) {
        const d = -sqrt(skyRadius ** 2 - px * px - py * py)
        const dz = -(dx * px + dy * py) / d
        point(18, [px + jitter, c * py + s * d, c * d - s * py], rgb,
          [dx, c * dy + s * dz, c * dz - s * dy], length, size)
      } else if (!hit) {
        const z = (c * floorY - py) / s
        point(19, [px + jitter, floorY, z], rgb, [dx, 0, -dy / s], length, size)
      } else {
        const radius = 3 + hit.round * maxThickness
        const z = max((c * floorY - py) / s, half * (1.86 * hit.depth - 1)) + radius
        const high = (py + s * z) / c
        world.high = max(world.high, high)
        thickness[i] = radius
        positions[2 * i] = high
        positions[2 * i + 1] = z
        point(20, [px + jitter, high, z], rgb, [dx, dy / c, 0], length, size)
        if (!(x % stride || y % stride) && backs < budget.backs) {
          // Softer, darker reverse and a different contour from the front.
          const j = floor(y / 4) * depth.cols + floor(x / 4)
          point(21, [px, high, z - 2 * radius], shade(pigment(depth.colors, 3 * j), 0.72 + hit.round * 0.16),
            [dx, dy / c, 0], length * stride, size * stride)
          backs++
        }
      }
    }
  }
  // Fill short cross sections at exposed edges. Budget by total section
  // length so a very busy image doesn't use up the pool in its first rows.
  const edge = i => thickness[i] && (i < w || i >= w * (h - 1) || !(i % w) || i % w === w - 1 ||
    !thickness[i - w] || !thickness[i + w] || !thickness[i - 1] || !thickness[i + 1])
  let total = 0
  for (let i = 0; i < thickness.length; i++) if (edge(i)) total += 2 * thickness[i]
  const interval = max(2.3 * step, total / budget.sides)
  for (let i = 0; i < thickness.length && sides < budget.sides; i++) {
    if (!edge(i)) continue
    const x = ((i % w + 0.5) / w - 0.5) * width
    const high = positions[2 * i], z = positions[2 * i + 1]
    const rgb = pigment(rgba, i * 4)
    for (let d = rand() * interval; d < 2 * thickness[i] && sides < budget.sides; d += interval) {
      const f = d / (2 * thickness[i])
      point(21, [x, high, z - d], shade(rgb, 0.94 - 0.23 * f), [0, 0.18, 1], step * 5.6, step * 2.6)
      sides++
    }
  }
}

// Continuous ground behind silhouettes, with a coarser surrounding ring
// for cover mode. The broken edge and underside close the mass at overview.
function ground({ world, paint, rand, point, budget }) {
  const { width, height, c, s, floorY, rim } = world
  const step = 4.9 * budget.detail
  const n = ceil(tau * 430 / step)
  for (let i = 0; i < n; i++) {
    const a = tau * i / n, dx = cos(a), dz = sin(a)
    const r = rim(a) + 2 * sin(a * 19) + 1.8 * sin(a * 33)
    const edge = paint.ground(0.5 + dx * r / width, 0.5 + (s * dz * r - c * floorY) / height, 8)
    const cut = 52 + 10 * sin(7 * a) + 5 * sin(21 * a)
    for (let d = 0; d < cut; d += step) {
      const f = d / cut, dist = r - 32 * f ** 2 + 1.7 * sin(26 * a + f * 6)
      point(23, [dx * dist, floorY - d - 2, dz * dist], shade(edge, 0.75 - 0.43 * f + 0.1 * rand()),
        [-dz, 0.16 * sin(a * 18), dx], step * 3, step * 2.4)
    }
  }
  for (const outside of [false, true]) {
    // The central fill must cover the ground exposed behind silhouettes.
    const spacing = outside ? step * 1.86 : min(step, 8)
    const limit = outside ? 730 : 450
    for (let a = -limit; a <= limit; a += spacing) {
      for (let b = -limit; b <= limit; b += spacing) {
        const x = a + (rand() - 0.5) * spacing * 0.45, z = b + (rand() - 0.5) * spacing * 0.45
        const r = hypot(x, z)
        if (r > limit * (outside ? 1 : 1.37)) continue
        const distance = r - rim(Math.atan2(z, x))
        if (outside ? distance < -spacing / 2 : distance > 0) continue
        const u = 0.5 + x / width, v = 0.5 + (s * z - c * floorY) / height
        const rgb = paint.ground(u, v, outside ? 11 : 1)
        const wave = sin(0.022 * x + 0.08 * z)
        const y = floorY - 3 - max(0, distance) * 0.28
        point(outside ? 15 : 23, [x, y, z], shade(rgb, 0.93 + 0.06 * wave), [1, 0, wave * 0.22],
          spacing * 3.5, spacing * 2.45)
        if (!outside && !(Math.round((a + limit) / spacing) % 2 || Math.round((b + limit) / spacing) % 2)) {
          point(23, [x * 0.93, floorY - 91 + 37 * (r / (r - distance)) ** 3, z * 0.93],
            shade(rgb, 0.34 + rand() * 0.08), [1, 0, 0.1], spacing * 6, spacing * 5)
        }
      }
    }
  }
}

function dome({ world, paint, rand, point, budget }) {
  const { width, height, horizon, c, s } = world
  const radius = skyRadius + 42, spacing = 11.6 * budget.detail
  const rows = ceil(PI * radius / spacing)
  for (let i = 0; i < rows; i++) {
    const lat = PI * ((i + 0.5) / rows - 0.5), r = radius * cos(lat)
    const cols = max(1, ceil(tau * r / spacing))
    for (let k = 0; k < cols; k++) {
      const a = tau * (k + 0.35 * rand()) / cols
      const x = r * sin(a), y = radius * sin(lat), z = -r * cos(a)
      const slope = sin(4 * a + 7 * lat) + 0.38 * cos(12 * a - 24 * lat)
      const u = 0.5 + x / max(200, width)
      const v = 0.5 - (c * y - s * z) / max(200, height)
      const within = z < 0 && u > 0 && u < 1 && v >= 0 && v < horizon
      const rgb = within ? paint.sky(u, v, 2) :
        paint.sky(0.5 + 0.46 * sin(2 * a + slope * 0.14), clamp(horizon * 0.69 - (y + 32 * slope) / 600, 0, horizon), 11)
      point(22, [x, y, z], shade(rgb, 0.99 + 0.044 * slope), [cos(a), 0.2 * slope, sin(a)],
        spacing * 3.4, spacing * 2.48)
    }
  }
}

export function buildImport(map, budget, rand, point) {
  const depth = estimateDepth(map)
  const world = coordinates(map.aspect, depth)
  const scene = { map, world, depth, paint: underpaint(depth, rand), rand, point, budget }
  subject(scene)
  ground(scene)
  dome(scene)
  return world
}
