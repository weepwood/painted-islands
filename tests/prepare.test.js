import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate } from '../src/generate.js'
import { prepareBuffers } from '../src/prepare.js'
import { Stage } from '../src/stage.js'
import { works } from '../src/paint.js'

function replace(t, name, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name)
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, name, previous)
    else delete globalThis[name]
  })
  globalThis[name] = value
}

function pixels() {
  const rgba = new Uint8ClampedArray(16 * 12 * 4)
  for (let k = 0; k < rgba.length; k += 4) rgba.set([k % 255, 47, 160, k % 7 ? 255 : 0], k)
  return { kind: 'flat', map: { rgba, w: 16, h: 12, aspect: 4 / 3 } }
}

function compare(result, expected) {
  assert.deepEqual(result.pieces, expected.pieces)
  assert.equal(result.width, expected.width)
  assert.equal(result.height, expected.height)
  assert.ok(result.directionsMs >= 0 && result.geometryMs >= 0)
}

test('the worker entry transfers every trimmed layer buffer, without cloning functions or retaining capacity', async t => {
  let result
  replace(t, 'self', {
    postMessage(data, transfer) {
      const views = data.pieces.flatMap(piece => Object.values(piece.buffers))
      assert.deepEqual(transfer, views.map(view => view.buffer))
      assert.ok(views.every(view => view.byteLength === view.buffer.byteLength))
      result = structuredClone(data, { transfer })
      assert.ok(views.every(view => view.byteLength === 0))
    },
  })
  await import('../src/generate.worker.js')
  for (const kind of ['flat', 'import']) {
    const job = { ...pixels(), kind, budget: { detail: 3, sides: 80, backs: 160 } }
    self.onmessage({ data: structuredClone(job) })
    compare(result, generate(job))
    for (const { buffers } of result.pieces) {
      assert.ok(buffers.origin instanceof Float32Array && buffers.ink instanceof Uint8Array)
      assert.ok(buffers.stroke instanceof Float32Array)
      if (kind === 'import') assert.ok(buffers.fibre instanceof Int8Array)
    }
  }
})

for (const failure of ['missing', 'construction', 'postMessage', 'error', 'messageerror']) {
  test('worker failure uses the same generator and reacquires only detached pixels: ' + failure, async t => {
    const read = t.mock.fn(pixels)
    const terminate = t.mock.fn()
    const generated = t.mock.fn()
    replace(t, 'Worker', failure === 'missing' ? undefined : class {
      constructor() {
        if (failure === 'construction') throw new Error('blocked')
      }
      terminate = terminate
      postMessage(job, transfer) {
        if (failure === 'postMessage') throw new Error('cannot clone')
        structuredClone(job, { transfer })
        queueMicrotask(() => this['on' + failure]({ preventDefault() {} }))
      }
    })
    const result = await prepareBuffers(read, undefined, { mark() {}, generated })
    compare(result, generate(pixels()))
    const posted = failure === 'error' || failure === 'messageerror'
    assert.equal(read.mock.callCount(), posted ? 2 : 1)
    assert.equal(terminate.mock.callCount(), posted || failure === 'postMessage' ? 1 : 0)
    assert.equal(generated.mock.calls[0].arguments[0], failure === 'missing' ? 'main' : 'fallback')
  })
}

test('superseded decodes and late worker replies cannot commit, retry or evict the third scene', async t => {
  const first = Promise.withResolvers()
  let reads = 0
  replace(t, 'Image', class {
    width = 16
    height = 12
    decode() { return this.src.includes('starry-night.jpg') ? first.promise : Promise.resolve() }
  })
  replace(t, 'document', {
    createElement: () => ({
      getContext() { return this },
      drawImage() {},
      getImageData() {
        reads++
        return { data: pixels().map.rgba }
      },
    }),
  })
  const jobs = []
  replace(t, 'Worker', class {
    postMessage(job, transfer) {
      this.input = structuredClone(job, { transfer })
      this.detached = job.map.rgba.byteLength === 0
      this.reply = this.onmessage
      jobs.push(this)
    }
    terminate = t.mock.fn()
  })
  const stage = Object.assign(Object.create(Stage.prototype), { samples: 19, cache: new Map() })
  const a = new AbortController(), b = new AbortController()
  const early = stage.prepare(works[0], true, { signal: a.signal, beforeSample: assert.fail })
  a.abort()
  await assert.rejects(early, { name: 'AbortError' })

  const stale = stage.prepare(works[1], true, { signal: b.signal })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(jobs.length, 1)
  b.abort()
  await assert.rejects(stale, { name: 'AbortError' })
  assert.equal(jobs[0].terminate.mock.callCount(), 1)

  const latest = stage.prepare(works[2], true)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(jobs.length, 2)
  assert.ok(jobs.every(job => job.detached))
  const result = generate(jobs[1].input)
  const request = jobs[1].input.request
  jobs[1].onmessage({ data: { ...result, request } })
  const scene = await latest
  assert.equal(scene.work, works[2])
  assert.equal(scene.pieces[0].geometry.attributes.origin.array, result.pieces[0].buffers.origin)
  assert.equal(jobs[1].terminate.mock.callCount(), 0)
  assert.equal(jobs[1].onmessage, null)
  jobs[0].reply({ data: { ...generate(jobs[0].input), request: jobs[0].input.request } })
  first.reject(new Error('late decode error'))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(reads, 2)
  assert.deepEqual([...stage.cache.keys()], ['beacon-true'])
  assert.equal(await stage.prepare(works[2], true), scene)
  await assert.rejects(stage.prepare(works[2], true, { signal: a.signal }), { name: 'AbortError' })
  assert.equal(jobs.length, 2)
  // Reuse the successful worker. An out-of-order duplicate from the last
  // generation cannot satisfy its new request, even on the same channel.
  const next = stage.prepare(works[3], true)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(jobs[2], jobs[1])
  assert.notEqual(jobs[2].input.request, request)
  jobs[2].onmessage({ data: { ...result, request } })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(stage.cache.has('river-true'), false)
  jobs[2].onmessage({ data: { ...generate(jobs[2].input), request: jobs[2].input.request } })
  assert.equal((await next).work, works[3])
  // Abort while using the warm worker. The channel must be retired.
  const last = new AbortController()
  const pending = stage.prepare(works[1], true, { signal: last.signal })
  await new Promise(resolve => setImmediate(resolve))
  last.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(jobs[3], jobs[1])
  assert.equal(jobs[3].terminate.mock.callCount(), 1)
  stage.releaseUnused(0)
})
