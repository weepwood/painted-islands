import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bakeShadows, lightSlope } from '../src/lighting.js'
import { works } from '../src/paint.js'
import { atlas } from '../src/worlds/atlas.js'
import { geometry } from '../src/worlds/geometry.js'
import { topography, worlds } from '../src/worlds/terrain.js'
import { sites, walkers } from '../src/worlds/figures.js'
import { parasol } from '../src/worlds/garden-costume.js'

const world = worlds.garden
const art = atlas({ w: 400, h: 264, rgba: new Uint8Array(400*264*4), frame: works[1].frame }, world, () => .5)
const scene = { ...world, art, ...topography(world, art) }
const people = sites(scene)
const length = (a,b) => Math.hypot(...a.map((v,i) => v-b[i]))
const ground = ([x,y,z]) => y-scene.height(x,z)

// Keep the solid samples separate from thin props so a shaft can't
// count as its own hand, or a fishing line as a foot on the bank.
function sample(pose, detail) {
  const site = people.find(p => p.pose === pose && p.h > 40)
  const points = [], lines = []
  let seed = 17
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const point = (_, p) => points.push(p)
  const line = (_, a, b) => lines.push({a, b, size: length(a,b)})
  walkers({ ...scene, ...geometry(point,rand,detail), point, line }, [site])
  return { ...site, points, lines, longest: lines.reduce((a,b) => a.size>b.size ? a : b) }
}

test('bowed ribs share a plane perpendicular to the inclined shaft, with sag only between ribs', () => {
  const tip = [.04,1.02,.05]
  const { cloth, axis } = parasol([-.14,.65,.12],tip,.13,.09,10)
  const depth = p => p.reduce((d,x,i) => d+(tip[i]-x)*axis[i],0)
  for (let i=0; i<10; i++) {
    const a = i*Math.PI/5
    assert.deepEqual(cloth(0,a),tip)
    const rim = cloth(1,a)
    assert.ok(Math.abs(depth(rim)-.09)<1e-8)
    assert.ok(Math.abs(length(rim,tip)-Math.hypot(.13,.09))<1e-8)
    assert.ok(depth(cloth(.5,a)) < .045)
    assert.ok(depth(cloth(.5,a+Math.PI/10)) > depth(cloth(.5,a)))
  }
})

// Look for two different bodies occupying the same 2-unit cube. Each
// pair uses its own world-space point set, including the sides in shadow.
function overlaps(a,b) {
  const cell = p => p.map(x => Math.floor(x/2)).join(',')
  const occupied = new Set(a.points.map(cell))
  return b.points.filter(p => occupied.has(cell(p)))
}

for (const detail of [1,2.4]) {
  test('the promenade has a clear face, rear bustle, planted cane and a continuous lead at ' + detail, () => {
    const lady = sample('parasol',detail), man = sample('gentleman',detail)
    const monkey = sample('monkey',detail)
    assert.equal(overlaps(man,lady).length,0)
    const pole = lady.longest
    assert.ok(pole.b[0]-pole.a[0]>.18*lady.h && pole.b[1]-pole.a[1]>.36*lady.h)
    const grip = pole.a.map((x,i) => x+.07*(pole.b[i]-x))
    assert.ok(lady.points.some(p => length(p,grip)<.023*lady.h))
    const lead = monkey.lines.filter(l => l.b[1] > monkey.floor+monkey.h)
    assert.ok(lead.length>10 && lady.points.some(p => length(p,lead.at(-1).b)<.024*lady.h))
    const local = lady.points.map(([x,y,z]) =>
      [(x-lady.x)/lady.h,(y-lady.floor)/lady.h,(z-lady.z)/lady.h])
    const back = (lo,hi) => Math.max(...local.filter(([,y]) => y>lo && y<hi).map(([x]) => x))
    assert.ok(back(.43,.46)-back(.54,.56)>.10)
    assert.ok(local.some(([x,y,z]) => x<-.104 && y>.79 && y<.81 && Math.abs(z)<.011))
    // Between hat and canopy the only support should be the slender pole.
    assert.ok(!local.some(([x,y,z]) => x<0 && y>.899 && y<.928 && Math.abs(z)<.048))
    assert.ok(ground(man.longest.a)<1 && man.points.some(p => length(p,man.longest.b)<8))
    for (const {points,z,h} of [lady,man]) {
      for (const side of [-1,1]) assert.ok(points.some(p => ground(p)<1 && (p[2]-z)*side>.02*h))
    }
  })

  test('linked hands, waterline and separate seats on the grass at ' + detail, () => {
    const mother = sample('sunshade',detail), girl = sample('child',detail)
    const hands = overlaps(mother,girl)
    assert.ok(hands.length>0 && hands.every(([,y]) => y>girl.floor+.76*girl.h))
    const angler = sample('angler',detail)
    const [x,y,z] = angler.longest.b
    assert.ok(scene.height(x,z)===0 && y<1)
    assert.ok(angler.points.some(p => ground(p)<1 && p[1]>2))
    const group = ['sit','seatedDress','sniff','recline'].map(pose => sample(pose,detail))
    for (const [i,guest] of group.entries()) {
      assert.ok(guest.points.some(p => ground(p)<1))
      for (const other of group.slice(i+1)) {
        assert.equal(overlaps(guest,other).length,0,guest.pose+' and '+other.pose)
      }
    }
  })
}

test('the rebuilt figures cast toward the right on the existing sloped lawn in both tiers', () => {
  const [lx,lz] = lightSlope.garden
  for (const detail of [1,2.4]) {
    const sitter = sample('sunshade',detail)
    const body = { id: 8, buffers: { origin: new Float32Array(sitter.points.flat()) } }
    // Aim one patch at the projected torso and one at the same distance
    // toward the sun. Iterate the height of each receiver on the real hill.
    const patches = []
    for (const side of [-1,1]) {
      let y = sitter.floor
      for (let i=0; i<6; i++) {
        const dy = (sitter.floor+.55*sitter.h-y)*side
        y = scene.height(sitter.x-lx*dy,sitter.z-lz*dy)
      }
      const dy = (sitter.floor+.55*sitter.h-y)*side
      for (let i=-9; i<=9; i+=3) {
        for (let j=-9; j<=9; j+=3) {
          const x = sitter.x-lx*dy+i, z = sitter.z-lz*dy+j
          patches.push(x,scene.height(x,z),z)
        }
      }
    }
    const ink = new Uint8Array(patches.length/3*4).fill(180)
    const lawn = { id: 3, buffers: { origin: new Float32Array(patches), ink } }
    bakeShadows([body,lawn],'garden',detail)
    assert.ok(ink.subarray(0,ink.length/2).every(v => v===180))
    let cool = 0
    for (let i=ink.length/2; i<ink.length; i+=4) {
      if (ink[i]<ink[i+2] && ink[i+2]<180) cool++
    }
    assert.ok(cool>30, 'missing shadow under the red parasol at spacing '+detail)
  }
})
