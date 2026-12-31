// Vite dev serves the module graph directly. Production and file: builds
// replace just this factory to share chunks or embed the worker respectively.
export function createWorker() {
  return new Worker(new URL('./generate.worker.js', import.meta.url), { type: 'module' })
}
