import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Scene, Vector2 } from 'three'
import { Flow, gridSize, flowBudget } from '../src/motion/flow.js'
import { advance, redirect, durations, reducedDuration, transitionFor, pulseAt } from '../src/motion/timeline.js'
import { Stage } from '../src/stage.js'
import { works } from '../src/paint.js'

test('all ordered painting pairs, imports and framed views have a reversible clock', () => {
  const gallery = [...works, { id: 'local-a' }, { id: 'local-b' }]
  for (const [i, work] of gallery.entries()) {
    for (const [j, other] of gallery.entries()) {
      for (const framed of [true, false]) {
        const family = transitionFor({ work }, { work: other, framed })
        assert.equal(family, framed ? 2 : other.night ? work.night ? 1 : 3 : 0)
        if (i === j && !framed) continue
        const from = { i, flat: false }
        const tr = { i: j, flat: framed, progress: .37, duration: durations[family] }
        Object.assign(tr, redirect(tr, from, i, false))
        assert.equal(tr.direction, -1)
        assert.equal(tr.pending, null)
        assert.equal(advance(tr, 0), .37)
        tr.progress = advance(tr, .1)
        assert.ok(tr.progress < .37)
        Object.assign(tr, redirect(tr, from, j, framed))
        assert.equal(tr.direction, 1)
        assert.ok(Math.abs(advance(tr, .1) - .37) < 1e-8)
        assert.equal(advance(tr, 10), 1)
        assert.ok(pulseAt(family, 0) === 0 && pulseAt(family, 1) < 1e-8)
      }
    }
  }
})

test('a third request takes the shorter path, and can itself be cancelled', () => {
  const from = { i: 2, flat: true }
  const tr = { i: 0, flat: false, duration: 2.15 }
  for (const progress of [0, .1, .49, .5, .79, 1]) {
    tr.progress = progress
    Object.assign(tr, redirect(tr, from, 4, true))
    assert.deepEqual(tr.pending, { i: 4, flat: true })
    assert.equal(advance(tr, .24), progress < .5 ? 0 : 1)
    Object.assign(tr, redirect(tr, from, 2, true))
    assert.equal(tr.pending, null)
    assert.equal(advance(tr, 3), 0)
  }
})

test('whole pairing tiles stay in bounds at both budgets and the reduced path omits flight', () => {
  for (const coarse of [true, false]) {
    const budget = coarse ? flowBudget.touch : flowBudget.desktop
    for (const [w, h] of [[390,844],[1280,800],[1,2000],[3200,5],[800,800]]) {
      const [x, y] = gridSize(w, h, budget)
      assert.ok(x * y <= budget && x * y > budget * .8)
      assert.equal(x % 8 + y % 8, 0)
      for (const [a,b] of [[4,1],[1,4]]) {
        const dest = new Set()
        for (let i = 0; i < 64; i++) dest.add(((i % 8) ^ a) + 8 * ((i >> 3) ^ b))
        assert.equal(dest.size, 64)
        assert.equal(Math.max(...dest), 63)
      }
    }
  }
  assert.ok(reducedDuration < .4)
  const quiet = new Flow(true, true)
  assert.equal(quiet.scene.children.length, 1)
  assert.equal(quiet.uniforms.still.value, 1)
  quiet.dispose()
})

function setup() {
  const target = () => ({ group: new Group(), work: {}, orbital: true })
  const root = new Group(), scene = new Scene()
  scene.add(root)
  const before = target(), after = target()
  const captures = [], uniforms = []
  let bound = 'screen'
  const stage = Object.assign(Object.create(Stage.prototype), {
    current: before, scene, root, cache: new Map(), paintPass: { scene },
    canvas: { width: 1200, height: 800 }, bloom: {}, lastTime: 3.2,
    angle: new Vector2(Math.PI, .27), aim: new Vector2(),
    pan: new Vector2(61, -43), targetPan: new Vector2(), zoom: 1.7,
    frame(...args) { uniforms.push(args) },
    renderer: {
      getRenderTarget() { return bound },
      setRenderTarget(target) { bound = target },
      render() { captures.push([bound, before.group.visible, after.group.visible]) },
    },
    composer: { render() { assert.equal(bound, 'screen') } },
  })
  root.add(before.group)
  stage.transition(after, 3)
  return { stage, before, after, captures, uniforms }
}

test('scrubbing reuses the same two endpoint renders, cancellation restores the departure camera', () => {
  const { stage, before, after, captures, uniforms } = setup()
  const { flow } = stage
  for (const t of [0, .75, .2, .75, 1, 0]) {
    stage.draw(7 + t, .05, t, pulseAt(3, t))
    assert.equal(flow.uniforms.phase.value, t)
    assert.equal(stage.paintPass.scene, flow.scene)
  }
  assert.deepEqual(captures, [[flow.targets[0], true, false], [flow.targets[1], false, true]])
  assert.deepEqual(uniforms, [[before, 3.2, 0, false], [after, 3.2, 0, true]])
  flow.resize(360, 840)
  assert.equal(flow.ready, false)
  stage.draw(9, .1, .4)
  assert.equal(captures.length, 4)
  let disposed = 0
  for (const t of flow.targets) t.addEventListener('dispose', () => disposed++)
  stage.setCurrent(before)
  assert.equal(disposed, 2)
  assert.equal(stage.paintPass.scene, stage.scene)
  assert.equal(after.group.parent, null)
  assert.deepEqual(stage.angle.toArray(), [Math.PI, .27])
  assert.deepEqual(stage.pan.toArray(), [61, -43])
  assert.equal(stage.zoom, 1.7)
  assert.ok(stage.cameraSettled && stage.canOrbit)
  stage.transition(after, 3)
  stage.setCurrent(after)
  assert.deepEqual(stage.angle.toArray(), [0,0])
  assert.equal(stage.zoom, 1)
  assert.ok(stage.cameraSettled && stage.canOrbit)
})

test('reduced motion freezes world time, bloom pulse and idle drift', () => {
  const { stage, before, uniforms } = setup()
  stage.setCurrent(before)
  stage.composer.render = () => {}
  stage.reducedMotion = true
  stage.draw(5, .1, 0, 1)
  stage.draw(30, .1, 0, 1)
  assert.equal(uniforms.length, 2)
  for (const [,time,idle] of uniforms) assert.deepEqual([time,idle], [0,0])
  assert.equal(stage.bloom.strength, .16)
})
