import { asset } from './assets.js'

export class ArtworkError extends Error {}

// Image.decode() itself can't be aborted. Stop waiting immediately and keep
// a rejection handler on the original task in case it fails after a switch.
export async function abortable(task, signal) {
  if (!signal) return task
  let cancel
  const aborted = new Promise((_, reject) => {
    cancel = () => reject(signal.reason)
    if (signal.aborted) cancel()
    else signal.addEventListener('abort', cancel, { once: true })
  })
  try {
    return await Promise.race([task, aborted])
  } finally {
    signal.removeEventListener('abort', cancel)
  }
}

// Only bypass the browser's image cache on an explicit retry. Blob and
// embedded data URLs must stay byte-for-byte identical in the portable build.
export async function decodeImage(url, label, retry) {
  const image = new Image()
  image.src = retry && url?.startsWith('./') ? url + '?retry=' + Date.now() : url
  try {
    await image.decode()
    return image
  } catch {
    throw new ArtworkError(label + '无法加载或解码')
  }
}

// Plain images also work without WebGL or the particle decoder. The small
// copies have independent URLs and are requested only if the original fails.
export function artworkImage(work, ready, failed) {
  const image = new Image()
  image.alt = ''
  if (ready) image.onload = ready
  else image.loading = 'lazy'
  image.onerror = () => {
    image.onerror = failed || null
    if (work.url) failed?.()
    else image.src = asset('fallback/' + work.id + '.jpg')
  }
  image.src = work.url || asset('artworks/' + work.file + '.jpg')
  return image
}

export function staticPainting(work) {
  return new Promise((resolve, reject) => {
    const image = artworkImage(work, () => resolve(image), () => reject(new ArtworkError('静态原画也无法加载')))
  })
}

// Timers alone can't reveal a hint while synchronous geometry blocks JS.
// Let the compositor handle the delay, including a motionless step for reduce.
export function loadingHint(element, reduced) {
  const delay = 160, minimum = 320
  let started, reveal, timer
  function hide() {
    if (element.hidden) return
    clearTimeout(timer)
    reveal?.cancel()
    element.hidden = true
    element.textContent = ''
  }
  return {
    show(title, phase) {
      clearTimeout(timer)
      const name = title.length > 16 ? title.slice(0, 12) + '…' : title
      element.textContent = name + ' · ' + phase
      if (!element.hidden) {
        if (performance.now() - started >= delay) reveal.finish()
        return
      }
      started = performance.now()
      element.hidden = false
      const timing = reduced
        ? { duration: delay, easing: 'steps(1, end)' }
        : { delay, duration: 100, fill: 'backwards' }
      reveal = element.animate([{ opacity: 0 }, { opacity: 1 }], timing)
      // Include time spent waiting for the first rendering opportunity.
      reveal.startTime = started
    },
    finish() {
      if (element.hidden) return
      const elapsed = performance.now() - started
      if (elapsed < delay || elapsed >= delay + minimum) hide()
      else timer = setTimeout(hide, delay + minimum - elapsed)
    },
    hide,
  }
}

// Resume in the task after painting. Don't wait indefinitely for a second
// frame if the renderer is saturated or the tab has been backgrounded.
export function allowHintPaint() {
  return new Promise(resolve => {
    const frame = requestAnimationFrame(() => {
      clearTimeout(limit)
      setTimeout(resolve, 0)
    })
    const limit = setTimeout(() => {
      cancelAnimationFrame(frame)
      resolve()
    }, 100)
  })
}
