import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Stage, atmosphereBudget } from '../src/stage.js'
import { works, themeFor } from '../src/paint.js'
import { durations } from '../src/motion/timeline.js'

test('each built-in work has a readable atmosphere theme and style', () => {
  assert.deepEqual(works.map((work) => work.atmosphere), [0, 1, 2, 3])
  for (const work of works) {
    const theme = themeFor(work)
    for (const key of ['accentRgb', 'inkRgb', 'panelRgb', 'fogRgb']) {
      const channels = theme[key].split(',').map(Number)
      assert.equal(channels.length, 3)
      assert.ok(channels.every((channel) => channel >= 0 && channel <= 255))
    }
  }
})

test('foreground atmosphere stays within the desktop and touch budgets', () => {
  assert.deepEqual(atmosphereBudget, { desktop: 96, touch: 42 })
  assert.ok(atmosphereBudget.touch < atmosphereBudget.desktop)
})

test('the four transition families use the accelerated stage timings', () => {
  assert.deepEqual(durations, [2.15, 2.3, 1.15, 2.1])
  assert.ok(durations.every((seconds) => seconds > 1 && seconds < 2.5))
})

test('camera interaction immediately yields idle drift', () => {
  const stage = Object.assign(Object.create(Stage.prototype), { motionIdle: 4, dirty: false })
  stage.noteInteraction()
  assert.equal(stage.motionIdle, 0)
  assert.equal(stage.dirty, true)
})
