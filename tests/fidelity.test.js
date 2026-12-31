import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2 } from 'three'
import { contours } from '../src/worlds/contours.js'
import { worlds } from '../src/worlds/terrain.js'
import { subjectFit, subjectFocus } from '../src/framing.js'
import { works } from '../src/paint.js'
import { Stage } from '../src/stage.js'

const [, garden, beacon, river] = works

function layout(work, w) {
  const [cx, cy] = work.frame
  const h = Math.round(w * cy / cx)
  const { ids } = contours(work.id, w, h)
  assert.ok(ids.every((id) => id > 0))
  const index = (x, y) => Math.floor(y * h / 100) * w + Math.floor(x * w / 100)
  return {
    layer: (x, y) => ids[index(x, y)],
  }
}

test('the Seine runs diagonally down the left bank and never crosses the shaded foreground', () => {
  for (const w of [550, 355]) {
    const { layer } = layout(garden, w)
    for (const [x, y] of [[3, 52], [13, 36], [27, 29], [43, 24]]) assert.equal(layer(x, y), 4)
    for (const [x, y] of [[4, 73], [13, 64], [37, 51], [60, 46]]) assert.equal(layer(x, y), 3)
    for (const [x, y] of [[8, 22], [3, 28], [30, 24]]) assert.equal(layer(x, y), 9)
    for (let y = 62; y < 100; y++) {
      for (let x = 0; x < 100; x++) assert.notEqual(layer(x, y), 4)
    }
  }
})

test('the parasol, dress, hem and central walkers retain their own pigments', () => {
  for (const w of [550, 355]) {
    const { layer } = layout(garden, w)
    for (const [x, y] of [[87, 12], [84, 38], [84, 78], [49, 15], [45, 48], [22, 69], [67, 90]]) {
      assert.equal(layer(x, y), 8)
    }
    assert.equal(layer(64, 28), 7)
  }
})

test('the lantern, open pier, Rhône stars, quay, boats and couple retain their separate contours', () => {
  const port = layout(beacon, 500)
  assert.equal(port.layer(45, 4), 10)
  assert.equal(port.layer(45, 30), 6)
  assert.equal(port.layer(91, 29), 6)
  assert.equal(port.layer(72, 62), 6)
  assert.equal(port.layer(78, 62), 3)
  const night = layout(river, 500)
  for (const [x, y, id] of [[38, 11, 10], [25, 44, 6], [27, 59, 4], [56, 76, 9], [74, 89, 8]]) {
    assert.equal(night.layer(x, y), id)
  }
})

function project(work, width, height) {
  const [cx, cy, w, h] = work.frame
  const world = worlds[work.id]
  const picture = { work, width: w, height: h, world, orbital: true }
  const fit = subjectFit(width, height, picture)
  const focus = subjectFocus(new Vector2(), width, height, picture, fit, { x: 1, w: Math.sin(world.pitch) }, 1)
  return (x, y) => {
    const u = 0.5 + ((x / 50 - 1) * cx - focus.x) * fit / width
    const v = 0.5 + ((y / 50 - 1) * cy + world.lift + focus.y) * fit / height
    assert.ok(u > 0 && u < 1 && v > 0 && v < 1, work.id + ' outside crop at ' + [x, y])
    return [u, v]
  }
}

test('default crops retain the garden diagonals, upright figures and other works’ landmarks', () => {
  const wide = project(garden, 1600, 900)
  for (const p of [[7, 22], [22, 88], [45, 48], [87, 9], [91, 86], [66, 91]]) wide(...p)
  for (const [w, h] of [[390, 844], [600, 600]]) {
    const crop = project(garden, w, h)
    crop(77, 17)
    crop(93, 25)
    crop(86, 86)
  }
  const port = project(beacon, 1600, 900)
  const [axis] = port(45, 4)
  assert.ok(axis > 0.42 && axis < 0.48)
  port(72, 69)
  const night = project(river, 1600, 900)
  night(38, 10)
  night(74, 92)
})

test('foreground shader leaves the built-in Three.js uv attribute available', () => {
  const stage = { scene: { add() {} } }
  Stage.prototype.foregroundAtmosphere.call(stage)
  assert.doesNotMatch(stage.atmosphere.material.vertexShader, /varying\s+vec2\s+uv\b/)
  stage.atmosphere.geometry.dispose()
  stage.atmosphere.material.dispose()
})
