import { test } from 'node:test'
import assert from 'node:assert/strict'
import { village, buildings } from '../src/starry/village.js'
import { trees, grove } from '../src/starry/grove.js'
import { terrain, illumination, rim, height, tau } from '../src/starry/terrain.js'
import { heavens } from '../src/starry/sky.js'

const { cos, sin, atan2, hypot, abs } = Math
function margin(x, z) {
  const [u, v] = rim(atan2(z / 317, x / 344))
  return hypot(u, v) - hypot(x, z)
}

test('all house foundations and tree roots stay on the island', () => {
  for (const [cx, cz, w, d, , , a] of village) {
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const x = cx + (cos(a) * s * w) / 2 + (sin(a) * t * d) / 2
        const z = cz - (sin(a) * s * w) / 2 + (cos(a) * t * d) / 2
        assert.ok(margin(x, z) > 3, 'corner too close to rim at ' + [x, z])
      }
  }
  for (const [x, z] of trees) assert.ok(margin(x, z) > 3)
})

function sampleScene(emit) {
  let seed = 186906
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const rgb = () => [46, 77, 122]
  const source = {
    pigment: rgb,
    ids: new Uint8Array(800 * 800).fill(2),
    angle: new Float32Array(800 * 800),
    originalAngle: new Float32Array(1024 * 810),
    pixel: rgb,
    original: rgb,
    index: (x, y) => Math.floor(y) * 800 + Math.floor(x),
    originalIndex: (x, y) => Math.floor(y) * 1024 + Math.floor(x),
  }
  return {
    source,
    rand,
    shade: illumination(),
    detail: 1.58,
    point(id, p, color, axis, len, width) {
      if (
        !p.every(Number.isFinite) ||
        !axis.every(Number.isFinite) ||
        !color.every(Number.isFinite) ||
        !(len > 0 && width > 0 && hypot(...axis) > 0)
      )
        assert.fail('invalid brush in layer ' + id)
      emit(id, ...p, color)
      rand()
    },
  }
}

test('the bell tower has four painted faces, the village has lights on both slopes', () => {
  const [cx, cz, , , , , yaw] = village[0]
  const walls = [0, 0, 0, 0],
    lights = [0, 0]
  buildings(
    sampleScene((id, x, y, z, color) => {
      const high = y - height(cx, cz)
      if (high > 61 && high < 76) {
        const u = (x - cx) * cos(yaw) - (z - cz) * sin(yaw) + 19
        const v = (z - cz) * cos(yaw) + (x - cx) * sin(yaw) - 5
        if (abs(v) < 7 && abs(abs(u) - 9.2) < 2) walls[u > 0 ? 0 : 1]++
        if (abs(u) < 7 && abs(abs(v) - 9.2) < 2) walls[v > 0 ? 2 : 3]++
      }
      if (color[0] > 205 && color[1] > 151 && abs(z) > 100) lights[z > 0 ? 0 : 1]++
    }),
  )
  assert.ok(
    walls.every((n) => n > 40),
    String(walls),
  )
  assert.ok(
    lights.every((n) => n > 100),
    String(lights),
  )
})

test('cypress crown covers a complete cross-section above the village', () => {
  const [cx, cz, h, r, lean] = trees[0]
  const ring = new Uint32Array(16)
  grove(
    sampleScene((id, x, y, z) => {
      const t = (y - height(cx, cz) + 3) / h
      if (t < 0.69 || t > 0.78) return
      const dx = x - cx - lean * t ** 1.45 - 0.19 * r * sin(9 * t) * t
      const dz = z - cz - 0.39 * r * t * sin(5.3 * t) - 0.18 * lean * t
      ring[Math.floor((atan2(dz, dx) / tau + 1) * 16) % 16]++
    }),
  )
  assert.ok(
    ring.every((n) => n >= 8),
    String(ring),
  )
})

test('continuous horizon and cliffs surround the raised ground and its underside', () => {
  const bands = Array.from({ length: 4 }, () => new Uint32Array(72))
  const scene = sampleScene((id, x, y, z) => {
    const sector = Math.floor((atan2(z, x) / tau + 1) * 72) % 72
    if (id === 3) bands[0][sector]++
    if (id === 5 && y < -20 && y > -48) bands[1][sector]++
    if (id === 5 && y < -80) bands[2][sector]++
    if (id === 2) bands[3][sector]++
  })
  terrain(scene)
  heavens(scene)
  for (const band of bands)
    assert.ok(
      band.every((n) => n > 8),
      String(band),
    )
})
