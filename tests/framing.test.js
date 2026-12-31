import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2, Vector4 } from 'three'
import { fieldTransform, subjectFit } from '../src/framing.js'

test('subject fit uses the whole viewport and keeps the painting proportional', () => {
  const framed = { width: 690, height: 460, framed: true }
  assert.equal(subjectFit(1200, 800, framed), 1200 / 690)
  assert.equal(subjectFit(800, 1200, framed), 800 / 690)
})

test('orbital fit gives the irregular island room while compensating for elevation', () => {
  const island = { width: 752, height: 614, orbital: true, framed: false }
  const level = subjectFit(1200, 800, island, 0.434)
  const steep = subjectFit(1200, 800, island, 0.9)
  assert.ok(level > Math.min(1200 / 752, 800 / 614))
  assert.ok(steep < level)
})

test('a relief field covers every viewport edge and a zoom keeps its pan offset', () => {
  const field = { width: 752, height: 614, framed: false, field: { w: 1024, h: 810 } }
  const out = fieldTransform(new Vector4(), 1200, 800, field, 1, 1, new Vector2())
  assert.ok(out.x <= 1)
  assert.ok(out.y <= 1)
  assert.equal(out.z, 0)
  assert.equal(out.w, 0)

  const framed = { width: 690, height: 460, framed: true, field: { w: 800, h: 534 } }
  const zoomed = fieldTransform(new Vector4(), 1200, 800, framed, 1, 2, new Vector2(30, -20))
  assert.deepEqual(zoomed.toArray(), [1200 / 1380, 800 / 920, -60 / 1380, 40 / 920])
})
