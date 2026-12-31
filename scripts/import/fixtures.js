// Public, deterministic test cards. They exercise the local-file path
// without sending any actual portraits or private photographs to a server.
export const examples = ['landscape', 'portrait', 'building', 'abstract']

export function fixture(name) {
  const w = name === 'portrait' ? 640 : name === 'abstract' ? 800 : 960
  const h = name === 'portrait' ? 850 : name === 'abstract' ? 800 : 640
  const rgba = new Uint8ClampedArray(w * h * 4)
  const { sin, cos, abs, max, min } = Math
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / w, y = (j + 0.5) / h
      const oval = (cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1
      const box = (left, top, right, bottom) => x > left && x < right && y > top && y < bottom
      let rgb
      if (name === 'portrait') {
        rgb = [48 + 46 * y, 109 + 68 * y, 122 + 41 * y]
        const hair = [50, 35, 56], cheek = [232, 148, 98], skin = [254, 190, 135]
        if (oval(0.44, 0.41, 0.302, 0.307) || oval(0.26, 0.24, 0.15, 0.13)) rgb = hair
        if (box(0.414, 0.49, 0.568, 0.78)) rgb = [170, 81, 61]
        if (oval(0.54, 0.412, 0.205, 0.236)) rgb = x > 0.48 ? skin : cheek
        if (oval(0.52, 0.25, 0.193, 0.093) && y < 0.26 + 0.6 * (x - 0.51)) rgb = hair
        if (oval(0.369, 0.45, 0.06, 0.06)) rgb = cheek
        if (oval(0.547, 0.411, 0.059, 0.015) || oval(0.695, 0.411, 0.028, 0.014)) rgb = hair
        if (oval(0.628, 0.473, 0.026, 0.034)) rgb = cheek
        if (oval(0.607, 0.547, 0.042, 0.014)) rgb = [147, 50, 61]
        if (oval(0.36, 0.525, 0.033, 0.042)) rgb = [255, 212, 89]
        if (oval(0.49, 0.99, 0.36, 0.31)) rgb = [175 + 46 * x, 45 + 21 * x, 52]
        if (oval(0.49, 0.715, 0.146, 0.068)) rgb = [238, 120, 57]
        if (y > 0.82 && abs(0.49 - x) < (y - 0.82) * 0.55) rgb = [255, 189, 79]
      } else if (name === 'building') {
        rgb = y < 0.6 ? [69 + 113 * y, 142 + 95 * y, 172 + 58 * y] : [143, 132, 91]
        if (y > 0.6 && abs(x - 0.5) < 0.046 + 0.35 * (y - 0.6)) rgb = [215, 170, 127]
        for (const [cx, foot, scale] of [[0.18, 0.64, 0.65], [0.79, 0.71, 0.8], [0.46, 0.84, 1.35]]) {
          const u = (x - cx) / scale, v = (foot - y) / scale
          if (abs(u) < 0.134 && v > 0 && v < 0.34) {
            rgb = u < 0.066 ? [243, 208, 148] : [191, 128, 89]
            if (abs(u + 0.032) < 0.03 && v < 0.133 || abs(u + 0.032) < 0.069 &&
              abs(u + 0.032) > 0.026 && v > 0.21 && v < 0.28) rgb = [45, 59, 75]
          }
          if (v > 0.34 && v < 0.48 - 0.92 * abs(u)) rgb = [166, 59, 43]
        }
      } else if (name === 'landscape') {
        rgb = [76 + 270 * y, 125 + 120 * y, 169 + 10 * y]
        if (oval(0.72, 0.21, 0.071, 0.106)) rgb = [255, 215, 132]
        if (y > 0.42 - 0.15 * abs(sin(10 * x + 1)) + 0.016 * sin(59 * x)) rgb = [110, 111, 143]
        if (y > 0.46 - 0.09 * sin(x * 8) + 0.006 * cos(88 * x)) rgb = [41, 83, 102]
        if (y > 0.53) {
          const ripple = sin(208 * y + 1.5 * sin(25 * x))
          rgb = abs(x - 0.72) < 0.043 + 0.043 * ripple ? [250, 171, 99] : [72 + ripple * 9, 137, 152]
        }
        if (y > 0.76 + 0.16 * x + 0.08 * sin(6 * x)) rgb = [202, 126, 68]
        for (const [cx, foot, scale] of [[0.28, 0.84, 1], [0.39, 0.87, 0.68], [0.85, 0.93, 0.47]]) {
          const u = abs(x - cx) / scale, v = (foot - y) / scale
          if (u < 0.012 && v > 0 && v < 0.42) rgb = [86, 48, 44]
          if (v > 0.089 && v < 0.7 && u < (0.7 - v) * (0.163 + 0.02 * sin(v * 84)))
            rgb = x < cx ? [18, 56, 63] : [32, 86, 77]
        }
      } else {
        rgb = [236, 221, 194]
        if (oval(0.4, 0.41, 0.31, 0.31)) rgb = [214, 83, 62]
        if (box(0.19, 0.38, 0.84, 0.79)) rgb = [29, 80, 103]
        if (oval(0.64, 0.5, 0.2, 0.2)) rgb = [241, 177, 64]
        if (box(0.35, 0.29, 0.39, 0.91) || abs(y - 0.88 + 0.78 * x) < 0.022 && x > 0.16 && x < 0.86)
          rgb = [36, 34, 47]
      }
      const k = 4 * (j * w + i)
      const grain = 3 * sin(i * 42 + j * 71) + 2 * cos(i * 0.34 + j * 0.22)
      for (let c = 0; c < 3; c++) rgba[k + c] = min(255, max(0, rgb[c] + grain))
      rgba[k + 3] = 255
    }
  }
  return { w, h, rgba }
}
