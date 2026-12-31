const storageKey = 'painted-islands.quality'
const choices = ['auto', 'high', 'low']

export function readQuality(location) {
  const override = new URLSearchParams(location.search).get('quality')
  if (choices.includes(override)) return override
  try {
    const saved = localStorage.getItem(storageKey)
    if (choices.includes(saved)) return saved
  } catch { /* Storage may be blocked, especially for file: pages. */ }
  return 'auto'
}

export function saveQuality(choice) {
  let saved = false
  try {
    localStorage.setItem(storageKey, choice)
    saved = true
  } catch { /* Try to keep the choice in this URL instead. */ }
  try {
    const url = new URL(location.href)
    if (!saved || url.searchParams.has('quality')) {
      url.searchParams.set('quality', choice)
      history.replaceState(history.state, '', url)
    }
  } catch { /* A sandboxed document may allow only an in-memory choice. */ }
}

export function requestedTier(choice, coarse, device, slow) {
  if (choice !== 'auto') return choice
  const constrained = coarse && (device.deviceMemory <= 4 || device.hardwareConcurrency <= 4)
  return slow || constrained ? 'low' : 'high'
}

export const lowSamples = 360

export function pixelRatio(tier, width, height, ratio) {
  const low = tier === 'low'
  return Math.min(ratio, low ? 1 : 2, Math.sqrt((low ? 720000 : 3100000) / (width * height)))
}

// Sample uninterrupted presentation intervals, never the animation clock
// (which clamps dt). Cold uploads alone say little about sustained GPU speed.
export class FrameHealth {
  constructor() {
    this.slow = false
    this.resetWindow()
  }
  resetWindow() {
    this.previous = null
    this.count = this.late = this.severe = this.badWindows = 0
  }
  firstDraw(ms) {
    this.slowStart ??= ms >= 150
  }
  sample(now, active) {
    if (!active) {
      this.resetWindow()
      return false
    }
    if (this.slow) return false
    const previous = this.previous
    this.previous = now
    if (previous === null || now <= previous) return false
    const ms = now - previous
    this.severe = ms > 80 ? this.severe + 1 : 0
    if (ms > 34) this.late++
    if (++this.count === 24) {
      this.badWindows = this.late >= 6 ? this.badWindows + 1 : 0
      this.count = this.late = 0
    }
    // Latch for the page. A fast low tier is not evidence high will work.
    this.slow = this.badWindows >= (this.slowStart ? 1 : 2) || this.severe >= (this.slowStart ? 4 : 8)
    return this.slow
  }
}
