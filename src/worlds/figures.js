import { lightSlope } from '../lighting.js'
import { clamp01, mix, tau, tint } from '../starry/terrain.js'

const { ceil, cos, sin, hypot, max, PI } = Math
const ink = [35, 39, 48], blue = [61, 68, 92], silk = [105, 94, 109]
const linen = [221, 208, 179], ochre = [186, 139, 81], russet = [151, 68, 43]
const hair = [66, 49, 44], skin = [183, 132, 96], shoe = [33, 32, 39]

// Positions in the unframed painting. Foot rows fix the depth independently
// of the last visible pixel (often the tip of a shoe or an occluding hem).
// u, foot, top, costume, facing, pose
export const visitors = [
  [35,32,23.5,blue,-1], [40.7,31,22.5,ink,1], [67,34,21,ochre,-1,'dress'],
  [72,40,30,ink,-1], [21,39,29,blue,-1,'dress'], [38,41,30,russet,1,'dress'],
  [31,41,35,linen,-1,'sit'], [16.6,55,39,silk,-1,'dress'], [26.5,56,41,russet,1],
  [32,58,46,blue,-1,'dress'], [59,61,43,ochre,-1,'dress'], [67,61,42,ink,1],
  [59,40,33,linen,1,'sit'],
  [50,56,11.8,[201,155,117],-1,'sunshade'], [44.6,56.6,42,linen,1,'dress'],
  [9.2,60,32,[124,81,71],-1,'dress'], [20,64,52,ink,-1,'dog'],
  [22.8,83,60,blue,-1,'sit'], [34.2,85,63,silk,-1,'sit'],
  [44,87,69,ink,-1,'dog'], [21.5,92,74,[112,139,151],-1,'recline'],
  [69,95,85,hair,-1,'monkey'],
  [79.6,82,11,[44,48,55],-1,'gentleman'], [85.6,88,9,blue,-1,'parasol'],
]
const couple = [[74.3,98,82,[41,51,66],-1], [79.4,97,84,[68,78,91],-1,'dress']]

export function sites(scene) {
  const { id, art, groundZ, height } = scene
  if (id === 'beacon') return []
  return (id === 'river' ? couple : visitors).map(([u, foot, top, color, facing, pose]) => {
    const x = art.X(u), z = groundZ(x, foot), floor = height(x, z)
    return { x, z, floor, h: art.Y(top, z) - floor, color, facing, pose }
  })
}

