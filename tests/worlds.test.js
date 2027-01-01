import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2, Vector4 } from 'three'
import { works } from '../src/paint.js'
import { Stage } from '../src/stage.js'
import { subjectFit, subjectFocus } from '../src/framing.js'
import { atlas } from '../src/worlds/atlas.js'
import { grove } from '../src/worlds/garden.js'
import { towerX, towerZ } from '../src/worlds/beacon.js'
import { topography, radius } from '../src/worlds/terrain.js'
import { depthViews, settings } from '../scripts/render/settings.js'
import { measure } from '../scripts/depth/measure.js'

const { sin, cos, hypot, abs, atan2, PI } = Math
const tau = 2 * PI
const inside = (x, z) => hypot(x, z) < radius(atan2(z, x))

// Use a synthetic gradient so the tests exercise the actual sampler and
// GPU buffers independently of the browser's JPEG resampling algorithm.
function canvas(t, work) {
  const previous = { Image: globalThis.Image, document: globalThis.document }
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  let count = 0
  globalThis.Image = class {
    async decode() {
      count++
      if (work.id === 'starry' && this.src.startsWith('./reliefs/')) {
        assert.match(this.src, /^\.\/reliefs\/starry-(pigment\.jpg|layers\.png)$/)
        this.width = this.height = 1200
        return
      }
      assert.ok(this.src.endsWith('/artworks/' + work.file + '.jpg'))
      const sizes = { starry: [1920, 1520], garden: [1920, 1339], beacon: [722, 576], river: [1920, 1488] }
      ;[this.width, this.height] = sizes[work.id]
    }
  }
  globalThis.document = {
    createElement: () => ({
      getContext() { return this },
      drawImage() {},
      getImageData() {
        const data = new Uint8ClampedArray(4 * this.width * this.height)
        for (let i = 0; i < data.length; i += 4) {
          data[i] = 31 + (i / 4 % this.width) / this.width * 190
          data[i + 1] = 109
          data[i + 2] = 63
          data[i + 3] = 255
        }
        return { data }
      },
    }),
  }
  return () => count
}

function forEach(scene, layer, visit) {
  const points = scene.pieces.find(p => p.id === layer).geometry.attributes.origin.array
  for (let i = 0; i < points.length; i += 3) visit(points[i], points[i + 1], points[i + 2])
}

function ring(scene, layer, cx, cz, accept) {
  const bins = new Uint32Array(12)
  forEach(scene, layer, (x, y, z) => {
    const dx = x - cx, dz = z - cz
    if (accept(hypot(dx, dz), y)) bins[Math.floor((1 + atan2(dz, dx) / tau) * 12) % 12]++
  })
  assert.ok(bins.every(n => n >= 2), 'incomplete cross section ' + layer + ' ' + bins)
}

function checkSky(scene) {
  const sky = scene.pieces.find(p => p.id === 1).geometry.attributes.origin.array
  for (const pitch of [0.11, scene.world.pitch, 1.08]) {
    for (let n = 0; n < 8; n++) {
      const yaw = n * PI / 4
      const view = new Vector4(cos(yaw), sin(yaw), cos(pitch), sin(pitch))
      for (const [w, h] of [[1600, 900], [600, 600], [390, 844]]) {
        const fit = subjectFit(w, h, scene, view.w, 1, view.x) * 0.982
        const focus = subjectFocus(new Vector2(), w, h, scene, fit, view, 1)
        const cells = new Uint16Array(12 * 12)
        for (let i = 0; i < sky.length; i += 3) {
          const x = sky[i], y = sky[i + 1], z = sky[i + 2]
          const depth = view.x * z - view.y * x
          if (view.w * y + view.z * depth > -175) continue
          const sx = view.x * x + view.y * z - focus.x
          const sy = view.z * y - view.w * depth - focus.y
          const col = Math.floor(12 * (0.5 + sx * fit / w))
          const row = Math.floor(12 * (0.5 + sy * fit / h))
          if (col >= 0 && col < 12 && row >= 0 && row < 12) cells[row * 12 + col]++
        }
        assert.equal(cells.indexOf(0), -1, JSON.stringify({ id: scene.work.id, yaw, pitch, w, h }))
      }
    }
  }
}

