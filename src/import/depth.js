// Relative depth from a small, colour-guided support map. A support value
// is the image row where an upright shape would meet the receding ground.
const { abs, min, max, floor, ceil, sqrt } = Math
const saturate = x => max(0, min(1, x))

function gridOf({ w, h, rgba }) {
  const cols = ceil(w / 4), rows = ceil(h / 4), n = cols * rows
  const colors = new Uint8Array(3 * n), valid = new Uint8Array(n)
  const luma = new Float32Array(n), chroma = new Float32Array(n)
  let visible = 0
  for (let i = 0; i < n; i++) {
    const left = 4 * (i % cols), top = 4 * floor(i / cols)
    let r = 0, g = 0, b = 0, count = 0
    for (let y = top; y < min(h, top + 4); y++) {
      for (let x = left; x < min(w, left + 4); x++) {
        const k = 4 * (y * w + x)
        if (rgba[k + 3] < 64) continue
        r += rgba[k]
        g += rgba[k + 1]
        b += rgba[k + 2]
        count++
      }
    }
    if (!count) continue
    visible += count
    valid[i] = 1
    colors[3 * i] = r /= count
    colors[3 * i + 1] = g /= count
    colors[3 * i + 2] = b /= count
    luma[i] = 0.24 * r + 0.61 * g + 0.15 * b
    chroma[i] = max(r, g, b) - min(r, g, b)
  }
  if (!visible) throw new Error('No visible pixels')
  const difference = (i, j) => 0.58 * abs(luma[i] - luma[j]) + 0.21 * abs(chroma[i] - chroma[j]) +
    0.14 * (abs(colors[i * 3] - colors[j * 3]) + abs(colors[i * 3 + 1] - colors[j * 3 + 1]) +
      abs(colors[i * 3 + 2] - colors[j * 3 + 2]))
  return { cols, rows, n, colors, valid, difference, cutout: visible < 0.81 * w * h }
}

// A broad horizontal change can move the vanishing line. Clip the
// contribution of individual edges so a face or a single roof cannot win.
function horizonOf({ cols, rows, valid, difference, cutout }) {
  let horizon = 0.46, best = 5
  if (cutout || rows < 10) return horizon
  for (let y = ceil(0.32 * rows); y <= floor(0.6 * rows); y++) {
    let strength = 0
    for (let i = y * cols; i < (y + 1) * cols; i++) {
      if (valid[i - cols] && valid[i + cols]) strength += min(45, difference(i - cols, i + cols))
    }
    const score = strength / cols - 60 * abs(y / rows - 0.46)
    if (score > best) {
      horizon = (y + 0.5) / rows
      best = score
    }
  }
  return horizon
}

function silhouettes(grid, horizon) {
  const { cols, rows, n, valid, difference, cutout } = grid
  const score = new Float32Array(n)
  const mask = new Uint8Array(n)
  const sampleWidth = max(1, floor(cols * 0.08))
  const scales = [0.05, 0.12, 0.22, 0.43].map(f => max(1, Math.round(cols * f)))
  for (let y = 0; y < rows; y++) {
    const start = y * cols, v = (y + 0.5) / rows
    const left = start + floor(sampleWidth / 2), right = start + cols - 1 - floor(sampleWidth / 2)
    const background = saturate(1 - difference(left, right) / 58)
    for (let x = 0; x < cols; x++) {
      const i = start + x
      if (!valid[i]) continue
      // Compare to a small palette along *both* edges at this height.
      // Horizontal sky/ground gradients stay on their own surfaces.
      let border = 255
      for (const side of [0, cols - sampleWidth]) {
        for (let k = start + side; k < start + side + sampleWidth; k++) {
          if (valid[k]) border = min(border, difference(i, k))
        }
      }
      // Compare across the subject at several scales. A narrow tower
      // can stand out even when the palette at the frame contains its
      // colour. Discount smooth horizontal changes in the sky.
      let local = 0
      for (const stride of scales) {
        const a = start + max(0, x - stride), b = start + min(cols - 1, x + stride)
        const jump = min(difference(i, a), difference(i, b)) - 0.32 * difference(a, b)
        local = max(local, jump * (stride > 0.25 * cols ? 0.52 : 1))
      }
      const edge = max(x ? difference(i, i - 1) : 0, y ? difference(i, i - cols) : 0)
      const centre = 1 - (2 * (x + 0.5) / cols - 1) ** 2
      const threshold = 39 - 9 * centre + 6 * saturate((v - horizon) * 3)
      // A gap between two shapes also has high contrast. Keep it open
      // if it matches a consistent background on both sides of the image.
      const match = background * saturate(1 - max(difference(i, left), difference(i, right)) / 29)
      const salient = (0.15 + 0.31 * background) * min(100, border) +
        0.86 * local * (1 - match) + min(7, edge * 0.18)
      score[i] = cutout ? 1 : saturate(0.5 + (salient - threshold) / 39)
    }
  }
  // Coherent regions survive, while pointillism and isolated highlights
  // do not become spikes. Resolve ambiguous pixels using their own colour.
  for (let i = 0; i < n; i++) {
    if (!valid[i]) continue
    const x = i % cols, y = floor(i / cols)
    let total = 0, weight = 0
    for (let b = max(0, y - 2); b <= min(rows - 1, y + 2); b++) {
      for (let a = max(0, x - 2); a <= min(cols - 1, x + 2); a++) {
        const j = b * cols + a
        const w = 0.38 + 0.62 / (1 + (difference(i, j) / 32) ** 2)
        total += w * score[j]
        weight += w
      }
    }
    mask[i] = +(cutout || 0.8 * total / weight + 0.2 * score[i] > 0.51)
  }
  return mask
}

