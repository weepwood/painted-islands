import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bakeShadows, lightSlope } from '../src/lighting.js'
import { boat } from '../src/worlds/boats.js'
import { geometry } from '../src/worlds/geometry.js'
import { beacon, towerX, towerZ } from '../src/worlds/beacon.js'

function piece(id, points, pigment = [120, 120, 120]) {
  const origin = new Float32Array(points.flat())
  const ink = new Uint8Array(points.flatMap((_, i) => [...pigment, 100 + i]))
  return { id, buffers: { origin, ink } }
}

for (const detail of [1, 1.62, 2.4]) {
  test('a raised caster shades only the sunward ray on uneven terrain at spacing ' + detail, () => {
    for (const [id, [x, z]] of Object.entries(lightSlope)) {
      // Use a light neutral patch so adjacent attenuation factors stay
      // distinguishable after 8-bit rounding, even with a single sample.
      const ground = piece(3, [[0, 12, 0], [x*140, 12, z*140], [0, -7, -134]], [200,200,200])
      const caster = piece(6, [[x*70, 82, z*70]])
      const sky = piece(1, [[0, 12, 0]])
      const original = structuredClone([caster, sky])
      const position = ground.buffers.origin.slice()
      bakeShadows([ground, caster, sky], id, detail)
      assert.deepEqual([caster, sky], original)
      assert.deepEqual(ground.buffers.origin, position)
      const ink = ground.buffers.ink
      assert.ok(ink[0] < ink[1] && ink[1] < ink[2] && ink[2] < 200)
      assert.deepEqual([...ink.slice(3)], [100,200,200,200,101,200,200,200,102])
    }
  })
}

test('hulls meet water, overlapping samples do not stack, lamps and lower surfaces do not cast', () => {
  const shadow = (layers, pigment) => {
    const water = piece(4, [[0,0,0]], pigment)
    bakeShadows([water, ...layers], 'river', 1)
    return [...water.buffers.ink]
  }
  const hull = piece(9, [[-2.4,10,-7.1]])
  const once = shadow([hull])
  assert.ok(once[0] < 115)
  assert.deepEqual(shadow([hull,hull]), once)
  assert.ok(shadow([hull],[210,170,60])[0] / 210 > once[0] / 120)
  assert.deepEqual(shadow([piece(10, [[-2.4,10,-7.1]]), piece(6, [[0,-1,0]])]), [120,120,120,100])
})

test('the lantern has six warm bays, with raised stone courses and recessed pier glass', () => {
  const panes = Array.from({ length: 6 }, () => [])
  let projecting = 0, recessed = 0
  function point(layer, [x,y,z], rgb) {
    const dx = x - towerX, dz = z - towerZ
    const r = Math.hypot(dx,dz)
    if (layer === 10) {
      const angle = (Math.atan2(dz,dx) / Math.PI + 2) * 3
      if (rgb[0] > 205) panes[Math.floor(angle) % 6].push(y)
    }
    if (layer === 6 && y > 44 && y < 160 && r < 20 && r > 17 - 5 * (y - 20) / 170 + 1) projecting++
    if (layer === 6 && Math.abs(x - 151) < 30 && y > 141 && y < 175 && Math.abs(z - .2) < .1) recessed++
  }
  const art = {
    U: x => x, V: y => y, Y: v => 232 - 5 * v, pigment: () => [120,120,120], layer: () => 0,
  }
  beacon({ point, art, height: () => 0, ...geometry(point, () => .5, 1, false) })
  assert.ok(panes.every(bay => bay.length > 10))
  assert.ok(projecting > 60 && recessed > 10)
})

test('the skiff has a flared cross-section, curved rail fibres and a recessed floor', () => {
  const points = []
  const point = (layer,p,rgb,dir) => { if (layer === 9) points.push([...p,...dir]) }
  const art = { X: x => x, U: x => x, V: y => y, layer: () => 0 }
  boat({ id: 'river', art, waterZ: () => 0, height: () => 0, shore: [[0,0],[100,0]],
    ...geometry(point, () => .5, 1, true) }, 50, 0, 148, 14, 0)
  const middle = points.filter(([x]) => Math.abs(x - 50) < 5)
  const width = section => Math.max(...section.map(p => p[2])) - Math.min(...section.map(p => p[2]))
  assert.ok(width(middle.filter(([,y]) => y === 0)) < 15)
  assert.ok(width(middle.filter(([,y]) => y >= 10)) >= 27)
  assert.ok(middle.some(([,y,z]) => Math.abs(z) < 2 && y > 3 && y < 5))
  assert.ok(points.some(([x,y,z,dx,dy,dz]) => x > 90 && z > 2 && y > 9 && dx === 1 && dy > 0 && dz < -.2))
})
