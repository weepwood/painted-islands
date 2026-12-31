export const clouds = 0, nocturne = 1, canvas = 2, ribbon = 3
export const durations = [2.15, 2.3, 1.15, 2.1]
export const reducedDuration = .32

export function transitionFor(from, to) {
  if (from.framed || to.framed) return canvas
  if (!to.work.night) return clouds
  return from.work.night ? nocturne : ribbon
}

export function pulseAt(family, t) {
  const wave = Math.sin(Math.PI * t)
  if (family === clouds) return wave * (.84 + .16 * Math.sin(4 * Math.PI * t))
  if (family === ribbon) return wave * (.8 + .2 * Math.sin(3 * Math.PI * t + .5))
  if (family === nocturne) return wave * (.83 + .17 * Math.cos(8 * Math.PI * t))
  return wave
}

// A new request for an endpoint just changes the sign of the same clock.
// For a third painting land on the nearer endpoint before allocating it.
export function redirect(tr, from, i, flat) {
  if (from.i === i && from.flat === flat) return { direction: -1, pending: null }
  if (tr.i === i && tr.flat === flat) return { direction: 1, pending: null }
  return { direction: tr.progress < .5 ? -1 : 1, pending: { i, flat } }
}

export function advance(tr, dt) {
  const duration = tr.pending ? Math.min(.46, tr.duration) : tr.duration
  return Math.min(1, Math.max(0, tr.progress + dt * tr.direction / duration))
}
