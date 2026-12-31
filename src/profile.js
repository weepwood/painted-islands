// All times are CPU wall-clock milliseconds. WebGL queues commands, so even
// bufferData returning doesn't imply the GPU has finished or presented them.
export function sceneProfile(work, flat, samples) {
  const start = performance.now()
  let last = start
  const values = { work: work.id, flat, samples, startMs: start }
  return {
    mark(name) {
      const now = performance.now()
      values[name] = now - last
      last = now
    },
    generated(pipeline, { directionsMs, geometryMs }) {
      const now = performance.now()
      const dispatchMs = Math.max(0, now - last - directionsMs - geometryMs)
      const sampleMs = values.readMs + directionsMs
      Object.assign(values, { pipeline, directionsMs, geometryMs, dispatchMs, sampleMs })
      last = now
    },
    prepared(scene, cached) {
      values.cached = cached
      values.count = scene.count
      values.prepareMs = performance.now() - start
    },
    draw(renderer, draw) {
      const gl = renderer.getContext()
      let uploadMs = 0, uploadBytes = 0, uploads = 0
      // Three uploads fresh geometry via bufferData on first use. Limit this
      // probe to this context and frame, and restore it even on a draw error.
      const descriptor = Object.getOwnPropertyDescriptor(gl, 'bufferData')
      const bufferData = gl.bufferData
      gl.bufferData = function (target, data, ...args) {
        const at = performance.now()
        const result = bufferData.call(this, target, data, ...args)
        uploadMs += performance.now() - at
        uploadBytes += data?.byteLength || 0
        uploads++
        return result
      }
      const at = performance.now()
      try {
        draw()
        const end = performance.now()
        Object.assign(values, { uploads, uploadBytes, uploadMs, drawMs: end - at, submittedMs: end - start })
      } finally {
        if (descriptor) Object.defineProperty(gl, 'bufferData', descriptor)
        else delete gl.bufferData
      }
      console.info('[Painted Islands]', JSON.stringify(values, (_, v) =>
        typeof v === 'number' ? Math.round(v * 100) / 100 : v))
    },
  }
}
