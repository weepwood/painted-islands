import { dressParty } from './garden-costume.js'
import { resting, animal } from './garden-picnic.js'
import { lightSlope } from '../lighting.js'
import { clamp01, mix, tau, tint } from '../starry/terrain.js'

const { ceil, cos, sin, hypot, max, PI } = Math
const ink = [35, 39, 48], blue = [61, 68, 92], silk = [105, 94, 109]
const linen = [221, 208, 179], ochre = [186, 139, 81], russet = [151, 68, 43]
const hair = [66, 49, 44], skin = [183, 132, 96], shoe = [33, 32, 39]

// Positions in the unframed painting. Foot rows fix the depth independently
// of the last visible pixel (often the tip of a shoe or an occluding hem).
// u, foot, top, costume, facing, pose, turn toward the viewer (radians)
export const visitors = [
  [35,32,23.5,blue,-1,'walk',.42], [40.7,31,22.5,ink,1,'walk',-.54],
  [67,34,21,ochre,-1,'dress',.22], [72,40,30,ink,-1,'walk',-.8],
  [21,39,29,blue,-1,'dress',-.66], [38,41,30,russet,1,'dress',.68],
  [31,41,35,linen,-1,'sit',.23], [16.6,55,39,russet,-1,'dress',-.56],
  [26.5,56,41,russet,1,'walk',.5], [32,54,35,russet,-1,'picnic',-.39],
  [59,61,43,ochre,-1,'dress',-.4], [67,61,42,ink,1,'walk',.66],
  [59,40,33,linen,1,'sit',-.36],
  [49.8,56,11.8,[196,153,135],-1,'sunshade',1.38],
  [44.05,58,38.5,[225,213,187],-1,'child',1.49],
  [9.2,59,32,[146,69,49],-1,'angler',-.36], [20,64,55,[134,92,60],-1,'dog',-.33],
  [22.8,79,55.2,blue,-1,'sit',-.3], [34.4,82,56,silk,-1,'seatedDress',.36],
  [44,85,69,ink,-1,'sniff',.25], [21.5,91,74,[141,65,44],-1,'recline',.10],
  [69,94,85,[102,60,40],-1,'monkey',.24],
  [78.9,80.7,12.4,[84,82,95],-1,'gentleman'], [85.6,88,9,blue,-1,'parasol'],
]
const couple = [[74.3,98,82,[41,51,66],-1], [79.4,97,84,[68,78,91],-1,'dress']]

export function sites(scene) {
  const { id, art, groundZ, height } = scene
  if (id === 'beacon') return []
  return (id === 'river' ? couple : visitors).map(([u, foot, top, color, facing, pose, turn = 0]) => {
    const x = art.X(u), z = groundZ(x, foot), floor = height(x, z)
    return { x, z, floor, h: art.Y(top, z) - floor, color, facing, pose, turn }
  })
}

