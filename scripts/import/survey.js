import { subjectFit } from '../../src/framing.js'
import { localArtwork } from '../../src/import/local.js'
import { fixture } from './fixtures.js'

export async function exampleFile(name) {
  const { w, h, rgba } = fixture(name)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0)
  const blob = await new Promise(resolve => canvas.toBlob(resolve))
  return new File([blob], name + '.png', { type: 'image/png' })
}

// Count only strokes with a corresponding original pixel. Never include
// inpainted surfaces, the distant dome or the reverse of a silhouette.
export function measureImport(scene) {
  const source = scene.pieces.filter(({ id }) => id >= 18 && id <= 20)
  const depths = new Float32Array(source.reduce((n, p) => n + p.geometry.instanceCount, 0))
  let count = 0
  for (const { geometry } of source) {
    const position = geometry.attributes.origin.array
    for (let i = 2; i < position.length; i += 3) depths[count++] = position[i]
  }
  depths.sort()
  const [far, mid, near] = [0.05, 0.5, 0.95].map(f => depths[Math.floor(f * count)])
  const scale = subjectFit(1600, 900, scene)
  return {
    count: scene.count, source: count,
    z: [far, mid, near].map(Math.round),
    span: Math.round(near - far),
    parallax30: Math.round(scale * 0.5 * (near - far)),
    geometryBytes: scene.pieces.reduce((total, { geometry }) =>
      total + Object.values(geometry.attributes).reduce((n, a) => n + a.array.byteLength, geometry.index.array.byteLength), 0),
  }
}

// A fresh key on every pass avoids measuring the scene cache. File
// selection and test image generation are outside the timed section.
export async function survey(stage, file, rounds = 3) {
  const report = {}
  for (const samples of [724, 540]) {
    stage.samples = samples
    const times = []
    for (let i = 0; i < rounds; i++) {
      const start = performance.now()
      const work = await localArtwork(file, 'local-' + file.name + samples + '-' + i)
      try {
        const decoded = performance.now()
        const scene = await stage.prepare(work, false)
        const end = performance.now()
        stage.setCurrent(scene)
        times.push([decoded - start, end - decoded, end - start].map(Math.round))
      } finally {
        URL.revokeObjectURL(work.url)
      }
    }
    const median = times.map(t => t[2]).sort((a, b) => a - b)[Math.floor(rounds / 2)]
    report[samples === 724 ? 'desktop' : 'touch'] = { ...measureImport(stage.current), times, median }
  }
  return report
}
