// La Grande Jatte uses a shifted pinhole lens. The reference eye looks
// down the bank towards -Z. Keep the off-centre horizon in the upper sky.
const { sin, cos, tan, min, max } = Math
export const pitch = .11
const eye = 99, distance = 450, focal = 600
const c = cos(pitch), s = sin(pitch)
const horizon = .44 * 433
export const lift = horizon - focal * tan(pitch)

// Invert the same lens used by the strokes. X / U need the depth AND
// elevation of a sample since a vertical line recedes towards its base.
export function gardenAtlas(cx, cy) {
  const scale = (z, y=0) => focal / max(1, c*(distance-z) + s*(eye-y))
  const X = (u,z=0,y=0) => (u/50-1)*cx/scale(z,y)
  const U = (x,z=0,y=0) => 50*(1+x*scale(z,y)/cx)
  const V = (y,z) => 50*(1-(horizon+(y-eye)*scale(z,y)/c)/cy)
  const slope = v => {
    const drop = horizon - (1-v/50)*cy
    return drop*c*c/(focal-drop*c*s)
  }
  const Y = (v,z) => eye - slope(v)*(distance-z)
  const waterZ = v => distance-eye/slope(v)
  return { X, U, V, Y, waterZ, scale }
}

// Dolly back as the camera leaves the painted view. At full overview the
// lens tends continuously to parallel projection. No object changes size.
export function gardenOrbit(cosYaw) {
  const t = min(1, max(0, (1-cosYaw)*3.5))
  return t*t*(3-2*t)
}

export function gardenTurn(view) {
  const up = min(1,max(0,(view.w-s)*3))
  return max(gardenOrbit(view.x), up*up*(3-2*up))
}

export function gardenCamera(out, view, amount) {
  const orbit = gardenTurn(view)
  const front = (1-orbit)*amount
  const towards = (eye*s + distance*c)/focal
  // Rotate around the foreground on the way out, then centre the group
  // between the grove and the picnic. Track the pivot in both axes.
  const pivot = 330 - 88*orbit
  const y = 63*view.z - pivot*view.x*view.w
  const offset = (eye-63)*c - (distance-330)*s
  // After rotation the shader computes (point.xy - eye.xy) / w,
  // where w = (eye.z - point.z) / focal. Packing the reciprocal focal
  // length also gives a well-defined overview at zero perspective.
  return out.set(
    pivot*view.y*amount,
    y*amount + offset*front,
    1 + (towards-1)*front - (.44-.17*max(0,view.w-.4))*orbit*amount,
    amount*(1-orbit*.8)/focal,
  )
}
