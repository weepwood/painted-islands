import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2 } from 'three'
import { Stage } from '../src/stage.js'
function camera() {
  return Object.assign(Object.create(Stage.prototype), {
    unit: 1,
    lift: 20,
    frameLift: 30,
    maxWidth: 800,
    maxHeight: 600,
    current: { framed: false },
    targetZoom: 1,
    zoom: 1,
    pan: new Vector2(),
    targetPan: new Vector2(),
    aim: new Vector2(),
    angle: new Vector2(),
  })
}
test('zoom keeps the point under the pointer and reset cancels the offset', () => {
  const stage = camera()
  globalThis.innerWidth = 1200
  globalThis.innerHeight = 900
  try {
    stage.zoomAt(2, 700, 330)
    assert.deepEqual(stage.targetPan.toArray(), [-100, -100])
    stage.drag(35, -20)
    assert.deepEqual(stage.targetPan.toArray(), [-65, -80])
    assert.ok(!stage.cameraSettled)
    stage.reset()
    assert.ok(stage.cameraSettled)
  } finally {
    delete globalThis.innerWidth
    delete globalThis.innerHeight
  }
})
test('the camera clamps rotation and close-up panning independently', () => {
  const stage = camera()
  stage.drag(500, 500)
  assert.deepEqual(stage.aim.toArray(), [0.176, 0.11])
  stage.targetZoom = 1.5
  stage.drag(500, 500)
  assert.deepEqual(stage.targetPan.toArray(), [200, -150])
  stage.reset()
  assert.deepEqual(stage.aim.toArray(), [0, 0])
})

test('free orbit allows many turns and limits only elevation', () => {
  const stage = camera()
  stage.current.orbital = true
  stage.viewportWidth = 960
  stage.turning = true
  for (let n = 0; n < 4; n++) stage.drag(950, 950)
  assert.ok(stage.aim.x > 4 * Math.PI)
  assert.equal(stage.turning, false)
  assert.equal(stage.aim.y, 0.58)
  stage.drag(0, -950)
  assert.equal(stage.aim.y, -0.63)
  stage.angle.copy(stage.aim)
  stage.reset()
  assert.ok(Math.abs(stage.angle.x) <= Math.PI)
  assert.deepEqual(stage.aim.toArray(), [0, 0])
})

test('close-ups can rotate with Shift and preserve the existing pan', () => {
  const stage = camera()
  stage.current.orbital = true
  stage.viewportWidth = 760
  stage.targetZoom = 2
  stage.drag(50, 20)
  stage.drag(-260, -90, true)
  assert.deepEqual(stage.targetPan.toArray(), [50, -20])
  assert.ok(stage.aim.x < -1)
  stage.arriving = {}
  assert.equal(stage.canOrbit, false)
  stage.turn(2)
  assert.ok(stage.aim.x < -1)
})
