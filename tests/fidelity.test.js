import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2 } from 'three'
import { reliefLayers } from '../src/relief.js'
import { subjectFit, subjectFocus } from '../src/framing.js'
import { sample, works } from '../src/paint.js'
import { Stage } from '../src/stage.js'

const [, garden, beacon, river] = works

function layout(work, w) {
  const [cx, cy] = work.frame
  const h = Math.round(w * cy / cx)
  const { ids, z } = reliefLayers(work.id, w, h)
  assert.ok(ids.every((id) => id > 0))
  assert.ok(z.every(Number.isFinite))
  const index = (x, y) => Math.floor(y * h / 100) * w + Math.floor(x * w / 100)
  return {
    layer: (x, y) => ids[index(x, y)],
    depth: (x, y) => z[index(x, y)],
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

test('the parasol, dress and hem stay together in front of the trees and the central walkers', () => {
  for (const w of [550, 355]) {
    const { layer, depth } = layout(garden, w)
    for (const [x, y] of [[87, 12], [84, 38], [84, 78], [49, 15], [45, 48], [22, 69], [67, 90]]) {
      assert.equal(layer(x, y), 8)
    }
    assert.equal(layer(64, 28), 7)
    assert.ok(depth(87, 12) > depth(45, 48) + 80)
    assert.ok(depth(45, 48) > depth(64, 28) + 50)
    assert.ok(Math.abs(depth(87, 12) - depth(84, 78)) < 12)
    assert.ok(depth(84, 78) > depth(78, 14) + 10)
  }
})

test('the lantern, open pier, Rhône stars, quay, boats and couple have separate surfaces', () => {
  const port = layout(beacon, 500)
  assert.equal(port.layer(45, 4), 10)
  assert.equal(port.layer(45, 30), 6)
  assert.equal(port.layer(91, 29), 6)
  assert.equal(port.layer(72, 62), 6)
  assert.equal(port.layer(78, 62), 3)
  assert.ok(port.depth(72, 62) > port.depth(45, 30) + 100)
  const night = layout(river, 500)
  for (const [x, y, id] of [[38, 11, 10], [25, 44, 6], [27, 59, 4], [56, 76, 9], [74, 89, 8]]) {
    assert.equal(night.layer(x, y), id)
  }
  assert.ok(night.depth(74, 89) > night.depth(56, 76))
  assert.ok(night.depth(56, 76) > night.depth(27, 59))
})

function project(work, width, height) {
  const [cx, cy, w, h] = work.frame
  const picture = { work, width: w, height: h }
  const fit = subjectFit(width, height, picture)
  const focus = subjectFocus(new Vector2(), width, height, picture, fit, null, 1)
  return (x, y) => {
    const u = 0.5 + ((x / 50 - 1) * cx - focus.x) * fit / width
    const v = 0.5 + ((y / 50 - 1) * cy + focus.y) * fit / height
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

// A synthetic canvas isolates the sampling contract from browser JPEG filters.
// Force high contrast in every fine tile to exercise the maximum stipple count.
test('reliefs read the original once, retain pigment and fit both instance budgets', async (t) => {
  const sizes = new Map([[garden, [1920, 1339]], [beacon, [722, 576]], [river, [1920, 1488]]])
  const loads = []
  const previous = { Image: globalThis.Image, document: globalThis.document }
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  globalThis.Image = class {
    async decode() {
      loads.push(this.src)
      const work = works.find((w) => this.src.endsWith('/artworks/' + w.file + '.jpg'))
      ;[this.width, this.height] = sizes.get(work)
    }
  }
  globalThis.document = {
    createElement: () => ({
      getContext() { return this },
      drawImage() {},
      getImageData() {
        const data = new Uint8ClampedArray(4 * this.width * this.height)
        data.fill(this.width > 600 ? 221 : 93)
        return { data }
      },
    }),
  }
  for (const work of sizes.keys()) {
    for (const samples of [724, 540]) {
      const scene = await sample(work, false, samples)
      assert.ok(scene.count <= (samples === 724 ? 320000 : 160000), work.id + ' ' + scene.count)
      const body = scene.pieces.filter((p) => !p.extension && p.id <= 10)
      assert.equal(scene.pieces.filter((p) => p.extension).length, 3)
      let accents = 0
      for (const { geometry } of body) {
        const { ink, origin } = geometry.attributes
        assert.ok(origin.array.every(Number.isFinite))
        for (let i = 0; i < ink.array.length; i += 4) {
          if (ink.array[i] === 221) accents++
          else if (ink.array[i] !== 93) assert.fail('unexpected source pigment')
        }
      }
      if (work === garden) {
        const w = samples === 724 ? 550 : 355
        const h = Math.round(w * 1339 * garden.crop[3] / (1920 * garden.crop[2]))
        assert.equal(accents, Math.ceil(w / 3) * Math.ceil(h / 3))
      } else assert.equal(accents, 0)
      for (const { geometry } of scene.pieces) geometry.dispose()
    }
  }
  assert.equal(loads.length, 6)
})