// The largest possible projection over all azimuths follows from the
// horizontal radius of each point. Include the breathing motion and a
// half-brush margin even on the rear diagonal of the island.
function checkOverview(scene) {
  const { world } = scene
  const scale = 1.018 * 0.96
  for (const { id, geometry, extension } of scene.pieces) {
    if (extension || id === 1 || id === 14 || (id === 10 && world.id === 'river')) continue
    const { origin, stroke } = geometry.attributes
    for (let i = 0; i < origin.count; i++) {
      const x = origin.getX(i), y = origin.getY(i), z = origin.getZ(i)
      const r = id === 11 ? hypot(towerX, z) + x - towerX : hypot(x, z)
      const pad = Math.max(stroke.getX(i), stroke.getY(i)) / 2 + 2
      if ((r + pad) * scale >= world.span / 2) assert.fail('outside overview width, layer ' + id)
      for (const pitch of [0.11, world.pitch, world.pitch + 0.46, 1.08]) {
        const s = sin(pitch)
        const maxY = abs(cos(pitch) * y - world.centre(s)) + s * r
        if ((maxY + pad) * scale >= world.rise(s) / 2) assert.fail('outside overview height, layer ' + id)
      }
    }
  }
}

test('depth stills use symmetric yaw and reachable pitch and zoom', () => {
  assert.ok(settings('depth').depth && !settings('depth').movie)
  assert.equal(depthViews.length, 5)
  assert.equal(depthViews[1][1], -Math.PI / 6)
  assert.equal(depthViews[2][1], Math.PI / 6)
  assert.equal(depthViews[4][3], 0.73)
  assert.ok(depthViews.every(([, , tilt]) => tilt >= 0 && tilt <= 0.57))
})

function checkObjects(scene) {
  const { work, world } = scene
  const art = atlas({ frame: work.frame, w: 500, h: 360 }, world, Math.random)
  const { height, groundZ, groundPoint } = topography(world, art)
  for (const figure of art.figures) {
    const [, left, right] = figure.rows.at(-1)
    const u = (left + right) / 2
    const { x, z } = work.id === 'garden' ? groundPoint(u, figure.foot)
      : { x: art.X(u), z: groundZ(art.X(u), figure.foot) }
    assert.ok(inside(x, z) && height(x, z) > 0)
    assert.ok(abs(art.V(height(x, z), z) - figure.foot) < 0.02)
  }
  ring(scene, 5, 0, 0, (r, y) => y < -40 && y > -75 && r > 330)
  ring(scene, 5, 0, 0, (r, y) => y < -100 && r < 260)
  if (work.id !== 'beacon') {
    forEach(scene, 9, (x, y, z) => {
      if (!inside(x, z) || height(x, z) > 0 || y < 0) assert.fail('boat off water')
    })
    forEach(scene, 8, (x, y, z) => {
      if (!inside(x, z)) assert.fail('figure outside island')
    })
  }
  if (work.id === 'garden') {
    for (const [u, foot] of grove) {
      const {x,z} = groundPoint(u,foot)
      assert.ok(inside(x, z) && height(x, z) > 0)
    }
    const {x,z} = groundPoint(24.5,34)
    ring(scene, 7, x, z, (r, y) => y > 8 && y < 40 && r < 9)
    ring(scene, 7, x, z, (r, y) => y > 120 && r > 48 && r < 95)
    const lady = groundPoint(85.25,87.45)
    ring(scene, 8, lady.x, lady.z, (r,y) => r>2 && r<8 && y>lady.floor+6 && y<lady.floor+17)
  } else if (work.id === 'beacon') {
    ring(scene, 6, towerX, towerZ, (r, y) => r > 11 && r < 19 && y > 35 && y < 146)
    ring(scene, 10, towerX, towerZ, r => r > 6 && r < 10)
    const lamp = art.Y(4.5, towerZ), sectors = new Uint32Array(8)
    forEach(scene, 11, (x, y, z) => {
      const t = (x - towerX) / 270
      const r = hypot(y - lamp, z - towerZ)
      assert.ok(t >= 0 && t <= 1 && r <= 3.01 + 34 * t)
      if (t > 0.65 && r > 12) sectors[Math.floor((1 + atan2(y - lamp, z - towerZ) / tau) * 8) % 8]++
    })
    assert.ok(sectors.every(count => count > 16))
    const faces = [0, 0, 0, 0, 0]
    forEach(scene, 6, (x, y, z) => {
      if (!inside(x, z)) assert.fail('pier outside island')
      if (y < 130 || y > 185 || x < 109 || x > 194) return
      if (abs(z - 69) < 1) faces[0]++
      if (abs(z + 3) < 1) faces[1]++
      if (abs(x - 112.5) < 1) faces[2]++
      if (abs(x - 189.5) < 1) faces[3]++
      if (abs(x - 151) < 15 && z > 10 && z < 50) faces[4]++
    })
    assert.ok(faces.slice(0, 4).every(n => n > 40) && !faces[4], String(faces))
  } else {
    forEach(scene, 6, (x, y, z) => {
      if (!inside(x, z)) assert.fail('quay outside island')
    })
    ring(scene, 8, 148, 373, (r, y) => r > 4 && r < 18 && y > 24 && y < 59)
    ring(scene, 9, art.X(57), 32, (r, y) => r > 8 && r < 69 && y > 3)
    const water = scene.group.children.find(mesh => mesh.material.uniforms.uPiece.value === 4)
    assert.equal(water.material.defines.LAMP_COUNT, 9)
    assert.deepEqual(water.material.uniforms.uLamps.value, new Float32Array(world.lights.flat()))
    for (const [x, y, z] of world.lights) {
      assert.ok(y > 0 && height(x, z) === 0)
      let light = false
      forEach(scene, 6, (a, b, c) => {
        if (hypot(a - x, b - y, c - z) < 4) light = true
      })
      assert.ok(light, 'reflection has no lamp')
    }
    const stars = []
    forEach(scene, 10, (x, y, z) => {
      if (z < -530 && y > 0) stars.push(hypot(x, y, z))
    })
    assert.ok(stars.length > 100 && stars.every(r => abs(r - 648) < 0.01))
  }
}

