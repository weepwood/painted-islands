import { gardenOrbit } from '../worlds/garden-perspective.js'

// Same shifted pinhole as La Grande Jatte. Rotate about the island centre
// at the existing .448 radian pitch, then look along the camera's -Z axis.
// The foreground cypress is much closer to the eye than the belfry.
export function starryCamera(out, view, amount, span = Infinity) {
  const t = Math.min(1, Math.abs(view.w - Math.sin(.448)) * 3)
  // A narrow portrait crop needs a little more distance to fit both tips.
  const narrow = Math.min(.45, Math.max(0, (326 - span) / 205))
  const front = amount * (1 - gardenOrbit(view.x)) * (1 - t * t * (3 - 2 * t)) * (1 - narrow)
  // Pull back for the side views and steep tilts. Keep perspective on
  // the reverse slope, reaching parallel projection only at full overview.
  return out.set(
    0, 18 * front,
    1 + (418 / 354 - 1) * front,
    front / 354 + (amount - front) / 1350,
  )
}
