import { abortable } from './loading.js'
import { createWorker } from './create-worker.js'
import { generate } from './generate.js'

// Keep at most one warm generator for this gallery. A running job has
// exclusive ownership, so cancelling it can never terminate another job.
let idleWorker
let serial = 0

function dispatch(worker, job) {
  const request = ++serial
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      if (data.request === request) resolve(data)
    }
    worker.onerror = event => {
      event.preventDefault()
      reject(event.error)
    }
    worker.onmessageerror = reject
    const inputs = Object.values(job.map).filter(ArrayBuffer.isView).map(array => array.buffer)
    worker.postMessage({ ...job, request }, inputs)
  })
}

export async function prepareBuffers(readJob, signal, profile) {
  signal?.throwIfAborted()
  const job = readJob()
  profile?.mark('readMs')
  let result
  let pipeline = 'main'
  if (typeof Worker !== 'undefined') {
    let worker
    try {
      worker = idleWorker ?? createWorker()
      idleWorker = null
      result = await abortable(dispatch(worker, job), signal)
      signal?.throwIfAborted()
      pipeline = 'worker'
    } catch {
      signal?.throwIfAborted()
      pipeline = 'fallback'
    } finally {
      if (worker) {
        worker.onmessage = worker.onerror = worker.onmessageerror = null
        if (pipeline === 'worker' && !idleWorker) idleWorker = worker
        else worker.terminate()
      }
    }
  }
  // postMessage may already have detached the pixels. Decoded images are
  // still owned by the caller and can be sampled again without another fetch.
  result ??= generate(job.map.rgba.byteLength ? job : readJob())
  profile?.generated(pipeline, result)
  return result
}
