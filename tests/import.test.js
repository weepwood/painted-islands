import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2 } from 'three'
import { estimateDepth } from '../src/import/depth.js'
import { buildImport, importBudget } from '../src/import/world.js'
import { localArtwork } from '../src/import/local.js'
import { Stage } from '../src/stage.js'
import { sample } from '../src/paint.js'
import { minZoom, subjectFit, subjectFocus } from '../src/framing.js'
import { fixture, examples } from '../scripts/import/fixtures.js'

function pixels(w, h, color) {
  const rgba = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) rgba.set(color((x + 0.5) / w, (y + 0.5) / h), 4 * (y * w + x))
  }
  return { w, h, rgba, aspect: w / h, angles: new Float32Array(w * h) }
}

const color = (u, v) => {
  if (u > 0.344 && u < 0.656 && v > 0.16 && v < 0.88) return [193, 58, 38, 255]
  if (u > 0.14 && u < 0.25 && v > 0.25 && v < 0.62) return [45, 61, 24, 255]
  return v < 0.44 ? [87, 177, 212, 255] : [126, 169, 81, 255]
}

test('upright shapes follow their feet, preserving near and middle silhouettes across the horizon', () => {
  const map = pixels(512, 320, color)
  const { lookup, horizon, sky, ground, colors } = estimateDepth(map)
  const at = (u, v) => {
    const x = Math.floor(u * map.w), y = Math.floor(v * map.h)
    return lookup(x, y, 4 * (y * map.w + x))
  }
  assert.ok(Math.abs(horizon - 0.44) < 0.025)
  assert.equal(at(0.33, 0.3), null)
  assert.equal(at(0.7, 0.8), null)
  assert.ok(at(0.35, 0.3).depth > 0.7)
  assert.ok(at(0.5, 0.25).round > at(0.35, 0.25).round)
  assert.ok(Math.abs(at(0.5, 0.25).depth - at(0.5, 0.8).depth) < 0.02)
  assert.ok(at(0.5, 0.25).depth - at(0.2, 0.35).depth > 0.36)
  // Hidden colours are drawn from the appropriate background on both
  // sides of the horizon, even directly behind the red silhouette.
  for (const [field, blue] of [[sky, 212], [ground, 81]]) {
    assert.ok(field.every(i => i >= 0 && colors[3 * i + 2] === blue))
  }
})

test('flat, transparent, tiny and panoramic images have finite bounded geometry', () => {
  const opaque = () => [81, 142, 106, 255]
  const clear = () => [0, 0, 0, 0]
  assert.throws(() => estimateDepth(pixels(16, 8, clear)), /visible/)
  for (const map of [pixels(1, 1, opaque), pixels(320, 1, opaque), pixels(1, 320, opaque),
    pixels(320, 320, (u, v) => Math.hypot(u - 0.5, v - 0.5) < 0.3 ? opaque() : clear())]) {
    let count = 0, subject = 0
    const world = buildImport(map, importBudget.touch, () => 0.5, (id, p, rgb, axis, len, width) => {
      if (![...p, ...rgb, ...axis, len, width].every(Number.isFinite) || len <= 0 || width <= 0)
        assert.fail('invalid stroke')
      if (id === 20) {
        subject++
        assert.ok(Math.hypot(p[0], p[1], p[2]) < 1100)
      }
      count++
    })
    assert.ok(world.pitch >= 0.11 && world.pitch <= 1.08)
    assert.ok(count < 195000)
    if (map.h === map.w && map.w === 320) assert.ok(subject > 26000 && subject < 30000)
  }
})

for (const name of examples) {
  test(name + ' produces repeatable depth and a coherent foreground without a hand-drawn mask', () => {
    const map = fixture(name)
    const a = estimateDepth(map), b = estimateDepth(map)
    assert.equal(a.horizon, b.horizon)
    assert.deepEqual(a.focus, b.focus)
    let raised = 0, behind = 0, surface = 0
    for (let y = 0; y < map.h; y += 10) {
      for (let x = 0; x < map.w; x += 10) {
        const hit = a.lookup(x, y, 4 * (y * map.w + x))
        if (hit) {
          assert.ok(hit.depth >= 0 && hit.depth <= 1 && hit.round >= 0 && hit.round <= 1)
          raised++
        } else if (y / map.h < a.horizon) behind++
        else surface++
      }
    }
    assert.ok(Math.min(raised, behind, surface) > 200, String([raised, behind, surface]))
  })
}

function fakeCanvas(t) {
  const previous = { Image: globalThis.Image, document: globalThis.document }
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  globalThis.Image = class {
    width = 960
    height = 600
    async decode() { assert.equal(this.src, 'blob:local') }
  }
  globalThis.document = {
    createElement: () => ({
      getContext() { return this },
      drawImage() {},
      getImageData() { return { data: pixels(this.width, this.height, color).rgba } },
    }),
  }
}

