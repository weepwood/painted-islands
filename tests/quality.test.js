import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HalfFloatType } from 'three'
import { FrameHealth, pixelRatio, readQuality, requestedTier, saveQuality } from '../src/quality.js'
import { canRenderHalfFloat } from '../src/stage.js'

test('auto considers constrained touch devices, while manual choices ignore timing hints', () => {
  const small = { deviceMemory: 4, hardwareConcurrency: 8 }
  assert.equal(requestedTier('auto', true, small, false), 'low')
  assert.equal(requestedTier('auto', true, { hardwareConcurrency: 2 }, false), 'low')
  assert.equal(requestedTier('auto', false, small, false), 'high')
  assert.equal(requestedTier('auto', true, {}, false), 'high')
  assert.equal(requestedTier('auto', false, {}, true), 'low')
  assert.equal(requestedTier('high', true, small, true), 'high')
  assert.equal(requestedTier('low', false, {}, false), 'low')
})

test('the gallery remembers preferences, honors URL overrides and tolerates blocked file storage', t => {
  for (const key of ['location', 'history', 'localStorage']) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key)
    t.after(() => before ? Object.defineProperty(globalThis, key, before) : delete globalThis[key])
  }
  const page = new URL('file:///islands.html?profile=1&quality=auto#gallery')
  globalThis.location = page
  globalThis.history = { replaceState(_, __, href) { page.href = href } }
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) },
  })
  assert.equal(readQuality(page), 'auto')
  saveQuality('low')
  assert.equal(page.href, 'file:///islands.html?profile=1&quality=low#gallery')
  assert.equal(readQuality({ search: '' }), 'low')
  assert.equal(readQuality({ search: '?quality=bad' }), 'low')
  assert.equal(readQuality({ search: '?quality=high' }), 'high')
  assert.equal(readQuality({ search: '?quality=auto' }), 'auto')
  Object.defineProperty(globalThis, 'localStorage', { get() { throw Error('blocked') } })
  page.search = '?profile=1'
  assert.equal(readQuality(page), 'auto')
  saveQuality('high')
  assert.equal(readQuality(page), 'high')
  globalThis.history.replaceState = () => { throw Error('blocked') }
  assert.doesNotThrow(() => saveQuality('auto'))
})

test('both raster caps apply independently of CSS aspect and input type', () => {
  assert.equal(pixelRatio('low', 390, 844, 3), 1)
  assert.equal(pixelRatio('high', 390, 844, 3), 2)
  assert.equal(pixelRatio('low', 800, 800, .75), .75)
  for (const [tier, area] of [['high', 3100000], ['low', 720000]]) {
    const dpr = pixelRatio(tier, 3840, 2160, 3)
    assert.ok(Math.abs(3840 * 2160 * dpr ** 2 - area) < .001)
  }
})

test('slow cold compilation needs confirmation, isolated hitches and interrupted windows do not count', () => {
  const health = new FrameHealth()
  health.firstDraw(310)
  let now = 0
  const tick = dt => health.sample(now += dt, true)
  for (let i = 0; i < 100; i++) assert.equal(tick(i % 20 ? 33.4 : 500), false)
  health.sample(now, false)
  for (let i = 0; i <= 23; i++) assert.equal(tick(50), false)
  health.sample(now, false)
  assert.equal(tick(60000), false)
  for (let i = 0; i < 23; i++) assert.equal(tick(50), false)
  assert.equal(tick(50), true)
  for (let i = 0; i < 300; i++) assert.equal(tick(16), false)
  assert.equal(health.slow, true)
})

test('sustained stalls trip two bad windows or the severe-stall shortcut just once', () => {
  for (const [first, interval, frames] of [[100, 50, 48], [150, 50, 24], [100, 100, 8], [200, 100, 4]]) {
    const health = new FrameHealth()
    health.firstDraw(first)
    health.firstDraw(500)
    for (let i = 0; i <= frames; i++) assert.equal(health.sample(i * interval, true), i === frames)
    assert.equal(health.sample(1e5, true), false)
  }
})

test('half float needs a renderable framebuffer, restores the binding and disposes every probe', () => {
  for (const mode of ['ok', 'half-only', 'missing', 'exception', 'incomplete', 'clear-error']) {
    let bound = 'screen', disposed = 0
    const gl = {
      getExtension(name) { return mode !== 'missing' && (mode !== 'half-only' || name.endsWith('half_float')) },
      FRAMEBUFFER_COMPLETE: 1, checkFramebufferStatus: () => mode === 'incomplete' ? 0 : 1,
      NO_ERROR: 0, getError: () => mode === 'clear-error' ? 1286 : 0,
    }
    const renderer = {
      getContext: () => gl,
      getRenderTarget: () => bound,
      setRenderTarget(target) {
        bound = target
        if (bound === 'screen') return
        assert.equal(target.texture.type, HalfFloatType)
        target.addEventListener('dispose', () => disposed++)
        if (mode === 'exception') throw Error('allocation')
      },
      clear() {},
    }
    assert.equal(canRenderHalfFloat(renderer), ['ok', 'half-only'].includes(mode))
    assert.equal(bound, 'screen')
    assert.equal(disposed, mode === 'missing' ? 0 : 1)
  }
})

test('healthy intervals clear a bad window and a 30 Hz screen stays high', () => {
  const health = new FrameHealth()
  let now = 0
  health.sample(now, true)
  for (let window = 0; window < 12; window++) {
    for (let i = 0; i < 24; i++) {
      const ms = window % 2 === 0 && i % 4 === 0 ? 50 : 1000 / 30
      assert.equal(health.sample(now += ms, true), false)
    }
  }
  assert.equal(health.slow, false)
})
