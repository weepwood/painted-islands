import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowHintPaint, artworkImage, decodeImage, loadingHint, staticPainting } from '../src/loading.js'
import { sceneProfile } from '../src/profile.js'
import { works } from '../src/paint.js'
import { Stage } from '../src/stage.js'

function images(t, broken) {
  const previous = globalThis.Image
  t.after(() => {
    if (previous) globalThis.Image = previous
    else delete globalThis.Image
  })
  const requests = []
  globalThis.Image = class {
    set src(url) {
      this.url = url
      requests.push(url)
      queueMicrotask(() => broken(url) ? this.onerror?.() : this.onload?.())
    }
    async decode() {
      if (broken(this.url)) throw new Error('decode failed')
    }
  }
  return requests
}

test('a missing mask fails before sampling, leaves no cache entry and can be requested again', async t => {
  let offline = true
  const requests = images(t, url => offline && url.includes('starry-layers.png'))
  const stage = Object.assign(Object.create(Stage.prototype), { samples: 724, cache: new Map() })
  const beforeSample = t.mock.fn(() => { throw new Error('decoded all three images') })
  await assert.rejects(stage.prepare(works[0], false, { beforeSample }), /分层遮罩/)
  assert.equal(beforeSample.mock.callCount(), 0)
  assert.equal(stage.cache.size, 0)
  offline = false
  await assert.rejects(stage.prepare(works[0], false, { beforeSample, retry: true }), /decoded all three/)
  assert.equal(beforeSample.mock.callCount(), 1)
  assert.equal(requests.length, 6)
  assert.ok(requests.slice(3).every(url => /\?retry=\d+$/.test(url)))
  await staticPainting(works[0])
  assert.equal(requests.at(-1), './artworks/starry-night.jpg')
})

test('damaged originals have independent copies for both static navigation and the gallery', async t => {
  const requests = images(t, url => url.startsWith('./artworks/'))
  for (const work of works) {
    await assert.rejects(decodeImage('./artworks/' + work.file + '.jpg', '原画'), /原画无法加载/)
    const still = await staticPainting(work)
    const preview = artworkImage(work)
    await Promise.resolve()
    assert.equal(still.url, './fallback/' + work.id + '.jpg')
    assert.equal(preview.url, still.url)
    assert.equal(preview.loading, 'lazy')
  }
  assert.equal(requests.length, works.length * 5)
})

test('a broken backup stops cleanly and local and portable URLs never get a retry query', async t => {
  const requests = images(t, () => true)
  await assert.rejects(staticPainting(works[1]), /静态原画/)
  await assert.rejects(staticPainting({ id: 'local-4', url: 'blob:copy' }), /静态原画/)
  await assert.rejects(decodeImage('data:image/png;base64,AA==', '分层遮罩', true), /分层遮罩/)
  await assert.rejects(decodeImage('blob:copy', '原画', true), /原画/)
  assert.deepEqual(requests, [
    './artworks/sunday-la-grande-jatte.jpg', './fallback/garden.jpg',
    'blob:copy', 'data:image/png;base64,AA==', 'blob:copy',
  ])
})

test('cache hits skip both the wait hint and the sampling yield', async () => {
  const scene = { count: 123 }
  const stage = Object.assign(Object.create(Stage.prototype), { cache: new Map([['starry-false', scene]]) })
  const profile = {
    prepared(result, cached) {
      assert.equal(result, scene)
      assert.ok(cached)
    },
  }
  const result = await stage.prepare(works[0], false, { profile, onLoad: assert.fail, beforeSample: assert.fail })
  assert.equal(result, scene)
})

test('a throttled animation frame cannot indefinitely hold up the sampler', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  globalThis.requestAnimationFrame = () => 42
  globalThis.cancelAnimationFrame = t.mock.fn()
  t.after(() => {
    delete globalThis.requestAnimationFrame
    delete globalThis.cancelAnimationFrame
  })
  const yielded = allowHintPaint()
  t.mock.timers.tick(100)
  await yielded
  assert.deepEqual(cancelAnimationFrame.mock.calls[0].arguments, [42])
})

for (const reduced of [false, true]) {
  test('loading hints delay reveal and clear without stale timers, reduced=' + reduced, t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    let now = 0
    t.mock.method(performance, 'now', () => now)
    const animations = []
    const element = {
      hidden: true,
      animate(frames, timing) {
        const animation = { timing, finish() { this.visible = true }, cancel() { this.cancelled = true } }
        animations.push(animation)
        return animation
      },
    }
    const hint = loadingHint(element, reduced)
    hint.show('A', '读取画作')
    if (reduced) assert.equal(animations[0].timing.easing, 'steps(1, end)')
    else assert.equal(animations[0].timing.delay, 160)
    now = 100
    hint.finish()
    assert.ok(element.hidden && animations[0].cancelled)
    hint.show('B', '读取画作')
    now = 300
    hint.show('B', '塑造浮岛')
    assert.ok(animations[1].visible)
    hint.finish()
    assert.equal(element.hidden, false)
    hint.show('C', '展开原画')
    t.mock.timers.tick(1000)
    assert.equal(element.textContent, 'C · 展开原画')
    assert.equal(animations.length, 2)
    hint.finish()
    t.mock.timers.tick(320)
    assert.ok(element.hidden && animations[1].cancelled)
  })
}

test('profiling reports the first submission and restores WebGL, including on failure', t => {
  const info = t.mock.method(console, 'info', () => {})
  const gl = Object.create({ bufferData: t.mock.fn() })
  const renderer = { getContext: () => gl }
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const profile = sceneProfile({ id: 'starry' }, false, 724)
  for (const phase of ['decodeMs', 'yieldMs', 'readMs']) {
    now += 10
    profile.mark(phase)
  }
  now += 100
  profile.generated('worker', { directionsMs: 30, geometryMs: 65 })
  now += 3
  profile.mark('assembleMs')
  now += 2
  profile.mark('materialsMs')
  profile.prepared({ count: 1000 }, false)
  profile.draw(renderer, () => gl.bufferData(1, new Float32Array(32), 2))
  const result = JSON.parse(info.mock.calls[0].arguments[1])
  assert.equal(result.work, 'starry')
  assert.equal(result.pipeline, 'worker')
  assert.equal(result.dispatchMs, 5)
  assert.equal(result.sampleMs, 40)
  assert.equal(result.assembleMs, 3)
  assert.equal(result.materialsMs, 2)
  assert.equal(result.prepareMs, 135)
  assert.equal(result.uploadBytes, 128)
  assert.equal(result.uploads, 1)
  assert.equal(gl.bufferData.mock.callCount(), 1)
  assert.ok(result.submittedMs >= result.prepareMs && result.drawMs >= result.uploadMs)
  assert.equal(Object.hasOwn(gl, 'bufferData'), false)
  assert.throws(() => profile.draw(renderer, () => { throw Error('lost') }), /lost/)
  assert.equal(Object.hasOwn(gl, 'bufferData'), false)
  assert.equal(info.mock.callCount(), 1)
})
