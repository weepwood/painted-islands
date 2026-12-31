import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2, Vector4 } from 'three'
import { immersion, minZoom, subjectFit, subjectFocus } from '../src/framing.js'
import { worlds } from '../src/worlds/terrain.js'
import { works } from '../src/paint.js'

const sizes = [[1920, 1080], [900, 900], [390, 844], [2560, 1080], [320, 800]]
const pictures = works.map((work) => {
  const world = worlds[work.id]
  const [width, height] = world ? work.frame.slice(2) : [752, 614]
  return { work, width, height, world, orbital: true, framed: false }
})

test('flat views of built-in and imported artwork keep their full aspect ratio on both axes', () => {
  for (const [width, height] of sizes) {
    for (const [w, h] of [[690, 460], [460, 690]]) {
      const picture = { width: w, height: h, framed: true }
      for (const zoom of [minZoom, 1, 2]) {
        const fit = subjectFit(width, height, picture, 0, zoom)
        assert.equal(fit, Math.min(width / w, height / h))
        const focus = subjectFocus(new Vector2(), width, height, picture, fit, null, 1)
        assert.equal(focus.length(), 0)
      }
    }
  }
})

test('cover fills both dimensions through the breathing cycle and the limits of pitch', () => {
  for (const picture of pictures) {
    for (const [width, height] of sizes) {
      for (const elevation of [Math.sin(-0.182), Math.sin(0.448), Math.sin(1.028)]) {
        const fit = subjectFit(width, height, picture, elevation)
        assert.ok(fit * picture.width * 0.982 >= width)
        assert.ok(fit * picture.height * 0.982 >= height)
        assert.equal(subjectFit(width, height, picture, elevation, 2.45), fit)
      }
    }
  }
})

test('cropping keeps the main motifs visible and the focus within the painting', () => {
  // Church spire, parasol couple, lantern and boat in local coordinates.
  const motifs = [[-69, 16], [214, 44], [-31, 222], [25, -112]]
  for (const [i, picture] of pictures.entries()) {
    for (const [w, h] of sizes) {
      const fit = subjectFit(w, h, picture)
      const pitch = picture.world?.pitch ?? 0.448
      const front = new Vector4(1, 0, Math.cos(pitch), Math.sin(pitch))
      const focus = subjectFocus(new Vector2(), w, h, picture, fit, front, 1)
      focus.y += picture.world?.lift ?? 0
      assert.ok(Math.abs(focus.x) + w / fit / 2 <= picture.width / 2 + 1e-8)
      assert.ok(Math.abs(focus.y) + h / fit / 2 <= picture.height / 2 + 1e-8)
      assert.ok(Math.abs(focus.x - motifs[i][0]) * fit < w / 2)
      assert.ok(Math.abs(focus.y - motifs[i][1]) * fit < h / 2)
    }
  }
})

test('zooming out continuously reveals the entire island and retires all extensions', () => {
  assert.equal(immersion(minZoom), 0)
  assert.equal(immersion(1), 1)
  for (const picture of pictures) {
    for (const [w, h] of sizes) {
      for (const elevation of [0.434, 0.856]) {
        const zoomed = (z) => z * subjectFit(w, h, picture, elevation, z)
        const overview = zoomed(minZoom)
        assert.ok(overview * picture.width < w && overview * picture.height < h)
        if (picture.orbital && elevation > 0.8) assert.ok(overview * 860 < h)
        const centre = subjectFocus(new Vector2(), w, h, picture, overview / minZoom, new Vector4(1, 0, Math.sqrt(1 - elevation ** 2), elevation), 0)
        assert.equal(Math.abs(centre.x), 0)
        assert.equal(Math.abs(centre.y - (picture.world?.centre(elevation) ?? 0)), 0)
        let last = overview
        for (let j = 1; j <= 100; j++) {
          const current = zoomed(minZoom + (1 - minZoom) * j / 100)
          assert.ok(current > last)
          last = current
        }
      }
    }
  }
})
