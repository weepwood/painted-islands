import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2, Vector4 } from 'three'
import { gardenCamera, gardenOrbit } from '../src/worlds/garden-perspective.js'
import { works } from '../src/paint.js'
import { subjectFit, subjectFocus } from '../src/framing.js'
import { atlas } from '../src/worlds/atlas.js'
import { topography, worlds, rockEdge } from '../src/worlds/terrain.js'
import { geometry } from '../src/worlds/geometry.js'
import { sites, walkers } from '../src/worlds/figures.js'

const work = works[1], world = worlds.garden
const w = 400, h = 264
const art = atlas({ w, h, rgba: new Uint8Array(w*h*4), frame: work.frame }, world, () => .5)
const scene = { ...world, art, ...topography(world, art) }
const locations = sites(scene)
const lady = locations.find(p => p.pose === 'parasol')
const man = locations.find(p => p.pose === 'gentleman')

for (const [detail, budget] of [[1, 174000], [1.62, 73000], [2.4, 37000]]) {
  test('independent parasol, shoulders, skirt, hat, shoes and contact at spacing ' + detail, () => {
    let seed = 17
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const points = []
    function point(id, p) {
      assert.equal(id, 8)
      points.push(p)
    }
    const sampler = { ...scene, point, ...geometry(point, rand, detail, false) }
    walkers(sampler)
    assert.equal(locations.length, 24)
    assert.ok(points.length < budget)
    for (const site of locations) {
      assert.ok(points.some(([x,y,z]) => Math.hypot(x-site.x,z-site.z) < .5*site.h &&
        Math.abs(y-scene.height(x,z)) < 2.5), 'missing contact at ' + site.x)
    }
    function section({ x, z, floor, h, turn }, lo, hi) {
      return points.filter(([a,b,c]) => b >= floor+lo*h && b <= floor+hi*h &&
        Math.abs(a-x) < .17*h && Math.abs(c-z) < .175*h)
        .map(([a,b,c]) => {
          const ct = Math.cos(turn), st = Math.sin(turn)
          return [((a-x)*ct-(c-z)*st)/h, (b-floor)/h, ((c-z)*ct+(a-x)*st)/h]
        })
    }
    const spread = (ps, axis) => {
      const values = ps.map(p => p[axis])
      return Math.max(...values) - Math.min(...values)
    }
    // Isolate each sitter so the gentleman's hat cannot enter the test
    // volume behind the woman's head when both are in profile.
    points.length = 0
    walkers(sampler, [lady])
    const canopy = section(lady, .91, 1.02)
    assert.ok(spread(canopy, 0) > .22 && spread(canopy, 2) > .23)
    const air = section(lady, .825, .878)
    assert.ok(air.length > 20 && spread(air, 2) < .143)
    const hem = section(lady, .075, .16)
    const waist = section(lady, .516, .532)
    assert.ok(spread(hem, 0) > .22 && spread(hem, 2) > .185)
    assert.ok(spread(waist.filter(p => Math.abs(p[2]) < .064), 0) < .125)
    points.length = 0
    walkers(sampler, [man])
    const brim = section(man, .915, .928)
    const crown = section(man, .94, .977)
    assert.ok(spread(brim, 2) > .12 && spread(crown, 2) < .092)
    const legs = section(man, .09, .17).filter(p => Math.abs(p[0]) < .079)
    assert.ok(legs.some(p => p[2] > .06) && legs.some(p => p[2] < -.06))
    assert.ok(!legs.some(p => Math.abs(p[2]) < .004))
  })
}

test('garden turns open room for the foreground parasol and keep the reference crop', () => {
  const picture = { work, world, width: work.frame[2], height: work.frame[3] }
  for (const yaw of [0, -Math.PI/4, Math.PI/4, Math.PI/2, -Math.PI/2, Math.PI]) {
    const pitch = world.pitch+.24*gardenOrbit(Math.cos(yaw))
    const view = new Vector4(Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch))
    const fit = subjectFit(1000,625,picture,view.w,1,view.x)
    const focus = subjectFocus(new Vector2(),1000,625,picture,fit,view,1)
    const lens = gardenCamera(new Vector4(),view,1)
    function project({x,z},y) {
      const depth = z*view.x - x*view.y
      const w = lens.z - lens.w*(y*view.w+depth*view.z)
      assert.ok(w>0)
      return [
        (x*view.x+z*view.y-lens.x)/w - focus.x,
        (y*view.z-depth*view.w-lens.y)/w - focus.y,
      ]
    }
    const [sx,sy] = project(lady,lady.floor+lady.h)
    assert.ok(Math.abs(sx)*fit < 500 && Math.abs(sy)*fit < 312.5, String(yaw))
    // Follow equal measuring rods fixed at the feet of the closest and
    // most distant adults. The scale order reverses behind the island.
    const far = locations.find(p=>p.pose==='walk')
    const projected = p => project(p,p.floor+43)[1]-project(p,p.floor)[1]
    const ratio = projected(lady)/projected(far)
    if (!yaw) {
      assert.equal(fit, subjectFit(1000,625,picture))
      assert.ok(ratio>5 && ratio<6)
      for (const p of locations) {
        const [a,b] = project(p,p.floor)
        assert.ok(Math.abs(50+a/6.54-art.U(p.x,p.z,p.floor))<1e-6)
        assert.ok(Math.abs(50-b/4.33-art.V(p.floor,p.z))<1e-6)
      }
    } else {
      assert.ok(ratio>.65 && ratio<1.55, [yaw,ratio])
      if (yaw===Math.PI) assert.ok(ratio<1)
    }
  }
})

test('the edge shared by cliff and cap closes across the azimuth seam', () => {
  const first = rockEdge(0), last = rockEdge(2*Math.PI)
  for (let i=0; i<2; i++) assert.ok(Math.abs(first[i]-last[i]) < 1e-9)
  for (let i=0; i<720; i++) {
    const [r,y] = rockEdge(i*Math.PI/360)
    assert.ok(r > 335 && r < 475 && y < -60 && y > -129)
  }
})

test('quality export names are unique and include the two endpoints of every family', async () => {
  const { qualityViews, qualityPairs, qualityPhases, qualityName, settings } = await import('../scripts/render/settings.js')
  assert.ok(settings('quality').quality && !settings('quality').movie)
  assert.deepEqual(qualityViews.slice(0,6).map(v => v[1]), [0,-45,45,90,-90,180])
  assert.equal(qualityViews.length, 9)
  assert.deepEqual(qualityPhases, [0,.1,.3,.5,.7,.9,1])
  const names = qualityPairs.flatMap(([i,j]) => qualityPhases.map(phase => qualityName(i,j,phase)))
  assert.equal(new Set(names).size, 28)
})
