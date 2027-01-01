import { gardenAtlas } from '../../src/worlds/garden-perspective.js'
import { trees } from '../../src/starry/grove.js'
import { subjectFit } from '../../src/framing.js'

// Fixed survey windows on the original painting (percent), with a layer
// filter so a passing branch does not change the selected building.
// Starry Night has no image-space masks. Use its surveyed tree/house sites.
const windows = {
  starry: [[7, trees[0][0], trees[0][1], 20], [6, -28, -62, 21], [6, -154, -149, 22]],
  garden: [[8, 86, 60, 3], [8, 49, 38, 2], [9, 7.5, 22, 2]],
  beacon: [[6, 73, 39, 3], [6, 45, 29, 2], [2, 9, 39.5, 2]],
  river: [[8, 74, 91, 2], [9, 40, 75, 2], [6, 26, 45, 2]],
}

const round = n => Math.round(n * 10) / 10
export function measure(scene) {
  const { work, pieces, count } = scene
  const [cx, cy] = work.frame
  const { pitch = 0, lift = 0 } = scene.world || {}
  const art = work.id === 'garden' && gardenAtlas(cx,cy)
  const probes = windows[work.id].map(() => [])
  const body = []
  const layers = {}
  let min = Infinity, max = -Infinity, allMin = Infinity, allMax = -Infinity
  for (const { id, geometry } of pieces) {
    const points = geometry.attributes.origin.array
    const depths = []
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i], y = points[i + 1], z = points[i + 2]
      allMin = Math.min(allMin, z)
      allMax = Math.max(allMax, z)
      if (id > 10) continue
      min = Math.min(min, z)
      max = Math.max(max, z)
      depths.push(z)
      if (id >= 3 && id <= 9) body.push(z)
      for (let j = 0; j < probes.length; j++) {
        const [layer, a, b, r] = windows[work.id][j]
        if (id !== layer) continue
        const inSite = work.id === 'starry'
          ? (x - a) ** 2 + (z - b) ** 2 <= r ** 2
          : art ? Math.abs(art.U(x,z,y)-a)<=r && Math.abs(art.V(y,z)-b)<=r
          : Math.abs(50 * (1 + x / cx) - a) <= r &&
            Math.abs(50 * (1 - (y * Math.cos(pitch) - z * Math.sin(pitch) + lift) / cy) - b) <= r
        if (inSite) probes[j].push(z)
      }
    }
    if (depths.length) {
      depths.sort((a, b) => a - b)
      layers[id] = [depths[0], depths[depths.length >> 1], depths.at(-1)].map(round)
    }
  }
  const centres = probes.map((data, i) => {
    if (!data.length) throw new Error('Empty survey window ' + work.id + ' ' + i)
    data.sort((a, b) => a - b)
    return data[data.length >> 1]
  })
  const [near, middle, far] = centres
  const scale = subjectFit(1600, 900, scene)
  body.sort((a, b) => a - b)
  const span = body[Math.floor(0.95 * body.length)] - body[Math.floor(0.05 * body.length)]
  return {
    count, all: [allMin, allMax].map(round), main: [min, max].map(round),
    solid: [body[0], body.at(-1)].map(round), span: round(span),
    centres: centres.map(round), gaps: [near - middle, middle - far].map(round),
    parallax: round(scale * Math.sin(Math.PI / 6) * (near - far)), layers,
  }
}
