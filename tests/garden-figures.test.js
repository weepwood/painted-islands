import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bakeShadows, lightSlope } from '../src/lighting.js'
import { works } from '../src/paint.js'
import { atlas } from '../src/worlds/atlas.js'
import { grove, tree, flotilla } from '../src/worlds/garden.js'
import { lawn, seine } from '../src/worlds/garden-light.js'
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
  const site = people.find(p => p.pose === pose && (pose !== 'sit' || p.z > 300))
  const points = [], lines = []
  let seed = 17
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const point = (_, p) => points.push(p)
  const line = (_, a, b) => lines.push({a, b, size: length(a,b)})
  walkers({ ...scene, ...geometry(point,rand,detail), point, line }, [site])
  const longest = lines.length ? lines.reduce((a,b) => a.size>b.size ? a : b) : null
  return { ...site, points, lines, longest }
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

// Look for two different bodies occupying the same sub-brush cell. Each
// pair uses its own world-space point set, including the sides in shadow.
function overlaps(a,b) {
  const width = 2/Math.max(art.scale(a.z,a.floor),art.scale(b.z,b.floor))
  const cell = p => p.map(x => Math.floor(x/width)).join(',')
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
    const local = profile(lady).map(({u,v,w})=>[u,v,w])
    const back = (lo,hi) => Math.max(...local.filter(([,y]) => y>lo && y<hi).map(([x]) => x))
    assert.ok(back(.43,.46)-back(.54,.56)>.10)
    assert.ok(local.some(([x,y,z]) => x<-.104 && y>.79 && y<.81 && Math.abs(z)<.011))
    // Between hat and canopy the only support should be the slender pole.
    assert.ok(!local.some(([x,y,z]) => x<0 && y>.899 && y<.928 && Math.abs(z)<.048))
    assert.ok(ground(man.longest.a)<1 && man.points.some(p => length(p,man.longest.b)<.026*man.h))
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

// Undo the sitter's turn, retaining actual elevation above the uneven ground.
function profile({ points, turn, facing, h, x, z }) {
  const c = Math.cos(turn), s = Math.sin(turn)
  return points.map(p => {
    const u = -facing*(p[0]-x)/h, w = (p[2]-z)/h
    return { u: c*u-s*w, w: s*u+c*w, v: ground(p)/h }
  })
}

for (const detail of [1,1.62,2.4]) {
  test('three animals have four supported feet and independent silhouettes at ' + detail, () => {
    const dark = sample('sniff',detail), small = sample('dog',detail), monkey = sample('monkey',detail)
    for (const pet of [dark,small,monkey]) {
      const points = profile(pet)
      assert.ok(points.every(p => p.v>=0))
      for (const side of [-1,1]) {
        for (const end of [-1,1]) {
          const contact = points.filter(p => p.u*end>.035 && p.w*side>.06 && p.v<.016)
          assert.ok(contact.length>=2, [pet.pose,side,end])
        }
      }
    }
    // Neither a lifted head nor a low tail may masquerade as a paw.
    assert.equal(dark.lines.length+small.lines.length,0)
    const p = profile(dark)
    const nose = p.filter(q => q.u<-.46)
    assert.ok(nose.length && Math.min(...nose.map(q => q.v))<.05)
    assert.ok(p.some(q => q.u>.48 && q.v>.89))
    assert.ok(!p.some(q => q.u>-.02 && q.u<.09 && q.v<.24), 'belly meets grass')
    assert.ok(profile(small).some(q => q.u<-.53 && q.v>.75))
    const x = dark.points.map(q => art.U(q[0],q[2],q[1]))
    const y = dark.points.map(q => art.V(q[1],q[2]))
    assert.ok(Math.min(...x)>37 && Math.min(...x)<38 && Math.max(...x)<50)
    assert.ok(Math.min(...y)<67 && Math.max(...y)>86)
    // Trace the slack cord, excluding it from the four contact tests.
    assert.ok(monkey.points.some(q => length(q,monkey.lines[0].a)<.07*monkey.h))
    for (let i=1; i<monkey.lines.length; i++) {
      assert.deepEqual(monkey.lines[i-1].b,monkey.lines[i].a)
    }
    assert.equal(overlaps(monkey,sample('gentleman',detail)).length,0)
  })

  test('crowns have height, a broad footprint and room for visitors at ' + detail, () => {
    let seed = 17
    const rand = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
    const man = people.find(p=>p.pose==='gentleman')
    const spans = []
    for (const plan of grove) {
      const [u,row] = plan
      const {x,z,floor} = scene.groundPoint(u,row)
      const points = []
      const point = (layer,p) => { if (layer===7) points.push(p) }
      tree({ ...scene, ...geometry(point,rand,detail), point },plan)
      const axis = i => points.map(p => p[i])
      const span = i => Math.max(...axis(i))-Math.min(...axis(i))
      const height = Math.max(...axis(1))-floor
      assert.ok(height>man.h*4 && height<man.h*5.1, u)
      assert.ok(span(2)>span(0)*.68 && span(0)>man.h*1.4)
      assert.ok(points.some(p=>ground(p)<2 && Math.hypot(p[0]-x,p[2]-z)<15))
      const branches = points.filter(p=>Math.hypot(p[0]-x,p[2]-z)>plan[5]*3.5)
      const low = Math.max(...branches.map(p=>art.V(p[1],p[2])))
      assert.ok(low<row-8 && low>row-39, [u,low])
      spans.push(height)
    }
    assert.ok(Math.max(...spans)/Math.min(...spans)<1.22)
  })
}

test('the hill sets depth independently of adult stature, pose and age', () => {
  const site = name => people.find(p=>p.pose===name)
  const woman = site('parasol'), man = site('gentleman'), girl = site('child')
  const crown = { walk: .973, dress: .973, parasol: .869, gentleman: .942,
    sunshade: .83, angler: .98, child: .943, sit: .952, seatedDress: .952,
    recline: .930, picnic: .736 }
  const posture = { sit: .56, seatedDress: .59, recline: .352, picnic: .44 }
  for (const {pose,h} of people) {
    if (!crown[pose]) continue
    const stature = h*crown[pose]/(posture[pose] || 1)
    if (pose==='child') assert.ok(stature>19 && stature<23)
    else assert.ok(stature>42 && stature<47, [pose,stature])
  }
  assert.ok(woman.z>man.z+.21*woman.h && man.z>girl.z && girl.z>site('walk').z)
  assert.ok(site('sniff').z>site('seatedDress').z)
  const [u,v,hull,,,sail] = flotilla[0]
  const z = scene.waterZ(v)
  const length = hull*art.scale(z,0)
  assert.ok(length>30 && length<36 && sail/hull>1.2)
  assert.ok(v>27 && v<29 && scene.height(art.X(u,z),z)===0)
  assert.ok(Math.abs(art.V(sail,z)-18)<1)
})

test('default garden silhouettes stay near the measured c6094e3 crop', () => {
  // Unoccluded brush centres, including hats and shoes. The two canopy
  // cutoffs are in local coordinates just above the hats.
  for (const [pose,u,top,bottom,hat=Infinity] of [
    ['parasol',85.45,16.84,89.93,.89], ['gentleman',78.95,10.71,82.17],
    ['sunshade',49.65,18.79,58.18,.85], ['child',44.5,41.41,58.28],
    ['angler',9.2,31.46,59.99], ['sit',22.75,53.18,80.86],
    ['seatedDress',34.05,56.64,85.77], ['recline',22,73.74,92.97],
  ]) {
    const { points, floor, h, x, z } = sample(pose,1)
    const rows = points.filter(p => p[1] < floor+hat*h).map(p => art.V(p[1],p[2]))
    const first = Math.min(...rows), last = Math.max(...rows)
    assert.ok(Math.abs(art.U(x,z,floor)-u)<.5, pose)
    assert.ok(Math.abs(first-top)<2.5 && Math.abs(last-bottom)<1.5, [pose,first,last])
    assert.ok(Math.abs(last-first-(bottom-top))<2.3, pose)
  }
})

test('the shadow crosses the meadow diagonally and cools towards the foreground', () => {
  const grey = [118,118,118]
  const left = lawn(grey,17,70,0), right = lawn(grey,64,70,0)
  assert.ok(left[1]>left[2] && right[2]>right[0] && left[0]>right[0]+16)
  assert.ok(lawn(grey,64,96,0)[1]<right[1])
  const water = seine(grey,9,43,0)
  assert.ok(water[2]>water[1] && water[1]>water[0])
})

test('the black dog casts on the sloping lawn beside its paws in both tiers', () => {
  for (const detail of [1,2.4]) {
    const pet = sample('sniff',detail)
    const body = { id: 8, buffers: { origin: new Float32Array(pet.points.flat()) } }
    const ground = []
    for (const sign of [-1,1]) {
      for (let dx=4; dx<=7; dx+=.5) {
        for (let dz=-1; dz<=1; dz+=.5) {
          const x = pet.x+dx*sign, z = pet.z+dz-1.9*sign
          ground.push(x,scene.height(x,z),z)
        }
      }
    }
    const ink = new Uint8Array(ground.length/3*4).fill(155)
    bakeShadows([body,{ id: 3, buffers: { origin: new Float32Array(ground), ink } }],'garden',detail)
    const red = ink.filter((_,i)=>i%4===0)
    const half = red.length/2
    const mean = a => a.reduce((v,b)=>v+b,0)/a.length
    assert.ok(mean(red.slice(0,half))>mean(red.slice(half))+5)
  }
})
