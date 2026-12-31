import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { plates, plan } from '../scripts/plates.mjs'
import { works } from '../src/paint.js'

const expected = {
  starry: [1, 2, 3, 5, 6, 7, 10],
  garden: [2, 3, 4, 7, 8, 9],
  beacon: [2, 3, 4, 5, 6, 10],
  river: [1, 2, 4, 5, 6, 9, 10],
}
const read = (id, kind) => PNG.sync.read(readFileSync('public/reliefs/' + id + '-' + kind + '.png'))
for (const plate of plates) {
  const id = plate.id
  test(id + ' has a painting and aligned, non-empty depth layers', () => {
    const work = works.find((w) => w.id === id)
    assert.ok(readFileSync('public/artworks/' + work.file + '.jpg').length > 10000)
    assert.ok(readFileSync('public/reliefs/' + id + '-pigment.jpg').length > 10000)
    const labels = read(id, 'layers')
    const depth = read(id, 'depth')
    assert.equal(labels.width, depth.width)
    assert.equal(labels.height, depth.height)
    const present = new Set()
    let count = 0
    for (let k = 0; k < labels.data.length; k += 4) {
      const layer = labels.data[k] / 24
      if (!layer) continue
      present.add(layer)
      count++
      if (depth.data[k] === 0) assert.fail('visible pixel has undefined depth at ' + k / 4)
    }
    assert.ok(count > labels.width * labels.height * 0.15)
    assert.deepEqual(
      [...present].sort((a, b) => a - b),
      expected[id],
    )
  })
  test(id + ' has valid slopes even at the leading edge', () => {
    for (const region of plan(plate)) {
      if (typeof region.z !== 'function') continue
      for (let x = region.x0; x <= region.x1; x += 1) {
        assert.ok(Number.isFinite(region.z(x, 550)))
      }
    }
  })
}
test('the cypress stands in front of the night sky and the island edge is continuous', () => {
  const map = read('starry', 'depth')
  const at = (x, y) =>
    map.data[4 * (Math.floor((y * map.height) / 800) * map.width + Math.floor((x * map.width) / 800))]
  assert.ok(at(200, 306) > at(180, 306) + 60)
  assert.ok(Math.abs(at(57, 530) - at(64, 530)) < 8)
})
test('the river scene excludes the pointer in the recording', () => {
  const map = read('river', 'layers')
  assert.equal(map.data[(630 * 1.5 * map.width + 718 * 1.5) * 4], 0)
})
