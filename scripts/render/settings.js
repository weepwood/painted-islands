import { orbitPeriod } from '../../src/starry/model.js'

export function settings(mode) {
  const orbit = mode === 'orbit'
  const fps = orbit ? 30 : 24
  const duration = orbit ? orbitPeriod : 32
  return {
    orbit,
    movie: orbit || mode === 'movie',
    fps,
    duration,
    frameCount: fps * duration,
    filename: orbit ? 'Starry-Night-360.mp4' : 'Painted-Islands.mp4',
  }
}
