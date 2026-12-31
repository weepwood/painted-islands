// Work in orthographic units so CSS pixels and device pixels never mix.
export function subjectFit(width, height, picture, elevation = 0) {
  const contain = Math.min(width / picture.width, height / picture.height)
  if (picture.framed) return contain
  // Allow for the irregular sky and base, then compensate for a steep orbit.
  const extra = picture.orbital ? Math.max(0, elevation - 0.434) * 255 : 0
  return (contain * 1.18 * picture.height) / (picture.height + extra)
}

// Map screen coordinates [-1, 1] into the painting, with the origin at its centre.
// Match the original canvas during zoom/pan. A relief gets a stationary
// environment so rotating its geometry never reveals an unpainted corner.
export function fieldTransform(out, width, height, picture, fit, zoom, pan) {
  const { field, framed } = picture
  const cover = Math.max(width / field.w, height / field.h)
  const w = framed ? picture.width * fit * zoom : field.w * cover
  const h = framed ? picture.height * fit * zoom : field.h * cover
  return out.set(width / w, height / h, framed ? (-2 * pan.x) / w : 0, framed ? (-2 * pan.y) / h : 0)
}