// Model in units of figure height. The horizontal axes are the profile
// and the shoulder line. All limbs are swept around their own 3D axes.
function tailor(scene, site) {
  const { x, z, floor, h, facing } = site
  const { art, rand, height, detail, point } = scene
  const [lx, lz] = lightSlope[scene.id]
  // Local x runs from nose to nape. Mirror the light with the sitter.
  const sideLight = (x, y, z) => -facing * lx * x + y + lz * z
  const grain = (h > 270 ? 2.45 : h > 160 ? 2.13 : h > 95 ? 1.87 : 1.67) * detail
  const position = ([u, v, w]) => {
    const a = x - u * h * facing, b = z + h * w
    return [a, floor + h * v + (height(a, b) - floor) * clamp01(1 - v * 6), b]
  }
  const thread = (a, b, width, rgb) => scene.line(8, position(a), position(b), max(1, h * width), rgb)
  function dot(p, rgb, dir, step, light) {
    const q = position(p)
    const d = [dir[0] * -facing, dir[1], dir[2]]
    // Borrow broken colour from the matching fabric on the visible side.
    // Suppress sharp mismatches such as sunlight between two silhouettes.
    if (p[2] > 0) {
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
  function shape(rows, paint, folds = 0, scale = 1, canopy) {
    const step = grain * scale
    for (let i = 1; i < rows.length; i++) {
      const [y, r, s, u = 0, v = 0] = rows[i - 1]
      const [Y, R, S, U = 0, V = 0] = rows[i]
      const rise = Y - y
      const n = max(1, ceil(h * hypot(Y-y, max(Math.abs(R-r), Math.abs(S-s)) + hypot(U-u,V-v)) / step))
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const f = j / n, rx = r + (R-r)*f, rz = s + (S-s)*f
        const level = y + (Y-y)*f, cx = u + (U-u)*f, cz = v + (V-v)*f
        const count = max(1, ceil(tau * h * max(rx,rz) / step))
        const start = rand()
        for (let k = 0; k < count; k++) {
          const a = tau * (k + start + .34 * (rand()-.5)) / count
          const c = cos(a), b = sin(a)
          const irregular = (rand() - .5) * step * .32 / h
          if (canopy) {
            const p = canopy(rx, a)
            p[1] += irregular
            dot(p, paint(level,c,b,a), [c, -.65, b], step, 1)
            continue
          }
          // A sweep's sloping normal distinguishes the lit top of a
          // brim from its underside and turns the shoulders into the neck.
          const slope = -(c*c*(R-r) + b*b*(S-s) + c*(U-u) + b*(V-v))
          const normal = sideLight(c*rise, slope, b*rise) / (hypot(rise, slope) || 1)
          const phase = folds*a + 3.2*level + .48*sin(3*a + 5*level)
          const pleat = folds ? sin(phase) + .31*cos(2*phase) : 0
          const flare = 1 + pleat * (folds === 17 ? .052 : .026)
          const p = [cx + rx*c*flare, level + irregular, cz + rz*b*flare]
          const rgb = typeof paint === 'function' ? paint(level,c,b) : paint
          const hanging = folds && rise > .01
          const dir = hanging ? [U-u+(R-r)*c, rise, V-v+(S-s)*b] : [-b, 0, c]
          const flute = hanging ? .13 * cos(phase) * sideLight(b,0,-c) : 0
          dot(p, rgb, dir, step, .99 + .34*normal + .12*pleat + flute)
        }
      }
    }
  }
  function oval([u,y,v], rx, ry, rz, paint, scale) {
    const rows = []
    for (let i = 0; i <= 8; i++) {
      const a = PI * (i/8 - .5)
      rows.push([y + ry*sin(a), rx*cos(a), rz*cos(a), u, v])
    }
    shape(rows, paint, 0, scale)
  }
  function limb(a, b, r, end, rgb) {
    const axis = b.map((v,i) => v - a[i])
    const length = hypot(...axis)
    const [dx,dy,dz] = axis.map(t => t/length)
    const l = hypot(dx,dy)
    const side = l > 1e-6 ? [-dy/l,dx/l,0] : [0,1,0]
    const other = [-dz*side[1],dz*side[0],l]
    const n = ceil(length*h/grain)
    for (let i = 0; i <= n; i++) {
      const t = i/n, radius = r + (end-r)*t
      const count = max(4,ceil(tau*h*radius/grain)), shift = rand()
      for (let j = 0; j < count; j++) {
        const angle = tau*(j+shift)/count
        const normal = side.map((s,k) => s*cos(angle)+other[k]*sin(angle))
        const p = a.map((v,k) => v + axis[k]*t + radius*normal[k])
        dot(p, rgb, axis, grain, .98 + .30*sideLight(...normal))
      }
    }
  }
  return { shape, oval, limb, thread }
}

function portrait(model, site, u, y, size, tall, bonnet) {
  const { oval, shape, thread } = model
  const face = site.h > 150 ? skin : mix(skin,site.color,.35)
  const head = (a,b,c) => [u+a*size,y+b*size,c*size]
  oval(head(0,0,0), .041*size,.056*size,.04*size,
    (v,c) => c > .2 || v > y+.036*size ? hair :
      tint(face, 1 - .28 * clamp01((v - y) / (.031 * size))), .69)
  oval(head(-.04,-.004,0),.008*size,.01*size,.01*size,face,.76)
  if (site.h > 115) {
    for (const s of [-1,1]) {
      thread(head(-.038,.011,s*.021),head(-.032,.012,s*.027),.004,hair)
      oval(head(.008,-.003,s*.038),.008*size,.012*size,.004*size,face,.74)
    }
    thread(head(-.04,-.022,-.008),head(-.04,-.022,.008),.003,russet)
  }
  if (bonnet) oval(head(.04,.016,0),.029*size,.029*size,.032*size,hair)
  const brim = tall ? .071 : bonnet ? .058 : .067
  const crown = tall ? .116 : .075
  const color = tall || bonnet ? ink : ochre
  shape([[.034,0],[.034,brim],[.041,brim],[.042,.045],[crown,.041],[crown,0]]
    .map(([a,r]) => [y+a*size,r*size,r*.91*size,u]),
    v => v > y+.046*size && v < y+.054*size ? (bonnet ? russet : blue) : color, 0, .8)
}

// A tilted fabric shell with a bound edge, ten bowed ribs and a shaft.
// The underside remains open all the way to the handle.
function shade(model, small) {
  const { shape, thread } = model
  const radius = small ? .181 : .128, cx = small ? -.025 : .027
  const tilt = small ? -.035 : -.34, lift = small ? .082 : .069
  const cloth = small ? [179,71,41] : [44,49,53]
  // Ten tensioned panels. Both the ribs and the rim lie exactly on
  // the cloth. Only the fabric between the supporting wires sags.
  const profile = r => 1 - lift * (.26*r + .74*r*r)
  const canopy = (r,a) => {
    const x = radius*r*cos(a)
    const sag = .012 * sin(PI*r) * (1 - cos(10*a))
    return [cx+x, profile(r)+tilt*x-sag, radius*r*sin(a)+.031]
  }
  const grip = [-.095,.592,.087]
  thread(grip,[cx,1.009,.031],.006,hair)
  const rows = []
  for (let j=0;j<=16;j++) {
    const t=j/16
    rows.push([profile(t),radius*t,radius*t,cx,.031])
  }
  shape(rows, (y,c,s,a) => {
    const panel = .5 + .5*cos(10*a)
    const light = .97 - .32*c + .14*s + .29*panel - .115*sin(10*a)
    return mix(tint(cloth, light), linen, .10 * panel**4)
  }, 0, 1, (r,a) => canopy(r/radius,a))
  for (let i=0;i<10;i++) {
    const a = tau*i/10
    const at = t => canopy(t,a)
    for (let j=0;j<5;j++) thread(at(j/5),at((j+1)/5),.004,mix(cloth,linen,.36))
    for (let j=0;j<6;j++) {
      const edge = k => canopy(1,a+k*tau/60)
      thread(edge(j),edge(j+1),.006,tint(cloth,.71))
    }
  }
}

function upright(model, site) {
  const { pose, color } = site
  const { oval, shape, limb, thread } = model
  const gentleman = pose === 'gentleman', small = pose === 'sunshade'
  const umbrella = small || pose === 'parasol', dress = umbrella || pose === 'dress'
  const head = umbrella ? .808 : gentleman ? .884 : .917
  const shoulder = head-.092
  const lapel = dress ? mix(color,linen,.22) : silk
  if (dress) {
    const bustle = pose === 'parasol'
    const bodice = bustle ? [51,49,57] : color
    const width = bustle ? .124 : .114
    shape([[.023,0,0],[.024,width,.098,.008],[.058,width,.1,.008],
      [.305,.105,.092,.018],[.41,.095,.084,bustle ? .031 : .012],
      [.464,bustle ? .084 : .065,.074,bustle ? .03 : .01],[.505,.047,.055],[.514,0,0]],
    (y,c,b) => y<.043 ? tint(color,.63) : tint(color,1.04+.10*y-.08*c+.05*b-.24*clamp01((y-.37)/.1)), 17)
    if (bustle) {
      oval([.069,.439,0],.061,.067,.077,tint(color,.89))
      for (const s of [-1,1]) oval([.066,.481,.042*s],.041,.03,.034,ink)
    }
    shape([[.48,0,0],[.485,.056,.059],[.526,.044,.05],[shoulder-.051,.06,.071,-.008],
      [shoulder,.046,.077],[shoulder+.035,.027,.034],[shoulder+.035,0,0]],
      y => y < .506 ? tint(bodice,.65) : bodice, 8)
  } else {
    shape([[.364,0,0],[.366,.077,.085,.011],[.505,.064,.08],[shoulder-.085,.071,.093],
      [shoulder,.065,.097],[shoulder+.038,.032,.037],[shoulder+.038,0,0]],
      (y,c) => c<-.89 && y>shoulder-.134 ? lapel : color)
    if (gentleman) {
      thread([-.096,.451,.06],[-.156,.006,.055],.007,hair)
      oval([-.037,head-.031,0],.017,.019,.034,hair)
      thread([-.054,head-.024,0],[-.118,head-.021,0],.005,hair)
    }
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
    const hand=umbrella && s>0 ? [-.095,.592,.087] : [-.093,.46,s*.064]
    const sleeve = pose==='parasol' ? [99,81,80] : color
    limb([0,shoulder,s*.062],elbow,.036,.027,sleeve)
    oval(elbow,.028,.028,.028,sleeve)
    limb(elbow,hand,.027,.017,tint(sleeve,1.1))
    oval(hand,.022,.022,.018,dress ? linen : skin)
  }
  limb([0,shoulder+.01,0],[0,head,0],.029,.025,skin)
  oval([0,shoulder+.032,0],.04,.014,.04,linen)
  portrait(model,site,-.007,head,1,gentleman,dress)
  if (umbrella) shade(model,small)
}

function resting(model, site) {
  const { limb, oval } = model
  const reclining = site.pose==='recline'
  const shoulder = reclining ? [.22,.57,0] : [0,.65,0]
  const hip = [0,.17,0]
  limb(hip,shoulder,.241,.18,site.color)
  oval(hip,.28,.17,.242,ink)
  oval(shoulder,.18,.147,.206,site.color)
  const x = shoulder[0]
  portrait(model,site,x-.025,shoulder[1]+.177,2.38,false,false)
  for (const s of [-1,1]) {
    const leg = reclining ? 1.51 : .72
    const knee = [-leg*.58,reclining ? .185 : .29,s*.121]
    limb(hip,knee,.15,.099,ink)
    limb(knee,[-leg,.086,s*.153],.108,.077,blue)
    oval([-leg,.083,s*.153],.114,.083,.08,shoe)
    limb([x,shoulder[1],s*.14],[s>0 ? -.33 : x+.25,.096,s*.257],.081,.057,site.color)
  }
}

function animal({ limb, oval, thread }, site) {
  const monkey = site.pose==='monkey', color=site.color
  oval([0,.475,0],.55,.24,.2,color)
  oval([-.49,.7,0],.2,.232,.17,color)
  oval([-.661,.653,0],.118,.082,.11,ink)
  for (const side of [-1,1]) {
    oval([-.433,.862,side*.098],.066,.128,.064,hair)
    for (const x of [-.355,.35]) limb([x,.438,side*.13],[x+.1*side,.016,side*.13],.074,.046,color)
  }
  const tail = t => monkey ? [.55+.34*sin(t*4),.76-.26*cos(t*4),0] : [.47+t*.5,.48+.35*t*t,0]
  for (let i=0;i<10;i++) thread(tail(i/10),tail((i+1)/10),.052,color)
}

export function walkers(scene, people = sites(scene)) {
  for (const site of people) {
    const model = tailor(scene,site)
    if (['sit','recline'].includes(site.pose)) resting(model,site)
    else if (['dog','monkey'].includes(site.pose)) animal(model,site)
    else upright(model,site)
  }
}
