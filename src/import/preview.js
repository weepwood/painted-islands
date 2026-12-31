import { Vector2 } from 'three'
import { subjectFit, subjectFocus } from '../framing.js'

// Make small depth-tested swatches directly from the existing buffers.
// No readback from the live WebGL canvas or change to the viewer's pose.
export function localPreview(scene, angle) {
  const canvas = document.createElement('canvas')
  const width = canvas.width = 216, height = canvas.height = 180
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(width, height)
  const zBuffer = new Float32Array(width * height).fill(-Infinity)
  const { c, s } = scene.world
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const fit = subjectFit(width, height, scene, s)
  const focus = subjectFocus(new Vector2(), width, height, scene, fit, { x: cos, w: s }, 1)
  for (const { id, geometry } of scene.pieces) {
    const { origin, ink, stroke } = geometry.attributes
    const p = origin.array, color = ink.array
    const size = Math.max(1, Math.round(stroke.getY(0) * fit * 0.47))
    for (let i = 0; i < origin.count; i++) {
      const z = cos * p[3 * i + 2] - sin * p[3 * i]
      const depth = c * z + s * p[3 * i + 1]
      if ((id === 18 || id === 22) && depth > -200) continue
      const x = Math.floor(width / 2 + fit * (cos * p[3 * i] + sin * p[3 * i + 2] - focus.x))
      const y = Math.floor(height / 2 - fit * (c * p[3 * i + 1] - s * z - focus.y))
      for (let b = Math.max(0, y - size); b <= Math.min(height - 1, y + size); b++) {
        for (let a = Math.max(0, x - size); a <= Math.min(width - 1, x + size); a++) {
          const j = b * width + a
          if (depth <= zBuffer[j]) continue
          zBuffer[j] = depth
          pixels.data[4 * j] = color[4 * i]
          pixels.data[4 * j + 1] = color[4 * i + 1]
          pixels.data[4 * j + 2] = color[4 * i + 2]
          pixels.data[4 * j + 3] = 255
        }
      }
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas.toDataURL()
}
