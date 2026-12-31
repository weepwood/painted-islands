import { terrain, illumination } from './terrain.js'
import { buildings } from './village.js'
import { grove } from './grove.js'
import { currentsOverSky } from './currents.js'
import { heavens } from './sky.js'

export const orbitPeriod = 24

// Sampling is deterministic. Every point stores a position and an actual
// tangent in object space so brush direction rotates with its surface.
export function buildIsland({ source, point, rand, detail }) {
  const scene = { source, point, rand, detail, shade: illumination() }
  buildings(scene)
  grove(scene)
  terrain(scene)
  heavens(scene)
  currentsOverSky(scene)
}