// Model in units of figure height. The horizontal axes are the profile
// and the shoulder line. All limbs are swept around their own 3D axes.
function tailor(scene, site) {
  const { x, z, floor, h, facing, turn = 0 } = site
  const { art, rand, height, detail, point } = scene
  const [lx, lz] = lightSlope[scene.id]
  // Local x runs from nose to nape. Mirror the light with the sitter.
  const ct = cos(turn), st = sin(turn)
  const sideLight = (u, y, w) => -facing * lx * (u*ct + w*st) + y + lz * (w*ct - u*st)
  const garden = scene.id === 'garden'
  const grain = (h > 270 ? 2.45 : h > 160 ? 2.13 : h > 95 ? 1.87 : 1.67) * detail
  const position = ([u, v, w]) => {
    if (garden && v < 0) v = 0
    const a = x - (u*ct + w*st) * h * facing, b = z + h * (w*ct - u*st)
    return [a, floor + h * v + (height(a, b) - floor) * clamp01(1 - v * 6), b]
  }
  // Transform a second sitter's contact point back into this frame.
  function local([a, y, b]) {
    const dx = -facing * (a-x) / h, dz = (b-z) / h
    return [ct*dx-st*dz, (y-floor)/h, st*dx+ct*dz]
  }
  const thread = (a, b, width, rgb) => scene.line(8, position(a), position(b), max(1, h * width), rgb)
  function dot(p, rgb, dir, step, light) {
    const q = position(p)
    const d = [-facing*(ct*dir[0]+st*dir[2]), dir[1], ct*dir[2]-st*dir[0]]
    // Borrow broken colour from the matching fabric on the visible side.
    // Suppress sharp mismatches such as sunlight between two silhouettes.
    if (q[2] > z) {
      const u = art.U(q[0]), v = art.V(q[1],q[2])
      if (art.layer(u,v) === 8) {
        const sample = art.rgb(u,v)
        const difference = hypot(...sample.map((c,i) => c - rgb[i]))
        rgb = mix(rgb,sample,.58 * clamp01(1 - difference/150))
      }
    }
    point(8, q, tint(rgb, light * (.9 + .2 * rand())), d, step * 2.38, step * 2.12)
  }
  // A closed sweep, including sharp ledges (hat brim, cuffs and hem).
  // Each row gives height, x/z radii and an optional shift in x/z.
  function shape(rows, paint, folds = 0, scale = 1, drape) {
    const step = grain * scale
    for (let i = 1; i < rows.length; i++) {
      const [y, r, s, u = 0, v = 0] = rows[i - 1]
      const [Y, R, S, U = 0, V = 0] = rows[i]
      const rise = Y - y
      const n = max(1, ceil(h * hypot(Y-y, max(Math.abs(R-r), Math.abs(S-s)) + hypot(U-u,V-v)) / step))
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const f = j / n, rx = r + (R-r)*f, rz = s + (S-s)*f
        const level = y + (Y-y)*f, cx = u + (U-u)*f, cz = v + (V-v)*f
        // Estimate the circumference instead of spending the major-axis
        // density on both axes of a flattened skirt or coat.
        const radius = garden ? hypot(rx,rz) * Math.SQRT1_2 : max(rx,rz)
        const count = max(1, ceil(tau * h * radius / step))
        const start = rand()
        for (let k = 0; k < count; k++) {
          const a = tau * (k + start + .34 * (rand()-.5)) / count
          const c = cos(a), b = sin(a)
          const irregular = (rand() - .5) * step * .32 / h
          // A sweep's sloping normal distinguishes the lit top of a
          // brim from its underside and turns the shoulders into the neck.
          const slope = -(c*c*(R-r) + b*b*(S-s) + c*(U-u) + b*(V-v))
          const normal = sideLight(c*rise, slope, b*rise) / (hypot(rise, slope) || 1)
          const phase = folds*a + 3.2*level + .48*sin(3*a + 5*level)
          const pleat = folds ? sin(phase) + .31*cos(2*phase) : 0
          const flare = 1 + pleat * (folds === 17 ? .052 : .026)
          const p = [cx + rx*c*flare, level + irregular, cz + rz*b*flare]
          if (drape) drape(p, level, c, b, a)
          const rgb = typeof paint === 'function' ? paint(level,c,b,a) : paint
          const hanging = folds && rise > .01
          const dir = hanging ? [U-u+(R-r)*c, rise, V-v+(S-s)*b] : [-b, 0, c]
          const flute = hanging ? .13 * cos(phase) * sideLight(b,0,-c) : 0
          dot(p, rgb, dir, step, .99 + .34*normal + .12*pleat + flute)
        }
      }
    }
  }
  function oval([u,y,v], rx, ry, rz, paint, scale = 1) {
    const rows = []
    // A four-ring bead already spans several brush widths on a mitten
    // or earring. Preserve the full curvature on the larger masses.
    const rings = garden ? Math.min(8,max(4,ceil(PI*h*max(rx,ry,rz)/(grain*scale)))) : 8
    for (let i = 0; i <= rings; i++) {
      const a = PI * (i/rings - .5)
      rows.push([y + ry*sin(a), rx*cos(a), rz*cos(a), u, v])
    }
    shape(rows, paint, 0, scale)
  }
  function limb(a, b, r, end, rgb, scale = 1) {
    const step = grain * scale
    const axis = b.map((v,i) => v - a[i])
    const length = hypot(...axis)
    const [dx,dy,dz] = axis.map(t => t/length)
    const l = hypot(dx,dy)
    const side = l > 1e-6 ? [-dy/l,dx/l,0] : [0,1,0]
    const other = [-dz*side[1],dz*side[0],l]
    const n = ceil(length*h/step)
    for (let i = 0; i <= n; i++) {
      const t = i/n, radius = r + (end-r)*t
      const count = max(4,ceil(tau*h*radius/step)), shift = rand()
      for (let j = 0; j < count; j++) {
        const angle = tau*(j+shift)/count
        const normal = side.map((s,k) => s*cos(angle)+other[k]*sin(angle))
        const p = a.map((v,k) => v + axis[k]*t + radius*normal[k])
        dot(p, rgb, axis, step, .98 + .30*sideLight(...normal))
      }
    }
  }
  return { shape, oval, limb, thread, position, local, dot, grain, sideLight, h }
}

