// Horizontal displacement towards the light per unit of height. The moon
// is above the village to the east, daylight comes over the left shoulder,
// and the Rhône is lit from the opposite quay. Keep this in object space.
export const lightSlope = {
  starry: [.72, -.36],
  garden: [-.63, .24],
  beacon: [-.66, .32],
  river: [-.24, -.71],
}

// Project the sampled silhouettes once, after all the models are built.
// Only the existing ground and water pigments receive shadows. A low pile,
// a hull and an overhanging roof can thus share the same shadow without
// accumulating darkness, and animated brush tips need no shadow draws.
export function bakeShadows(pieces, id, detail) {
  const [lx, lz] = lightSlope[id]
  const cell = 3 * Math.min(detail, 1.8)
  const half = Math.ceil(512 / cell)
  const stride = 2 * half
  const top = new Float32Array(stride * stride).fill(-Infinity)
  const index = (x, y, l) => half + Math.round((x - l * y) / cell)
  for (const { id: layer, buffers: { origin } } of pieces) {
    if (layer < 6 || layer > 9) continue
    for (let i = 0; i < origin.length; i += 3) {
      const y = origin[i + 1]
      const u = index(origin[i], y, lx), v = index(origin[i + 2], y, lz)
      if (u < 0 || v < 0 || u >= stride || v >= stride) continue
      const k = u + v * stride
      if (y > top[k]) top[k] = y
    }
  }

  // Compare against each receiver's actual elevation. Near the foot the
  // penumbra is narrow. High crowns cast a wider, broken pool of shade.
  const cover = (k, y) => Math.min(1, Math.max(0, (top[k] - y - .6) * .21))
  function cross(k, y, r) {
    const row = stride * r
    return cover(k - r, y) + cover(k + r, y) + cover(k - row, y) + cover(k + row, y)
  }
  const radius = Math.round(12 / cell)
  const night = id === 'starry' || id === 'river'
  const strength = night ? .26 : id === 'garden' ? .23 : .31
  for (const { id: layer, buffers: { origin, ink } } of pieces) {
    if (layer !== 3 && layer !== 4) continue
    for (let i = 0, j = 0; i < origin.length; i += 3, j += 4) {
      const y = origin[i + 1]
      const u = index(origin[i], y, lx), v = index(origin[i + 2], y, lz)
      if (u < 4 || v < 4 || u >= stride - 4 || v >= stride - 4) continue
      const k = u + v * stride
      const close = .28 * cover(k, y) + .18 * cross(k, y, 1)
      const far = .25 * cross(k, y + 24, radius)
      if (!close && !far) continue
      const contact = layer === 4 && top[k] - y < 24
      let shade = contact ? .43 * close : strength * (.73 * close + .27 * far)
      // Preserve the original patches of deep shade on the lawn. Break
      // only the higher canopy shadows with small shafts of daylight.
      if (id === 'garden' && layer === 3 && top[k] - y > 60) {
        const fleck = Math.sin(origin[i] * .19) * Math.cos(origin[i + 2] * .14)
        shade *= .88 - .38 * fleck
      }
      // Leave some skylight in the blue channel and protect warm reflections.
      const weight = shade * (night && ink[j] > 170 && ink[j] > ink[j + 2] ? .35 : 1)
      ink[j] = Math.round(ink[j] * (1 - weight))
      ink[j + 1] = Math.round(ink[j + 1] * (1 - weight * .87))
      ink[j + 2] = Math.round(ink[j + 2] * (1 - weight * .56))
    }
  }
}