test('Starry Night builds from the painting, pigments and labels without the archived depth image', async t => {
  const work = works.find(w => w.id === 'starry')
  const loads = canvas(t, work)
  const stage = Object.assign(Object.create(Stage.prototype), { samples: 540, cache: new Map() })
  const phases = []
  const scene = await stage.prepare(work, false, {
    onLoad: () => phases.push('loading'),
    beforeSample: () => {
      assert.equal(loads(), 3)
      phases.push('paint')
    },
    profile: {
      mark: phase => phases.push(phase),
      generated(pipeline, timing) {
        assert.equal(pipeline, 'main')
        assert.ok(timing.directionsMs >= 0 && timing.geometryMs > 0)
        phases.push('generated')
      },
      prepared: (result, cached) => {
        assert.equal(cached, false)
        assert.equal(result.work, work)
        phases.push('prepared')
      },
    },
  })
  assert.deepEqual(phases, [
    'loading', 'decodeMs', 'paint', 'yieldMs', 'readMs', 'generated', 'assembleMs', 'materialsMs', 'prepared',
  ])
  assert.equal(loads(), 3)
  assert.ok(scene.orbital && scene.count > 0)
  assert.ok(scene.pieces.some(p => p.id === 13 && p.geometry.instanceCount > 0))
  stage.samples = 360
  const low = await stage.prepare(work, false)
  assert.ok(low.count < scene.count * .6 && low.count > 0)
  assert.deepEqual(low.pieces.map(p => p.id), scene.pieces.map(p => p.id))
  assert.equal(await stage.prepare(work, false), low)
  stage.samples = 540
  assert.equal(await stage.prepare(work, false), scene)
  stage.releaseUnused(0)
  assert.equal(stage.cache.size, 0)
})

for (const work of works.slice(1)) {
  test(work.id + ' has a full orbit, solid landmarks, level water and a continuous sky in all three budgets', async t => {
    const loads = canvas(t, work)
    for (const samples of [724, 540, 360]) {
      const stage = Object.assign(Object.create(Stage.prototype), { samples, cache: new Map() })
      const scene = await stage.prepare(work, false)
      assert.ok(scene.orbital && !scene.framed)
      assert.equal(scene.extensions.length, 1)
      assert.equal(work.views.length, 4)
      assert.ok(scene.count < (samples === 724 ? 600000 : samples === 540 ? 250000 : 150000), String(scene.count))
      const stats = measure(scene)
      assert.ok(stats.span > 400 && stats.parallax > 300)
      // At the garden's new scale the two parasols are about 80 world
      // units apart. Their apparent heights are checked separately.
      assert.ok(stats.gaps[0] > (work.id === 'garden' ? 72 : 160))
      assert.ok(stats.gaps[1] > (work.id === 'beacon' ? 65 : 225))
      assert.ok(stats.layers[4][2] - stats.layers[4][0] > 340)
      forEach(scene, 4, (x, y, z) => {
        if (y !== 0) assert.fail('sloping water')
      })
      for (const { geometry } of scene.pieces) {
        const { origin, stroke, fibre } = geometry.attributes
        assert.equal(fibre.count, origin.count)
        assert.ok(origin.array.every(Number.isFinite))
        assert.ok(stroke.array.every((n, i) => Number.isFinite(n) && (i % 3 === 2 || n > 0)))
        assert.equal(geometry.instanceCount, origin.count)
      }
      checkObjects(scene)
      checkOverview(scene)
      checkSky(scene)
      for (const mesh of scene.group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    }
    assert.equal(loads(), 3)
  })
}
