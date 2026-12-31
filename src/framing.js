// All framing distances are orthographic units. Zoom is applied by the root.
export const minZoom = 0.73
export const maxZoom = 2.45

export function immersion(zoom) {
  const t = Math.max(0, Math.min(1, (zoom - minZoom) / (1 - minZoom)))
  return t * t * (3 - 2 * t)
}

export function subjectFit(width, height, picture, elevation = 0, zoom = 1, yawCos = 1) {
  if (picture.framed) return Math.min(width / picture.width, height / picture.height)

  // Leave enough overscan for the 1.8% breathing motion.
  let cover = 1.03 * Math.max(width / picture.width, height / picture.height)
  if (picture.work?.id === 'garden') {
    // The parasol swings up and out as the painter's foreground becomes
    // the far side. Ease out of the reference crop on the oblique views.
    const orbit = Math.min(1, (1 - yawCos) * 1.34)
    const room = Math.max(width / 961, height / 635)
    cover += (room - cover) * orbit * orbit * (3 - 2 * orbit)
  }
  if (zoom >= 1) return cover

  // Include the diagonal of the shore, the tree tops and the rock skirt.
  const span = picture.world?.span ?? picture.width + 40
  const rise = picture.world ? picture.world.rise(elevation) : Math.max(684, 350 + 620 * elevation)
  const overview = 0.96 * Math.min(width / span, height / rise)
  return cover + (overview / minZoom - cover) * (1 - immersion(zoom))
}

// Move the crop window within the painting. Limit the offset to the part
// already cropped so the focus cannot pull an outside edge into the frame.
export function subjectFocus(out, width, height, picture, fit, view, amount) {
  if (picture.framed) return out.set(0, 0)
  const dx = Math.max(0, (picture.width - width / fit) / 2)
  const dy = Math.max(0, (picture.height - height / fit) / 2)
  if (picture.imported) {
    const { focus, centre, pitch, floorY } = picture.world
    // Keep the crop inside the source even at the bottom of the breathing cycle.
    const limitX = Math.max(0, (picture.width - (width + 3) / (fit * 0.982)) / 2)
    const limitY = Math.max(0, (picture.height - (height + 4) / (fit * 0.982)) / 2)
    const x = Math.max(-limitX, Math.min(limitX, focus[0]))
    const y = Math.max(-limitY, Math.min(limitY, focus[1]))
    const tilt = (view.w - Math.sin(pitch)) * (floorY + 38)
    return out.set(x * view.x * amount, (y * Math.max(0, view.x) + tilt) * amount + centre(view.w) * (1 - amount))
  }
  let x = 0, y = 0
  switch (picture.work.id) {
    case 'starry':
      // Follow the church and cypress across the front and back views.
      x = -Math.min(92, 0.4 * dx) * view.x
      y = Math.min(36, 0.36 * dy) - 68 * Math.max(0, view.w - 0.434)
      break
    case 'garden':
      // Hold the parasol in a tall crop. A wide crop needs both the top
      // of the canopy and the reclining figures along the bottom.
      x = Math.min(198, 0.86 * Math.max(0, dx - 20))
      y = Math.max(0, dy - 30) * 0.8
      break
    case 'beacon':
      x = Math.max(-27, -0.2 * dx)
      y = dy
      break
    case 'river':
      x = Math.min(29, 0.19 * dx)
      y = Math.max(0, dy - 30) * 0.72 - Math.min(4, 0.25 * dy)
      break
  }
  if (picture.world) {
    const { pitch, lift } = picture.world
    const tilt = view.w - Math.sin(pitch)
    // Follow the centre of the island away from the reference view.
    // At full overview the entire mass is centred, including its underside.
    x *= view.x
    y = y * Math.max(0, view.x) - lift - 115 * tilt
    if (picture.work.id === 'garden') {
      // Follow only the part of the canopy that would cross the crop.
      // A quarter turn moves this landmark roughly half a frame vertically.
      const sinYaw = view.y ?? 0
      const across = 244 * view.x + 334 * sinYaw
      const depth = 334 * view.x - 244 * sinYaw
      const crown = 407 * Math.sqrt(1 - view.w ** 2) - depth * view.w
      const margin = .43 * width / fit
      const track = Math.min(1, (1 - view.x) * 12)
      x += track * (Math.max(across - margin, Math.min(across + margin, x)) - x)
      y += track * Math.max(0, crown - .425 * height / fit - y)
    }
    const centre = picture.world.centre(view.w)
    return out.set(x * amount, y * amount + centre * (1 - amount))
  }
  return out.set(x * amount, Math.max(-dy, y) * amount)
}
