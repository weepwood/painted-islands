// Paste into DevTools on a fresh, visible gallery after the first island
// loads. No rendering overrides, telemetry, downloads or external dependencies.
(async () => {
  const get = id => document.getElementById(id)
  const canvas = document.querySelector('#stage canvas')
  const tier = () => document.querySelector('main').dataset.quality
  const busy = () => get('stage').getAttribute('aria-busy') === 'true' || !get('seek').hidden
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
  const round = n => Math.round(n * 100) / 100
  const summarize = intervals => {
    const sorted = intervals.slice().sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    const median = (sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2
    return {
      frames: intervals.length,
      medianMs: round(median),
      p95Ms: round(sorted[Math.ceil(sorted.length * .95) - 1]),
      maxMs: round(sorted.at(-1)),
    }
  }
  if (!canvas || busy() || document.hidden || !get('still').hidden || get('orbit-tools').hidden ||
      get('number').textContent !== '01' || get('angle').textContent !== '360°' ||
      get('play').getAttribute('aria-pressed') === 'true' || matchMedia('(prefers-reduced-motion:reduce)').matches)
    throw Error('请在普通动效下重新打开首幅浮岛，等画面就绪后再测。')
  const result = {
    requested: get('quality').value, tier: tier(), viewport: [innerWidth, innerHeight],
    dpr: devicePixelRatio, buffer: [canvas.width, canvas.height], losses: 0, switches: [],
  }
  let interrupted = false
  const stop = () => { interrupted = true }
  const lost = () => { result.losses++ }
  document.addEventListener('visibilitychange', stop)
  window.addEventListener('resize', stop)
  canvas.addEventListener('webglcontextlost', lost)
  async function record(intervals, action, pending) {
    const start = await frame()
    action()
    let last = start
    do {
      const now = await frame()
      if (interrupted || !get('recovery').hidden || !get('still').hidden || document.querySelector('dialog[open]'))
        throw Error('测试中断，请核对窗口、画作和图形上下文。')
      if (tier() !== result.tier) throw Error('测量中途切档，请固定画质后重测。')
      if (now - start > 120000) throw Error('单段测量超时。')
      intervals.push(now - last)
      last = now
    } while (pending(last - start))
    return round(last - start)
  }
  try {
    const orbit = [], changes = []
    const durationMs = await record(orbit, () => get('orbit').click(), elapsed => elapsed < 30000)
    get('orbit').click()
    result.orbit = { ...summarize(orbit), durationMs, losses: result.losses }
    console.info('环绕', result.orbit)
    for (let i = 0; i < 10; i++) {
      const before = get('number').textContent
      const intervals = []
      const elapsed = await record(intervals, () => get('next').click(),
        () => busy() || get('number').textContent === before)
      changes.push(...intervals)
      result.switches.push({ ...summarize(intervals), elapsed, to: get('number').textContent })
      console.info('切画', i + 1, result.switches.at(-1))
    }
    result.transitions = { ...summarize(changes), losses: result.losses - result.orbit.losses }
    return result
  } finally {
    document.removeEventListener('visibilitychange', stop)
    window.removeEventListener('resize', stop)
    canvas.removeEventListener('webglcontextlost', lost)
    if (get('orbit').getAttribute('aria-pressed') === 'true' && !get('orbit-tools').hidden)
      get('orbit').click()
    console.info('测量记录', JSON.stringify(result))
  }
})()
