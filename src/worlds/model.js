import { atlas } from './atlas.js'
import { geometry } from './geometry.js'
import { worlds, topography, terrain } from './terrain.js'
import { sky } from './sky.js'
import { garden } from './garden.js'
import { beacon } from './beacon.js'
import { river, quayLights } from './river.js'

const subjects = { garden, beacon, river }

export function buildWorld({ id, map, point, rand, detail }) {
  const world = worlds[id]
  const art = atlas(map, world, rand)
  const scene = {
    ...world, art, point,
    ...topography(world, art),
    ...geometry(point, rand, detail, id === 'river'),
  }
  if (id === 'river') scene.lights = quayLights(art)
  terrain(scene)
  sky(scene)
  subjects[id](scene)
  return scene.lights ? { ...world, lights: scene.lights } : world
}
