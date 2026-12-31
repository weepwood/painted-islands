import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2, Vector4 } from 'three'
import { landscapePieces, works } from '../src/paint.js'
import { subjectFit, subjectFocus } from '../src/framing.js'

const { sin, cos, hypot } = Math
const sizes = [[1920, 1080], [900, 900], [390, 844]]

// Project the actual outer instances without the gradient or the old island.
// Every bin, including corners and all four sides, must contain paint centres.
// This checks continuity of the geometry independently of brush footprint.
function checkCoverage(picture, positions, yaw, pitch) {
  const view = new Vector4(cos(yaw), sin(yaw), cos(pitch), sin(pitch))
  for (const [w, h] of sizes) {
    const fit = subjectFit(w, h, picture, view.w)
    const focus = subjectFocus(new Vector2(), w, h, picture, fit, view, 1)
    const cells = new Uint16Array(12 * 12)
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2]
      let sx, sy
      if (picture.orbital) {
        const depth = view.x * z - view.y * x
        if (-depth < 0.48 * hypot(x, z)) continue
        sx = x * view.x + z * view.y - focus.x
        sy = y + (view.w - 0.433) * 92 - focus.y
      } else {
        sx = (x - focus.x) * view.x + z * view.y
        sy = (y - focus.y) * view.z - (z * view.x - (x - focus.x) * view.y) * view.w
      }
      const col = Math.floor(12 * (0.5 + sx * fit * 0.982 / w))
      const row = Math.floor(12 * (0.5 + sy * fit * 0.982 / h))
      if (col >= 0 && col < 12 && row >= 0 && row < 12) cells[row * 12 + col]++
    }
    assert.equal(cells.indexOf(0), -1, JSON.stringify({ id: picture.work.id, yaw, pitch, w, h }))
  }
}

for (const work of works) {
  const orbital = work.id === 'starry'
  const [width, height] = orbital ? [752, 614] : work.frame.slice(2)
  const picture = { work, orbital, width, height }
  test(work.id + ' extends across the viewport in depth within both sampling budgets', () => {
    for (const detail of [1, 1.58]) {
      // Edge strokes sample nearby paint as they leave the canvas.
      const map = { frame: work.frame, w: 1, h: 1, z: [0], rgba: [81, 102, 95, 255] }
      const pieces = landscapePieces(work, detail, map)
      assert.deepEqual(pieces.map((p) => p.id), [15, 16, 17])
      let count = 0
      for (const { geometry, extension } of pieces) {
        const { origin, stroke } = geometry.attributes
        assert.ok(extension && geometry.instanceCount > 0)
        assert.ok(origin.array.every(Number.isFinite))
        assert.ok(stroke.array.every((v, i) => Number.isFinite(v) && (i % 3 === 2 || v > 0)))
        let minZ = Infinity, maxZ = -Infinity
        for (let i = 0; i < origin.count; i++) {
          minZ = Math.min(minZ, origin.getZ(i))
          maxZ = Math.max(maxZ, origin.getZ(i))
        }
        assert.ok(maxZ - minZ > 12, 'each surface has depth')
        count += geometry.instanceCount
      }
      assert.ok(count <= (detail === 1 ? 120000 : 50000), String(count))
      const far = pieces[0].geometry.attributes.origin.array
      if (orbital) {
        for (let n = 0; n < 16; n++)
          for (const pitch of [-0.182, 0.448, 1.028])
            checkCoverage(picture, far, n * Math.PI / 8, pitch)
      } else {
        // Include both drag limits plus the full idle drift.
        for (const yaw of [-0.214, 0, 0.214])
          for (const pitch of [-0.128, 0, 0.128])
            checkCoverage(picture, far, yaw, pitch)
      }
    }
  })
}
