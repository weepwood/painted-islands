// The Honfleur scene keeps the hand-built shoreline in one world scale and
// uses a moderate pinhole lens. The tower sits behind the sheds, so a finite
// focal distance gives the intended smaller, farther silhouette without
// changing either model.
const { max, min } = Math

const focalFront = 900
const focalSide = 1280

function sideAmount(view) {
  // The reverse view needs the same breathing room as a side view. Use the
  // signed front cosine so the pullback is zero only at the reference view.
  return min(1, max(0, (1 - view.x) * .5))
}

function highAmount(view) {
  return min(1, max(0, (view.w - Math.sin(.38)) * 2.6))
}

// At the reference view the lens is close enough to reveal the depth order
// while leaving the tower, sheds and beach in the original crop. Pulling back
// around the sides and steep pitches keeps the full island readable.
export function beaconCamera(out, view, amount) {
  const side = sideAmount(view)
  const high = highAmount(view)
  const pullback = side * side * .72 + high * high * .42
  const focal = focalFront + (focalSide - focalFront) * pullback
  return out.set(
    0,
    0,
    1,
    amount / focal,
  )
}
