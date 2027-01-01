import { clamp01, field, mix, tint } from '../starry/terrain.js'

const { cos, sin, exp, max } = Math

// Paint the diagonal through the areas hidden by the picnic and skirts.
// These are construction coordinates on the hill, fixed through every orbit.
export function lawn(rgb,u,v,noise) {
  const edge = 61 + max(0, (55-u)*.31, (37-u)*.71+5.5) + .59*noise
  const shade = clamp01(.5+(v-edge)/2.1)
  const clearing = exp(-(((u-58)/13)**2+((v-85+.4*noise)/4.5)**2))
  const deep = clamp01((v-86)/10)
  const leaf = mix([48,79,74],[29,55,56],deep)
  const pool = mix(leaf,[124,126,104],clearing)
  const sun = mix([126,144,92],[174,169,94],clamp01((v-30)/22))
  const ground = mix(sun,pool,shade)
  const weight = .12+.19*shade+.14*deep
  return mix(rgb,tint(ground,1+.068*noise),weight)
}

export function seine(rgb,u,v,noise) {
  const foreground = clamp01((v-21)/23)
  const current = mix([144,169,181],[93,123,156],foreground)
  const gleam = .91+.039*noise+.06*cos(v*2+u*.21)
  return mix(tint(rgb,.92),tint(current,gleam),.27+.19*foreground)
}

// Short blades, seed heads and a few buttercups share the lawn draw.
// Keep a clear stretch through the centre. At eye level the near tufts
// break the skyline of the slope without placing a veil on the lens.
export function meadow(scene, clear) {
  const { point, rand, detail, height, art } = scene
  for (let i=0; i<1260/detail**1.55; i++) {
    const x = (rand()-.5)*692
    const near = i%3===0
    const z = near ? 361+rand()*41 : 335*rand()-37
    const base = height(x,z)
    if (base<2 || !clear(x,z) || field(x*.44,z*.48)<(near ? -.39 : .61)) continue
    const u = art.U(x,z,base), v = art.V(base,z)
    const sun = v<62 || (u<33 && v<72)
    const hue = sun ? [140,147,63] : [46,77,60]
    const scale = Math.sqrt(detail)/art.scale(z,base)
    const high = (near ? 5.4 : 2.1)*(1+rand())/art.scale(z,base)
    const lean = rand()-.5
    for (let j=0; j<4; j++) {
      const a = j*2.4+x
      const dx = .59*cos(a)+lean, dz = .55*sin(a)
      const h = high*(.59+rand()*.62)
      const stalk = [dx,1,dz]
      const segments = near ? 3 : 2
      for (let k=0; k<segments; k++) {
        const t = (k+.44)/segments
        const p = [x+dx*h*t,base+h*t,z+dz*h*t]
        const color = tint(hue,.77+.51*t+.27*(rand()-.5))
        point(3,p,color,stalk,1.87*h/segments,scale*(1.97-.86*t))
      }
      if (!j && rand()<.27) {
        const seed = sun ? [229,190,84] : [137,132,85]
        point(3,[x+dx*h,base+h,z+dz*h],seed,stalk,3.55*scale,1.65*scale)
      }
    }
  }
}