// Join short vertical gaps (e.g. a collar under a face), then spread the
// foot across neighbouring columns of the same silhouette. The lateral
// penalty keeps nearby but separate heights from collapsing to one plane.
function supportMap(grid, mask, horizon) {
  const { cols, rows, n, valid, difference } = grid
  const support = new Float32Array(n), radius = new Float32Array(n)
  for (let x = 0; x < cols; x++) {
    let foot = 0, gap = rows
    for (let i = n - cols + x; i >= 0; i -= cols) {
      if (!mask[i]) {
        gap = valid[i] ? gap + 1 : rows
        continue
      }
      if (gap > 0.055 * rows) foot = (floor(i / cols) + 1) / rows
      else for (let j = 1; j <= gap; j++) {
        mask[i + j * cols] = 1
        support[i + j * cols] = foot
      }
      gap = 0
      support[i] = foot
    }
  }
  // The distance to the contour controls the thickness of a rounded
  // cross section. Four sweeps propagate roots around shallow corners.
  for (const d of [1, -1, 1, -1]) {
    for (let i = d > 0 ? 0 : n - 1; i >= 0 && i < n; i += d) {
      if (!mask[i]) continue
      const a = i % cols === (d > 0 ? 0 : cols - 1) ? -1 : i - d
      const b = i - d * cols
      const r = 1 + min(radius[a] || 0, radius[b] || 0)
      radius[i] = radius[i] ? min(r, radius[i]) : r
      support[i] = max(support[i], (support[a] || 0) - 0.49 / cols, (support[b] || 0) - 0.18 / rows)
    }
  }
  const smooth = new Float32Array(n)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < n; i++) {
      if (!mask[i]) continue
      const x = i % cols, y = floor(i / cols)
      let total = 0, weight = 0
      for (let b = max(0, y - 2); b <= min(rows - 1, y + 2); b++) {
        for (let a = max(0, x - 2); a <= min(cols - 1, x + 2); a++) {
          const j = b * cols + a
          if (!mask[j]) continue
          const w = 1 / (1 + (difference(i, j) / 48) ** 2)
          total += support[j] * w
          weight += w
        }
      }
      smooth[i] = max(horizon + 0.075, total / weight)
    }
    support.set(smooth)
  }
  return { support, radius }
}

// Multi-source fill, isolated by material. Store donor indices, not copies
// of the full image. Transparent cells are never sources of black ink.
function fill({ cols, n }, accept) {
  const donor = new Int32Array(n).fill(-1), queue = new Int32Array(n)
  let end = 0
  for (let i = 0; i < n; i++) {
    if (accept(i)) queue[end++] = donor[i] = i
  }
  function visit(i, j) {
    if (donor[j] === -1) {
      donor[j] = donor[i]
      queue[end++] = j
    }
  }
  for (let next = 0; next < end; next++) {
    const i = queue[next]
    if (i % cols) visit(i, i - 1)
    if (i % cols < cols - 1) visit(i, i + 1)
    if (i >= cols) visit(i, i - cols)
    if (i < n - cols) visit(i, i + cols)
  }
  return donor
}

export function estimateDepth(map) {
  const grid = gridOf(map)
  const { cols, rows, n, colors, valid } = grid
  const horizon = horizonOf(grid)
  const mask = silhouettes(grid, horizon)
  const { support, radius } = supportMap(grid, mask, horizon)
  // Reject cells straddling an edge. Their averaged RGB can contain
  // foreground pigment even when the majority belongs to the ground.
  function donors(above) {
    const accepts = i => valid[i] && !mask[i] && ((floor(i / cols) + 0.5) / rows < horizon) === above
    const interior = i => {
      if (!accepts(i) || Math.abs(floor(i / cols) + 0.5 - horizon * rows) < 1.5) return false
      return !mask[i - 1] && !mask[i + 1] && !mask[i - cols] && !mask[i + cols]
    }
    return fill(grid, valid.some((_, i) => interior(i)) ? interior : accepts)
  }
  const sky = donors(true), ground = donors(false)
  let mass = 0, centreX = 0, centreY = 0
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue
    mass++
    centreX += (i % cols + 0.5) / cols
    centreY += (floor(i / cols) + 0.5) / rows
  }
  const focus = mass ? [centreX / mass, centreY / mass] : [0.5, 0.5]

  // Joint upsampling uses the actual source colour to choose which side
  // of a silhouette owns each stroke. Never interpolate z across a mask.
  function lookup(x, y, pixel) {
    const u = (x + 0.5) / 4 - 0.5, v = (y + 0.5) / 4 - 0.5
    let front = 0, foot = 0, thickness = 0, weight = 0
    for (let b = max(0, floor(v)); b <= min(rows - 1, floor(v) + 1); b++) {
      for (let a = max(0, floor(u)); a <= min(cols - 1, floor(u) + 1); a++) {
        const j = b * cols + a
        if (!valid[j]) continue
        const diff = abs(colors[j * 3] - map.rgba[pixel]) + abs(colors[j * 3 + 1] - map.rgba[pixel + 1]) +
          abs(colors[j * 3 + 2] - map.rgba[pixel + 2])
        const w = (1 - abs(a - u)) * (1 - abs(b - v)) / (1 + (diff / 60) ** 2)
        weight += w
        if (!mask[j]) continue
        front += w
        foot += support[j] * w
        thickness += radius[j] * w
      }
    }
    if (front <= 0.5 * weight) return null
    const depth = saturate((foot / front - horizon) / (1 - horizon))
    const round = sqrt(saturate((thickness / front - 0.65) / (0.16 * max(cols, rows))))
    return { depth, round }
  }
  return { cols, rows, colors, sky, ground, horizon, focus, lookup }
}
