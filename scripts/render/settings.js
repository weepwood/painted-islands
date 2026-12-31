import { orbitPeriod } from '../../src/starry/model.js'

// name, yaw, additional pitch, zoom. Also used to compare historical builds.
export const depthViews = [
  ['front', 0, 0, 1],
  ['left', -Math.PI / 6, 0, 1],
  ['right', Math.PI / 6, 0, 1],
  ['above', 0, 0.46, 1],
  ['island', -0.5, 0.24, 0.73],
]

export function settings(mode) {
  const orbit = mode === 'orbit'
  const fps = orbit ? 30 : 24
  const duration = orbit ? orbitPeriod : 32
  return {
    depth: mode === 'depth',
    orbit,
    movie: orbit || mode === 'movie',
    fps,
    duration,
    frameCount: fps * duration,
    filename: orbit ? 'Starry-Night-360.mp4' : 'Painted-Islands.mp4',
  }
}
