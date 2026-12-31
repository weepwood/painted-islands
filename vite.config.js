import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/work/**', '**/outputs/**'] } },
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