test('local uploads use the orbital renderer, preserve front projection and expose deep, filled side views', async t => {
  fakeCanvas(t)
  const work = { id: 'local-4', url: 'blob:local', title: 'Test' }
  let desktop
  for (const samples of [724, 540, 360]) {
    const stage = Object.assign(Object.create(Stage.prototype), {
      samples, cache: new Map(), viewportWidth: 900, targetZoom: 1, aim: new Vector2(),
    })
    const scene = await stage.prepare(work, false)
    stage.current = scene
    assert.ok(stage.canOrbit && !scene.framed && scene.imported)
    const { world, pieces, count } = scene
    assert.ok(scene.group.children.every(m => m.material.defines.IMPORTED && m.material.depthWrite))
    assert.equal(scene.extensions.length, 1)
    if (samples === 724) desktop = count
    else assert.ok(count < desktop * 0.5)
    assert.ok(count < (samples === 724 ? 500000 : samples === 540 ? 195000 : 100000))
    assert.equal(await stage.prepare(work, false), scene)
    stage.drag(1800, 0)
    assert.ok(stage.aim.x > 2 * Math.PI)
    const n = samples === 724 ? 512 : samples === 540 ? 320 : 224
    const front = [18, 19, 20]
    assert.equal(pieces.reduce((sum, p) => sum + (front.includes(p.id) ? p.geometry.instanceCount : 0), 0), n * n * 5 / 8)
    const ranges = {}
    let filled = 0
    for (const { id, geometry, extension } of pieces) {
      const { origin, ink, stroke, fibre } = geometry.attributes
      assert.equal(origin.count, fibre.count)
      assert.ok(origin.array.every(Number.isFinite))
      const range = ranges[id] = [Infinity, -Infinity]
      for (let i = 0; i < origin.count; i++) {
        const x = origin.getX(i), y = origin.getY(i), z = origin.getZ(i)
        const u = 0.5 + x / world.width, v = 0.5 - (y * world.c - z * world.s) / world.height
        if (front.includes(id)) {
          const expected = color((Math.floor(u * n) + 0.5) / n, v)
          if (ink.array[4 * i] !== expected[0]) assert.fail('front projection moved ' + [u, v])
          if (stroke.getX(i) > (samples === 360 ? 13 : 9)) assert.fail('stretched stroke')
        }
        if (id === 23 && Math.abs(x) < 90 && Math.abs(z) < 90 && y > world.floorY - 5) filled++
        range[0] = Math.min(range[0], z)
        range[1] = Math.max(range[1], z)
        if (extension || id === 18 || id === 22) continue
        for (const angle of [0.11, world.pitch, 1.08]) {
          const s = Math.sin(angle), r = Math.hypot(x, z)
          const extent = Math.abs(y * Math.cos(angle) - world.centre(s)) + r * s
          if (r > world.span / 2 || extent > world.rise(s) / 2) assert.fail('outside overview ' + id)
        }
      }
    }
    assert.ok(filled > 380)
    assert.ok(ranges[19][0] < -280 && ranges[19][1] > 280)
    assert.ok(ranges[18][1] < -400 && ranges[20][1] > 135)
    assert.ok(ranges[21][0] < ranges[20][0] - 10)
    for (const [w, h] of [[1920, 1080], [390, 844], [2560, 1080]]) {
      const fit = subjectFit(w, h, scene)
      const focus = subjectFocus(new Vector2(), w, h, scene, fit, { x: 1, w: world.s }, 1)
      assert.ok(Math.abs(focus.x) + w / (2 * fit * 0.982) <= scene.width / 2 + 0.01)
      assert.ok(Math.abs(focus.y) + h / (2 * fit * 0.982) <= scene.height / 2 + 0.01)
      const overview = subjectFit(w, h, scene, world.s, minZoom) * minZoom
      assert.ok(overview * world.span < w && overview * world.rise(world.s) < h)
    }
  }
  const flat = await sample(work, true, 724)
  assert.equal(flat.pieces.length, 1)
  assert.equal(flat.pieces[0].id, 12)
  assert.ok(!flat.orbital && flat.flat)
  assert.equal(flat.width / flat.height, 1.6)
})

test('invalid local file types and oversized inputs are rejected before decoding', async () => {
  await assert.rejects(localArtwork({ type: 'image/svg+xml' }), /JPG/)
  await assert.rejects(localArtwork({ type: 'image/png', size: 64 * 1024 ** 2 + 1 }), /64 MiB/)
})
