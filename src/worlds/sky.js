import { clamp01, mix, tau, tint } from '../starry/terrain.js'

const { sin, cos, ceil, max, min, abs, PI } = Math

// A spherical sky turns with the island. Subdivide the patch visible in
// the painting, keeping the rest of the vault at a coarser angular pitch.
export function sky({ id, art, detail, mark, rand }) {
  const { skyU: U = art.U, skyV: V = art.V } = art
  const night = id === 'river', garden = id === 'garden'
  // A wider rear crop keeps the parasol on screen. Extend the garden
  // vault beyond the new corners while keeping its angular sampling cost.
  const radius = garden ? 844 : 648
  // Even the narrow portrait crop needs samples between the large canopy marks.
  const step = min(garden ? 15 : 16.25, (garden ? 9.55 : 6.7) * detail)
  // Interleave the coarsest garden rows so the shifted portrait crop
  // stays covered throughout the new range of viewing angles.
  const stagger = garden && step === 15
  const rows = ceil(PI * radius / step)
  for (let row = 0; row < rows; row++) {
    const latitude = PI * ((row + 0.5) / rows - 0.5)
    const cols = max(1, ceil(tau * radius * cos(latitude) / step))
    for (let col = 0; col < cols; col++) {
      const azimuth = tau * (col + (stagger && row%2 ? .5 : 0)) / cols
      const r = radius * cos(latitude)
      const x = r * sin(azimuth), z = -r * cos(azimuth)
      const v = V(radius * sin(latitude), z)
      const n = z < 0 && abs(x) < 335 && v > -5 && v < 49 ? (night ? 5 : 4) : 1
      for (let j = 0; j < n; j++) {
        for (let k = 0; k < n; k++) {
          const a = azimuth + tau / cols * ((j + 0.3 + 0.4 * rand()) / n - 0.5)
          const b = latitude + PI / rows * ((k + 0.3 + 0.4 * rand()) / n - 0.5)
          const p = [radius * cos(b) * sin(a), radius * sin(b), -radius * cos(b) * cos(a)]
          const u = U(p[0]), v = V(p[1], p[2])
          const inside = u >= 0 && u < 100 && v >= 0 && v < 100 && p[2] < 0
          const region = inside && art.layer(u, v)
          let rgb, layer = 1
          if (region === 1 || region === 10 && night) {
            rgb = art.rgb(u, v)
            layer = region
          } else if (garden) {
            const mist = .5 + .25 * sin(17*b + 2*sin(6*a)) + .13*cos(19*a - 9*b)
            rgb = mix(art.pigment(1, .7 + rand()*10, rand()*7.5), [234,225,195], mist * .59)
          } else {
            const t = clamp01(0.45 - p[1] / 310)
            const base = night ? mix([22, 44, 86], [68, 114, 150], t)
              : mix([106, 147, 161], [206, 213, 191], t)
            const wash = 0.97 + 0.07 * sin(6 * a + 17 * b) + 0.035 * sin(43 * b + 4 * cos(7 * a))
            const fallback = tint(base, wash)
            const fade = p[2] > 0 ? 1 : clamp01(max(0, -u, u - 100, -v, v - 43) / 18)
            rgb = fade === 1 ? fallback : mix(art.pigment(1, u, min(37, max(0, v))), fallback, fade)
            if (night && fade > 0.6 && rand() > 0.995 && b > -0.65) {
              rgb = [249, 209, 116]
              layer = 10
            }
          }
          // The translucent stipples of the sea mist are composited against
          // the dark gallery beyond the dome. Keep the original pale sky.
          if (id === 'beacon') rgb = tint(rgb, 1.047)
          const angle = night && inside ? art.angle(u, v) : 0.15 * sin(8 * a + b)
          mark(layer, p, rgb, step / n, [cos(a) * cos(angle), sin(angle), sin(a) * cos(angle)])
        }
      }
    }
  }
}
