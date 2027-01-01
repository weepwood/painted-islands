// The Rhône keeps its modeled quay, lamps, boats and figures in one world
// scale. A moderate pinhole lens makes the far quay recede behind the boats
// and the foreground couple without changing any of those models.
const { max, min, sin } = Math

const pitch = .356
const focalFront = 1050
const focalSide = 1500

function sideAmount(view) {
  // Pull back as the quay turns edge-on. The reverse view needs the most
  // breathing room because its foreground bank becomes the far silhouette.
  return min(1, max(0, (1 - view.x) * .5))
}

function highAmount(view) {
  return min(1, max(0, (view.w - sin(pitch)) * 2.6))
}

// At the reference view the negative optical-centre shift keeps the couple
// in the lower painted crop after the near bank grows through perspective.
// Side and steep views gradually remove that shift while increasing focal
// distance, so the entire island remains readable around ±45° and behind.
export function riverCamera(out, view, amount) {
  const side = sideAmount(view)
  const high = highAmount(view)
  const pullback = side * side * .72 + high * high * .42
  const focal = focalFront + (focalSide - focalFront) * pullback
  const front = amount * (1 - side)
  return out.set(
    0,
    -30 * front,
    1,
    amount / focal,
  )
}
