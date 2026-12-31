// All framing distances are orthographic units. Zoom is applied by the root.
export const minZoom = 0.73
export const maxZoom = 2.45

export function immersion(zoom) {
  const t = Math.max(0, Math.min(1, (zoom - minZoom) / (1 - minZoom)))
  return t * t * (3 - 2 * t)
}

export function subjectFit(width, height, picture, elevation = 0, zoom = 1) {
  if (picture.framed) return Math.min(width / picture.width, height / picture.height)

  // Leave enough overscan for the 1.8% breathing motion.
  const cover = 1.03 * Math.max(width / picture.width, height / picture.height)
  if (zoom >= 1) return cover

  // At minimum zoom allow for the projected skirt below the village, or
  // the lateral displacement of the depth map at the limits of a drag.
  const span = picture.orbital ? picture.width + 40 : picture.width + 140
  const rise = picture.orbital ? Math.max(684, 350 + 620 * elevation) : picture.height + 100
  const overview = 0.96 * Math.min(width / span, height / rise)
  return cover + (overview / minZoom - cover) * (1 - immersion(zoom))
}

// Move the crop window within the painting. Limit the offset to the part
// already cropped so the focus cannot pull an outside edge into the frame.
export function subjectFocus(out, width, height, picture, fit, view, amount) {
  if (picture.framed) return out.set(0, 0)
  const dx = Math.max(0, (picture.width - width / fit) / 2)
  const dy = Math.max(0, (picture.height - height / fit) / 2)
  let x = 0, y = 0
  switch (picture.work.id) {
    case 'starry':
      // Follow the church and cypress across the front and back views.
      x = -Math.min(92, 0.4 * dx) * view.x
      y = Math.min(25, 0.25 * dy) - 68 * Math.max(0, view.w - 0.434)
      break
    case 'beacon':
      x = Math.min(16, 0.2 * dx)
      y = Math.min(64, dy)
      break
    case 'river':
      x = -Math.min(28, 0.18 * dx)
      y = Math.min(41, 0.68 * dy)
      break
  }
  return out.set(x * amount, Math.max(-dy, y) * amount)
}
