import { mountainRings } from './starry/landscape.js'
import { groundDepth } from './relief.js'
import { mix, tint } from './starry/terrain.js'

const { sin, cos, abs, max, min } = Math

// The most distant surface carries only the broad light of the place,
// with no second copy of the people, towers or skyline.
const air = {
  garden: [[64, 98, 76], [169, 173, 97], [39, 71, 59]],
  beacon: [[143, 167, 161], [207, 221, 183], [158, 155, 106]],
  river: [[24, 51, 84], [69, 104, 124], [30, 52, 65]],
}

// Continue the colour of the nearest shore, canopy or patch of water into
// the sides. Widen the sampling area with distance to avoid stretching a
// single column of pixels. Only the generated marks travel to the GPU.
function edgePigment(map, u, v, rand) {
  const { rgba, w, h } = map
  const spread = 0.004 + 0.42 * max(0, -u, u - 1, -v, v - 1)
  const x = min(1 - spread, max(spread, u)) + (rand() + rand() - 1) * spread
  const y = min(1 - spread, max(spread, v)) + (rand() + rand() - 1) * spread
  const k = 4 * (Math.floor(y * h) * w + Math.floor(x * w))
  return [rgba[k], rgba[k + 1], rgba[k + 2]]
}

export function buildLandscape(id, detail, rand, put, map) {
  if (id === 'starry') return mountainRings(detail, rand, put)
  const [cx, cy] = map.frame
  const [sky, haze, shade] = air[id]
  const oil = id === 'river'
  const horizon = id === 'garden' ? 0.3 : oil ? 0.46 : 0.42

  function band(layer, pitch, bottom, top) {
    const step = pitch * detail
    for (let col = -472; col <= 472; col += step) {
      for (let row = bottom; row <= top; row += step) {
        const x = col + step * (rand() - 0.5) * 0.32
        const y = row + step * (rand() - 0.5) * 0.32
        const u = 0.5 + x / (2 * cx)
        const v = 0.5 - y / (2 * cy)
        const far = layer === 15
        if (!far && abs(x) < cx - 14 && abs(y) < cy - 14) continue
        const ripple = sin(0.19 * y + 0.04 * x) + 0.6 * cos(0.06 * y - 0.13 * x)
        // The far paint seals disocclusions. The two closer bands continue
        // the relief beyond its outline, always behind its own edge strokes.
        let z = -329 + 0.00023 * x * x + 4 * ripple
        if (!far) {
          const col = min(map.w - 1, max(0, Math.floor(u * map.w)))
          const row = min(map.h - 1, max(0, Math.floor(v * map.h)))
          const edge = map.z[row * map.w + col] - 6
          const ground = groundDepth(id, 100 * u, 100 * v) - 12
          z = (abs(x) > cx || abs(y) > cy ? max(edge, ground) : min(edge, ground)) + 2 * ripple
        }
        const pigment = far
          ? mix(v < horizon ? sky : shade, haze, max(0, 1 - 2 * abs(v - horizon) + 0.08 * ripple))
          : edgePigment(map, u, v, rand)
        const grain = (oil ? 0.8 : 0.9) + (oil ? 0.4 : 0.2) * rand()
        put(layer, x, y, z, tint(pigment, grain),
          step * (oil ? 4.1 : 2.9), 2.7 * step, oil ? ripple * 0.17 : rand() * Math.PI)
      }
    }
  }
  const dividingLine = (1 - 2 * horizon) * cy
  band(15, 4.25, -334, 334)
  band(16, oil ? 2.4 : 2.95, dividingLine - 4, 291)
  band(17, oil ? 2.4 : 2.95, -291, dividingLine + 4)
}
