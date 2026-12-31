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
    quality: mode === 'quality',
    orbit,
    movie: orbit || mode === 'movie',
    fps,
    duration,
    frameCount: fps * duration,
    filename: orbit ? 'Starry-Night-360.mp4' : 'Painted-Islands.mp4',
  }
}

// Keep this survey independent of the historical depth comparison above.
export const qualityViews = [
  ['front', 0], ['left', -45], ['right', 45], ['side', 90],
  ['reverse', -90], ['back', 180], ['above', 0, .57],
  ['island', -37, .42, .73], ['low', -18, -.63, .73],
]
export const qualityPairs = [[0, 1], [0, 3], [1, 0], [3, 3, true]]
export const qualityPhases = [0, .1, .3, .5, .7, .9, 1]
export const qualityName = (i, j, phase) => 'flow-' + i + '-' + j + '-' + Math.round(phase * 100)
