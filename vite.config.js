import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/work/**', '**/outputs/**'] } },
  // Emit the worker in the same Rollup graph as the main-thread fallback.
  // Both entries can then import the same generators and Three math code.
  plugins: [{
    name: 'shared-geometry-worker',
    apply: 'build',
    enforce: 'pre',
    // The sky curves need only math. Importing through Three's renderer
    // entry would pull the WebGL implementation into the shared chunk too.
    resolveId(source, importer) {
      if (source === 'three' && importer === resolve('src/starry/currents.js'))
        return fileURLToPath(new URL('./three.core.js', import.meta.resolve('three')))
    },
    load(id) {
      if (id !== resolve('src/create-worker.js')) return
      const ref = this.emitFile({ type: 'chunk', id: resolve('src/generate.worker.js') })
      return `export function createWorker() {
        return new Worker(import.meta.ROLLUP_FILE_URL_${ref}, { type: 'module' })
      }`
    },
  }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three.core.js')) return 'core'
        },
      },
    },
  },
})
