import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Vector2 } from 'three'
import { worlds } from '../src/worlds/terrain.js'
import { Stage } from '../src/stage.js'
import { maxZoom, subjectFit } from '../src/framing.js'

function camera() {
  return Object.assign(Object.create(Stage.prototype), {
    unit: 1,
    viewWidth: 800,
    viewHeight: 600,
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
  stage.zoomAt(2, 500, 200)
  assert.deepEqual(stage.targetPan.toArray(), [-100, -100])
  stage.drag(35, -20)
  assert.deepEqual(stage.targetPan.toArray(), [-65, -80])
  assert.ok(!stage.cameraSettled)
  stage.reset()
  assert.ok(stage.cameraSettled)
})

test('zoom retains both limits and recentres the overview even on a small display', () => {
  const stage = camera()
  stage.unit = 0.5
  stage.zoomAt(5, 250, 100)
  assert.equal(stage.targetZoom, 2.45)
  assert.deepEqual(stage.targetPan.toArray().map(Math.round), [-145, -145])
  stage.zoomAt(0.1, 300, 50)
  assert.equal(stage.targetZoom, 0.73)
  assert.equal(stage.targetPan.length(), 0)
  stage.reset()
  assert.equal(stage.targetZoom, 1)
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

test('orbit views take the short arc across zero and after many turns', () => {
  const stage = camera()
  stage.current.orbital = true
  const rad = Math.PI / 180
  for (const start of [-1801, -725, -91, 0, 89, 179, 181, 359, 1443]) {
    for (const target of [0, 90, 180, 270]) {
      stage.angle.x = start * rad
      stage.frameOrbit(target * rad)
      assert.equal(stage.yawDegrees, ((start % 360) + 360) % 360)
      assert.ok(Math.abs(stage.aim.x - stage.angle.x) <= Math.PI + 1e-10)
      stage.angle.copy(stage.aim)
      assert.equal(stage.yawDegrees, target)
    }
  }
})

test('reframing a close-up cancels orbit and retargets from the visible yaw', () => {
  const stage = camera()
  stage.current.orbital = true
  stage.turning = true
  stage.angle.set(0.2, -0.3)
  stage.aim.set(0.4, -0.3)
  stage.zoom = stage.targetZoom = 2
  stage.pan.set(120, 65)
  stage.targetPan.copy(stage.pan)
  stage.frameOrbit(Math.PI)
  assert.equal(stage.turning, false)
  assert.equal(stage.targetZoom, 1)
  assert.deepEqual(stage.targetPan.toArray(), [0, 0])
  assert.equal(stage.aim.y, 0)
  assert.equal(stage.zoom, 2)
  assert.ok(!stage.cameraSettled)
  stage.frameOrbit(1.5 * Math.PI)
  assert.ok(Math.abs(stage.aim.x + Math.PI / 2) < 1e-10)
})

test('instant orbit views settle all camera axes and still allow manual turns and reset', () => {
  const stage = camera()
  stage.current.orbital = true
  stage.angle.set(-0.7, 0.5)
  stage.zoom = 2.45
  stage.pan.set(30, -50)
  stage.frameOrbit(Math.PI, true)
  assert.ok(stage.cameraSettled)
  assert.ok(stage.dirty)
  assert.equal(stage.yawDegrees, 180)
  assert.equal(stage.zoom, 1)
  assert.deepEqual(stage.pan.toArray(), [0, 0])
  stage.turn(Math.PI / 12)
  assert.ok(!stage.cameraSettled)
  stage.reset()
  assert.deepEqual(stage.aim.toArray(), [0, 0])
})

test('orbit views leave framed artwork and departing islands untouched', () => {
  const stage = camera()
  stage.zoom = stage.targetZoom = 1.6
  stage.aim.set(0.1, 0.05)
  stage.frameOrbit(Math.PI, true)
  stage.current.orbital = true
  stage.arriving = {}
  stage.frameOrbit(Math.PI, true)
  assert.equal(stage.targetZoom, 1.6)
  assert.equal(stage.zoom, 1.6)
  assert.deepEqual(stage.aim.toArray(), [0.1, 0.05])
  assert.deepEqual(stage.angle.toArray(), [0, 0])
})

test('resize bounds the pixel budget, preserves depth at maximum zoom and reclamps both pan positions', () => {
  const stage = camera()
  const surface = () => ({
    setPixelRatio(value) { this.dpr = value },
    setSize(w, h) { this.size = [w, h] },
  })
  stage.camera = new OrthographicCamera()
  stage.renderer = surface()
  stage.composer = surface()
  stage.sky = { aspect: { value: new Vector2() } }
  stage.dust = { material: { uniforms: { dpr: {} } } }
  stage.zoom = stage.targetZoom = maxZoom
  for (const [w, h] of [[3840, 2160], [390, 844], [900, 900]]) {
    stage.pan.set(4000, 4000)
    stage.targetPan.copy(stage.pan)
    stage.resize(w, h, 3)
    const { viewWidth, viewHeight, renderer, composer, camera } = stage
    assert.ok(renderer.dpr <= 2 && w * h * renderer.dpr ** 2 <= 3100000.001)
    assert.equal(renderer.dpr, composer.dpr)
    assert.deepEqual(renderer.size, [w, h])
    assert.deepEqual(renderer.size, composer.size)
    const far = 1140 * subjectFit(viewWidth, viewHeight, { width: 752, height: 614 }) * maxZoom * 1.018
    assert.ok(camera.position.z + far < camera.far)
    assert.deepEqual(stage.pan.toArray(), [viewWidth * (maxZoom - 1) / 2, viewHeight * (maxZoom - 1) / 2])
    assert.deepEqual(stage.targetPan, stage.pan)
  }
})

test('the three shore scenes orbit freely above sea level, including after zoom and reset', () => {
  for (const world of Object.values(worlds)) {
    const stage = camera()
    stage.current = { orbital: true, world }
    stage.viewportWidth = 960
    stage.drag(-1900, -1500)
    assert.ok(stage.aim.x < -2 * Math.PI)
    assert.ok(Math.abs(world.pitch + stage.aim.y - 0.11) < 1e-8)
    stage.drag(5000, 1500)
    assert.ok(stage.aim.x > 2 * Math.PI)
    assert.ok(Math.abs(world.pitch + stage.aim.y - 1.08) < 1e-8)
    stage.angle.copy(stage.aim)
    stage.zoom = stage.targetZoom = 2
    stage.frameOrbit(-Math.PI / 6, true)
    assert.equal(stage.yawDegrees, 330)
    assert.equal(stage.angle.y, 0)
    assert.equal(stage.targetZoom, 1)
    assert.ok(stage.cameraSettled)
  }
})
