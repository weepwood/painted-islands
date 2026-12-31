// Contours in percentages of the unframed painting. They select pigments
// for solid surfaces. Keep complete profiles even when another shape later
// covers part of a figure in the source.
export function contours(id, w, h, rgba) {
  const figures = []
  const ids = new Uint8Array(w * h)
  function shape(layer, path, foot) {
    const rows = []
    if (layer === 8) figures.push({ foot, rows })
    const xs = path.filter((_, i) => !(i % 2))
    const ys = path.filter((_, i) => i % 2)
    const top = Math.max(0, Math.floor(Math.min(...ys) * h / 100))
    const end = Math.min(h, Math.ceil(Math.max(...ys) * h / 100))
    const cuts = []
    for (let row = top; row < end; row++) {
      const y = 100 * (row + 0.5) / h
      cuts.length = 0
      for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
        if ((ys[i] > y) === (ys[j] > y)) continue
        cuts.push(xs[i] + (xs[j] - xs[i]) * (y - ys[i]) / (ys[j] - ys[i]))
      }
      cuts.sort((a, b) => a - b)
      for (let i = 0; i < cuts.length; i += 2) {
        const left = cuts[i], right = cuts[i + 1]
        if (layer === 8) rows.push([y, left, right])
        const start = Math.max(0, Math.ceil(w * left / 100 - 0.5))
        const stop = Math.min(w, Math.ceil(w * right / 100 - 0.5))
        ids.fill(layer, row * w + start, row * w + stop)
      }
    }
  }
  const all = [0,0, 100,0, 100,100, 0,100]
  if (id === 'garden') {
    garden(shape, all)
    if (rgba) alignFigures(ids, rgba, w, h)
  }
  if (id === 'beacon') honfleur(shape, all)
  if (id === 'river') rhone(shape, all)
  return { ids, figures }
}

// Nudge the hand-drawn sides of the figures onto nearby pigment edges.
// A vertical average rejects isolated dots. Never cross a second contour,
// or the background between two adjacent people could disappear.
function alignFigures(ids, rgba, w, h) {
  const radius = Math.round(0.012 * w)
  function light(k) {
    return (rgba[4 * k] + 2 * rgba[4 * k + 1] + rgba[4 * k + 2]) / 4
  }
  const strip = (k) => (light(k - w) + 2 * light(k) + light(k + w)) / 4
  for (let row = 1; row < h - 1; row++) {
    for (let x = radius + 2; x < w - radius - 2; x++) {
      const k = row * w + x
      const left = ids[k - 1], right = ids[k]
      if (left === right || (left !== 8 && right !== 8)) continue
      let edge = k, best = 25
      for (const sign of [-1, 1]) {
        for (let d = 0; d <= radius; d++) {
          const j = k + sign * d
          if (ids[sign < 0 ? j - 1 : j] !== (sign < 0 ? left : right)) break
          const score = Math.abs(strip(j + 1) + strip(j) - strip(j - 1) - strip(j - 2)) / 2 - 3 * d
          if (score > best) {
            best = score
            edge = j
          }
        }
      }
      const source = edge < k ? k : k - 1
      for (let j = Math.min(k, edge); j < Math.max(k, edge); j++) {
        ids[j] = ids[source]
      }
      x += Math.max(0, edge - k)
    }
  }
}

