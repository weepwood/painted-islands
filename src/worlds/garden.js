import { clamp01, mix, tint } from '../starry/terrain.js'
import { walkers, sites, isAnimal } from './figures.js'
import { radius } from './terrain.js'
import { boat } from './boats.js'
import { meadow } from './garden-light.js'

const { cos, sin, ceil, PI, max, hypot } = Math

// Trunk u, ground row, lower foliage row, horizontal radius, total
// height above ground, trunk radius and lean. Tops extend past the frame.
export const grove = [
  [24.5, 34, 18.5, 56, 214, 2.9, -4],
  [36.5, 32, 13, 53, 231, 2.8, 11],
  [52.5, 38, 14.6, 53, 228, 3.2, -9],
  [64, 35, 15.7, 48, 215, 4.1, -6],
  [75.4, 37, 16.4, 54, 234, 3.4, 8],
  [96, 50, 22.8, 47, 219, 4.1, -7],
  [104, 56, 25, 35, 205, 3.8, 3],
  [86, 29, 17.5, 64, 239, 3.7, 7],
]

export function tree(scene, [u, foot, bottom, rx, tall, trunk, lean]) {
  const { art, groundPoint, height, ring, line, detail, rand, mark } = scene
  const { x, z, floor: h } = groundPoint(u,foot)
  const unit = 1/art.scale(z,h)
  const leaf = max(.54,unit)
  const low = art.Y(bottom,z) + 8*unit
  const ry = (h+tall-low)/2, centre = low+ry
  const bark = [69,61,53]
  const stem = y => x + lean*((y-h)/(centre-h))**2
  // Keep every fork rooted in a continuous taper. The trunk disappears
  // inside the lower third, freeing the denser sampling for the rim.
  const step = unit * Math.min(3.4, 1.85 * detail)
  for (let y=h-2; y<low+.57*ry; y+=step) {
    const f = (y-h)/(centre-h)
    const r = trunk*(1.08-.49*f+.54*Math.exp(-f*22))
    ring(7, stem(y), y, z, r, r, step, (p,c) => {
      const a = art.U(p[0],p[2],p[1]), b = art.V(y,p[2])
      const paint = art.layer(a,b)===7 && b>bottom ? art.rgb(a,b) : bark
      return tint(mix(bark,paint,.58),.92-.31*c+.11*sin(2*p[2]+f*7))
    })
  }
  for (let i=0; i<7; i++) {
    const a = i*2.4+u, c = cos(a), s = sin(a)
    const y = low-(low-h)*(.1+.27*rand())
    const start = [stem(y),y,z]
    const joint = [stem(low)+c*rx*.29,low+rx*(.04+.1*rand()),z+s*rx*.28]
    const end = [stem(low)+c*rx*.67,low+rx*(.28+.26*rand()),z+s*rx*.56]
    line(7,start,joint,trunk*1.29,bark)
    line(7,joint,end,trunk*.84,tint(bark,1.12))
    line(7,joint,[end[0]-rx*.21*s,end[1]+19*unit,end[2]+rx*.21*c],trunk*.55,bark)
    // Small irregular masses break up the skyline around the lower limbs.
    const bunch = rx*(.20+.12*rand())
    const rows = ceil(PI*bunch/(4.3*detail*leaf))
    for (let j=0; j<=rows; j++) {
      const b = PI*(j/rows-.5)
      const r = bunch*cos(b)
      ring(7,end[0],end[1]+bunch*sin(b),end[2],r,r,4.3*detail*leaf,
        (p,east) => tint(art.pigment(7,art.U(p[0],p[2],p[1])+6*(rand()-.5),3+9*rand()),
          .91+.17*sin(b)-.16*east+.11*rand()), t=>1+.117*sin(5*t+3*b))
    }
  }

  // Spend strokes by distance along the meridian. The sunlit upper
  // branches use broader marks than the lace of leaves over the walkers.
  const spacing = detail*4.68*unit
  const rows = ceil(PI*hypot(ry,rx)*Math.SQRT1_2/spacing)
  for (let row=0; row<=rows; row++) {
    const b = PI*(row/rows-.5)
    const r = max(.5,rx*cos(b)*(1-.11*sin(b)))
    const y = centre+ry*sin(b)
    const step = spacing*(.83+.27*clamp01((y-low)/ry))
    ring(7,stem(Math.min(y,centre)),y,z,r,r*.86,step,(p,c,s) => {
      const clump = cos(b)*(sin(8*c+5*s+4*b+u)+.49*cos(13*s-8*b))
      p[1] += rx*.16*clump
      p[0] += c*r*.057*clump
      p[2] += s*r*.052*clump
      const a = art.U(p[0],p[2],p[1]), v = art.V(p[1],p[2])
      const local = v>0 && v<22 && art.layer(a,v)===7
      const pigment = local ? art.rgb(a,v) : art.pigment(7,u+14*(rand()-.5),2+9*rand())
      const light = 1.01+.23*sin(b)+cos(b)*(-.19*c+.09*s)+.14*clump+.16*(rand()-.5)
      return tint(pigment,light)
    }, a => 1+.077*sin(7*a+4*b)+.044*cos(13*a-9*b)+.03*rand())
  }
  for (let j=0; j<240/detail**2; j++) {
    const a = x+unit*(rand()*51-4), b = z-.23*(a-x)+17*unit*(rand()-.5)
    const y = height(a,b)
    if (y>0) mark(3,[a,y+.6,b],mix([50,66,61],[89,99,60],rand()),1.9*detail*leaf)
  }
}

export const flotilla = [
  [7.65, 27.8, 34, 3.5, -.09, 45], [2.4, 29.6, 45, 4, .15],
  [17.6, 27.3, 51, 4, .12, 19], [21.35, 30.7, 34, 3.6, -.08, 17],
  [30.15, 26.1, 44, 4.5, .08, 29],
]

export function garden(scene) {
  const { art, height, ring, detail, rand } = scene
  for (const plan of grove) tree(scene,plan)
  const visitors = sites(scene)
  const pets = visitors.filter(site => isAnimal(site.pose))
  meadow(scene,(x,z) => hypot(x,z)+13 < radius(Math.atan2(z,x)) &&
    pets.every(p => hypot(x-p.x,z-p.z) > p.h*.7))
  walkers(scene,visitors)
  for (const args of flotilla) boat(scene,...args)

  // A broken line of low trees on the opposite bank.
  const step = detail * 3.6
  for (let x = -335; x <= 335; x += 24) {
    const z = -363 + 8 * sin(x * 0.08)
    const high = height(x, z) + 9 + 17 * rand()
    for (let y = 0; y < high; y += step) {
      const r = 19 * (1 - (y / high) ** 3)
      ring(2, x, y, z, r, r, step, p => art.pigment(2, art.U(p[0],p[2],p[1]), art.V(y, p[2])))
    }
  }
}