// Simplified head for distant walkers and the Rhône couple.
function smallPortrait(model, site, u, y, bonnet) {
  const { oval, shape } = model
  const face = site.h > 150 ? skin : mix(skin,site.color,.35)
  oval([u,y,0], .041,.056,.04,
    (v,c) => c > .2 || v > y+.036 ? hair :
      tint(face, 1 - .28 * clamp01((v - y) / .031)), .69)
  oval([u-.04,y-.004,0],.008,.01,.01,face,.76)
  if (bonnet) oval([u+.04,y+.016,0],.029,.029,.032,hair)
  const brim = bonnet ? .058 : .067
  const color = bonnet ? ink : ochre
  shape([[.034,0],[.034,brim],[.041,brim],[.042,.045],[.075,.041],[.075,0]]
    .map(([a,r]) => [y+a,r,r*.91,u]),
    v => v > y+.046 && v < y+.054 ? (bonnet ? russet : blue) : color, 0, .8)
}

function upright(model, site) {
  const { pose, color } = site
  const { oval, shape, limb } = model
  const dress = pose === 'dress'
  const head = .917
  const shoulder = head-.092
  if (dress) {
    const width = .114
    shape([[.023,0,0],[.024,width,.098,.008],[.058,width,.1,.008],
      [.305,.105,.092,.018],[.41,.095,.084,.012],
      [.464,.065,.074,.01],[.505,.047,.055],[.514,0,0]],
    (y,c,b) => y<.043 ? tint(color,.63) : tint(color,1.04+.10*y-.08*c+.05*b-.24*clamp01((y-.37)/.1)), 17)
    shape([[.48,0,0],[.485,.056,.059],[.526,.044,.05],[shoulder-.051,.06,.071,-.008],
      [shoulder,.046,.077],[shoulder+.035,.027,.034],[shoulder+.035,0,0]],
      y => y < .506 ? tint(color,.65) : color, 8)
  } else {
    shape([[.364,0,0],[.366,.077,.085,.011],[.505,.064,.08],[shoulder-.085,.071,.093],
      [shoulder,.065,.097],[shoulder+.038,.032,.037],[shoulder+.038,0,0]],
      (y,c) => c<-.89 && y>shoulder-.134 ? silk : color)
  }
  for (const s of [-1,1]) {
    const x = s*.037
    const foot = [x,.035,s*.04]
    if (!dress) {
      const knee=[x-.015,.224,s*.04]
      limb([.009,.395,s*.04],knee,.041,.034,tint(color,.86))
      limb(knee,foot,.035,.026,tint(color,.78))
    }
    oval([x-.018,.017,s*.04],.052,.017,.024,shoe)
    const elbow=[.005,shoulder-.139,s*.089]
    const hand=[-.093,.46,s*.064]
    limb([0,shoulder,s*.062],elbow,.036,.027,color)
    oval(elbow,.028,.028,.028,color)
    limb(elbow,hand,.027,.017,tint(color,1.1))
    oval(hand,.022,.022,.018,dress ? linen : skin)
  }
  limb([0,shoulder+.01,0],[0,head,0],.029,.025,skin)
  oval([0,shoulder+.032,0],.04,.014,.04,linen)
  smallPortrait(model,site,-.007,head,dress)
}

export function walkers(scene, people = sites(scene)) {
  const partner = pose => tailor(scene, people.find(p => p.pose === pose) ||
    sites(scene).find(p => p.pose === pose))
  for (const site of people) {
    const model = tailor(scene,site)
    switch (site.pose) {
      case 'parasol': case 'gentleman': case 'sunshade': case 'child': case 'angler':
        dressParty(model, site, partner)
        break
      case 'sit': case 'seatedDress': case 'recline': case 'picnic':
        resting(model, site)
        break
      case 'dog': case 'sniff': case 'monkey':
        animal(model, site, partner)
        break
      default:
        upright(model,site)
    }
  }
}