function garden(shape, all) {
  shape(3, all)
  // The Seine narrows to a point beyond the parasol in the middle distance.
  shape(4, [0,16, 39,15, 68,17, 58,23, 42,27, 31,31, 22,34, 16,39, 11,48, 8,57, 0,61])
  shape(1, [0,0, 17,0, 13,15, 0,15])
  shape(2, [0,10, 3,8, 5,8, 8,12, 17,12, 29,15, 46,14, 65,16, 64,18, 40,16, 21,19, 0,17])
  const boat = path => shape(9, path)
  boat([5,24, 7.8,17, 9.3,23, 11,23, 10,24.5, 5,24.5])
  boat([0,25, 3,25, 4,27, 7,28, 6,30, 0,29])
  boat([12,25, 16,25, 18,23, 19,25, 22,26, 21,27, 14,27])
  boat([20,30, 21,27, 22,30, 26,30, 25,31.5, 19,31.5])
  boat([27,25, 30,20, 31,25, 35,26, 31,26.7, 26,26])
  // Overlapping high canopies and the vertical intervals between their trunks.
  shape(7, [12,0, 100,0, 100,29, 90,24, 76,20, 71,17, 68,21, 61,17, 58,19, 53,16, 42,15, 35,13, 28,15, 24,21, 17,21, 14,16])
  shape(7, [24,11, 25,14, 25,33, 24,34])
  shape(7, [37,0, 55,0, 55,14, 53.6,17, 53,37, 51.9,37, 52,16, 48,14, 43,13, 39,14])
  shape(7, [59,0, 64,0, 63.5,9, 65,20, 65,33, 63,34, 62,18, 61,9])
  shape(7, [66,0, 83,0, 82,23, 76,19, 75.8,36, 74.8,36, 74,18, 68,16])
  shape(7, [91,0, 100,0, 100,33, 98,34, 97,29, 97,50, 95,50, 94,27, 92,21])

  const person = (foot, path) => shape(8, path, foot)
  // Small upright figures along the receding bank.
  for (const [x, top, half, foot] of [
    [35,23.5,1.8,32], [40.7,22.5,1,31], [67,21,1.3,34], [72,30,1.7,40],
    [21,29,1.1,39], [38,30,1.4,41], [31,35,2.8,41], [16.6,39,2.2,55],
    [26.5,41,1.7,56], [32,46,1.8,58], [59,43,1.7,61], [67,42,1.9,61],
  ]) {
    person(foot, [x-half,top, x+half,top, x+half*.55,top+3, x+half,foot, x-half,foot, x-half*.55,top+3])
  }
  person(40, [53,36, 55,33, 59,35, 63,38, 62,41, 56,41])
  // Red parasol, walking woman and the white dress in the pool of sunlight.
  person(56, [43,18, 45,14, 49,11.8, 52,13, 54.5,18, 51,18, 50,21, 52,25, 51,34, 54,54, 47,56, 46,51, 47.5,34, 46,26, 48,22, 48,17])
  person(56, [43,44, 45,42, 46.5,44, 46,46, 47.1,54, 46,56.5, 43,56, 42.4,49, 44,46])
  person(60, [5,39, 7,35, 8.3,32, 10,35, 9.2,42, 11,45, 12.6,58, 10,60, 7,58, 7.5,46, 5,43])
  person(64, [15,55, 18,52, 22,52, 24,60, 21,64, 19,57, 16,58])
  // The reclining group, the black dog and the small monkey in the shade.
  person(83, [8,82, 13,73, 16,68, 19,66, 20,60, 23,60, 24,65, 27,69, 30,79, 27,84, 15,83])
  person(85, [28,83, 31,74, 31,66, 34,63, 36,65, 36,71, 39,81, 36,85])
  // Exclude the thin, high tail and all four paws from grass donors.
  person(87, [37,82, 39,74, 42,71, 45,69, 46,69, 49,65, 50,65, 47.5,71,
    48.5,84, 44,85, 43,87, 38,87])
  person(92, [0,81, 12,77, 16,78, 22,79, 24,74, 28,75, 30,86, 27,92, 9,92, 0,89])
  person(95, [63,87, 66,85, 68,90, 72,91, 73,95, 69,97, 65,94])

  // Profile of the top hat and coat, then the parasol, face, bustle and hem.
  person(82, [77,19, 78,13, 80,11, 83,12, 84,19, 82,24, 83,27, 84,41, 82,53, 81,82, 77,82, 77,61, 74,52, 74,42, 76,37, 78,32, 79,26, 77,24])
  person(88, [81,13, 85,9.2, 88,9, 91,11, 93.6,17, 94,27, 90,24, 88,23, 87.2,28, 89,35, 88,41, 92,47, 93,60, 94,80, 92,87, 83,87, 78.6,82, 79,64, 80.5,49, 84,41, 82.5,33, 83,26, 82,23, 84,18])
}

function honfleur(shape, all) {
  shape(1, all)
  shape(2, [0,38, 8,36, 22,39, 46,39, 70,37, 100,34, 100,43, 0,44])
  shape(4, [0,42, 46,43, 61,42, 37,53, 0,64])
  shape(3, [0,64, 37,53, 61,42, 100,41, 100,100, 0,100])
  shape(5, [0,91, 20,85, 34,84, 49,80, 75,83, 100,75, 100,100, 0,100])
  shape(6, [41,45, 42.5,38, 42.7,8, 44,6, 44,2, 45,.5, 46.5,3, 46.5,7, 47,8, 47.6,38, 48,43, 55,44, 54,47, 43,46])
  shape(10, [43,6, 44,2, 45,1, 46.7,3, 46.7,7])
  // Open timber pier. Leave water and sand visible through the gaps.
  const pier = path => shape(6, path)
  pier([67,41, 70,26, 76,17, 77,11, 100,11, 100,51, 91,45, 86,44, 82,50, 74,52, 71,47, 66,46])
  pier([81,53, 99,54, 99,57, 81,57])
  for (const [x, foot, skew] of [[71,70,0], [73,68,1.5], [76,66,-1], [80,68,1], [82,67,2], [97,65,1]]) {
    pier([x,43, x+1.8,43, x+1.8+skew,foot, x+skew,foot])
  }
}

function rhone(shape, all) {
  shape(1, all)
  shape(4, [0,46, 100,46, 100,100, 0,100])
  shape(6, [0,38, 10,40, 16,43, 21,41, 36,42, 58,42, 73,46, 80,45, 95,40, 100,39, 100,50, 82,51, 67,48, 58,47, 44,49, 12,53, 0,52])
  for (const [x, y, r] of [[3,18,1.4], [38.5,11.5,2], [47.5,13,2], [55,16,2.2], [62,22,2], [69,20,2], [68,11,1.4], [86,31,1.5]]) {
    shape(10, [x-r,y, x,y-1.5*r, x+r,y, x,y+1.5*r])
  }
  shape(5, [0,100, 15,90, 38,81, 52,77, 65,76, 78,80, 92,86, 100,90, 100,100])
  shape(9, [4,75, 7,71, 21,69, 32,68, 29,71, 18,73])
  shape(9, [26,79, 31,73, 48,70, 53,72, 50,76, 39,77, 33,81])
  shape(9, [43,75, 59,73, 70,74, 68,78, 58,81, 49,81])
  shape(8, [72,84, 74,82, 75,83, 75,86, 77,89, 76,94, 75,99, 72,98, 73,94, 72,91], 98)
  shape(8, [76,88, 77,85, 79,84, 80,86, 80,89, 81,91, 82,98, 78,98, 77,93, 76,91], 97)
}
