import { advance, durations, pulseAt, redirect, reducedDuration, transitionFor } from './motion/timeline.js'
import { galleryBytes, localArtwork } from './import/local.js'
import { localPreview } from './import/preview.js'
import { asset } from './assets.js'
import './style.css'
import { Stage } from './stage.js'
import { orbitPeriod } from './starry/model.js'
import { Sound } from './audio.js'
import { works, clamp, themeFor } from './paint.js'

const byId = (id) => document.getElementById(id)
const stageElement = byId('stage'),
  mainElement = document.querySelector('main'),
  dialog = byId('gallery'),
  message = byId('status')
const two = (n) => String(n).padStart(2, '0')
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
const sleepFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
const sound = new Sound()
const seek = byId('seek')
const orbit = byId('orbit')
const orbitTools = byId('orbit-tools')
const viewpoints = byId('viewpoints')
const viewButtons = [...viewpoints.querySelectorAll('[data-yaw]')]
const dwell = 11
let stage,
  index = 0,
  flat = false,
  busy = true,
  transition,
  playing = false,
  paused = false
let elapsed = 0,
  pulse = 0,
  rest = 0,
  lastTime = 0,
  noticeTimer,
  loading = null,
  queued = null,
  idleTimer

function mixRgb(a, b, t) {
  const left = a.split(',').map(Number)
  const right = b.split(',').map(Number)
  // CSS consumes these channels as rgb(var(--accent-rgb) / alpha).
  return left.map((value, i) => Math.round(value + (right[i] - value) * t)).join(' ')
}
function applyTheme(from, to = from, amount = 1) {
  const a = themeFor(from), b = themeFor(to)
  const accentRgb = mixRgb(a.accentRgb, b.accentRgb, amount)
  const inkRgb = mixRgb(a.inkRgb, b.inkRgb, amount)
  const panelRgb = mixRgb(a.panelRgb, b.panelRgb, amount)
  const fogRgb = mixRgb(a.fogRgb, b.fogRgb, amount)
  mainElement.style.setProperty('--accent-rgb', accentRgb)
  mainElement.style.setProperty('--accent', `rgb(${accentRgb})`)
  mainElement.style.setProperty('--gold', `rgb(${accentRgb})`)
  mainElement.style.setProperty('--ink-rgb', inkRgb)
  mainElement.style.setProperty('--ink', `rgb(${inkRgb})`)
  mainElement.style.setProperty('--panel-rgb', panelRgb)
  mainElement.style.setProperty('--panel', `rgb(${panelRgb})`)
  mainElement.style.setProperty('--fog-rgb', fogRgb)
  mainElement.style.setProperty('--fog', `rgb(${fogRgb})`)
  mainElement.dataset.theme = b === a ? from.id : amount < 0.5 ? from.id : to.id
}

const idleDelay = 4200
function wakeControls() {
  stage?.noteInteraction()
  mainElement.classList.remove('ui-idle')
  clearTimeout(idleTimer)
  if (!reduced && !dialog.open && !viewpoints.open)
    idleTimer = setTimeout(() => {
      if (!dialog.open && !viewpoints.open && !mainElement.querySelector(':focus-visible'))
        mainElement.classList.add('ui-idle')
    }, idleDelay)
}

function notice(text, duration = 0) {
  clearTimeout(noticeTimer)
  message.textContent = text
  message.hidden = !text
  if (duration) noticeTimer = setTimeout(() => notice(''), duration)
}
function label(i, plane, animate = true, theme = true) {
  const work = works[i]
  if (theme) applyTheme(work)
  byId('number').textContent = two(i + 1)
  byId('total').textContent = two(works.length)
  const meta = document.querySelector('.meta')
  meta.style.setProperty('--position', ((i + 1) / works.length) * 100 + '%')
  meta.classList.toggle('long', work.title.length > 18)
  byId('title').textContent = work.title
  const credit = byId('credit')
  credit.replaceChildren()
  for (const text of [work.zh, work.artist, work.year].filter(Boolean)) {
    if (credit.childElementCount === 0) {
      const primary = document.createElement('span')
      primary.textContent = text
      credit.append(primary)
    } else {
      const sep = document.createElement('b')
      sep.textContent = '·'
      credit.append(sep, document.createTextNode(text))
    }
  }
  if (animate && !reduced)
    meta.animate(
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 610, easing: 'cubic-bezier(.18,.72,.25,1)' },
    )
  selectMode(plane)
  stageElement.setAttribute(
    'aria-label',
    work.zh + (plane ? '，原画粒子' : '，粒子浮岛') + '。拖动旋转，滚轮放大后拖动平移，双击复位',
  )
}
function playState() {
  const active = !paused && (playing || !!transition)
  byId('play').setAttribute('aria-pressed', active)
  byId('play').setAttribute('aria-label', active ? '暂停动画' : paused ? '继续动画' : '自动播放')
  byId('play').title = byId('play').getAttribute('aria-label') + ' (空格)'
}
function toggleOrbit() {
  if (!stage.canOrbit) return
  stage.turning = !stage.turning
  if (stage.turning) {
    playing = false
    paused = false
    playState()
  }
}
function orbitState(dt, halted) {
  const hidden = busy || !stage.canOrbit
  if (orbitTools.hidden !== hidden) orbitTools.hidden = hidden
  if (hidden) return
  if (!halted && stage.turning) stage.aim.x += (dt * 2 * Math.PI) / orbitPeriod
  const label = stage.turning ? '暂停环绕' : '自动环绕'
  if (orbit.getAttribute('aria-label') !== label) {
    orbit.setAttribute('aria-pressed', stage.turning)
    orbit.setAttribute('aria-label', label)
    orbit.title = label + ' (O) · 拖动自由旋转'
  }
  const degrees = stage.yawDegrees
  const text = degrees || stage.turning ? degrees + '°' : '360°'
  if (byId('angle').textContent !== text) byId('angle').textContent = text
}
function showViews() {
  wakeControls()
  if (busy || !stage.canOrbit || dialog.open) return
  const degrees = stage.yawDegrees
  byId('view-angle').textContent = degrees + '°'
  for (const [i, button] of viewButtons.entries()) {
    button.querySelector('.view-label').textContent = stage.current.work.views[i]
    const preview = button.querySelector('.view-preview')
    const scene = stage.current
    if (scene.imported) {
      scene.previews ??= []
      scene.previews[i] ??= localPreview(scene, Number(button.dataset.yaw) * Math.PI / 180)
      preview.style.backgroundImage = 'url(' + scene.previews[i] + ')'
      preview.style.backgroundSize = 'cover'
    } else {
      preview.style.backgroundImage = ''
      preview.style.backgroundSize = ''
    }
    const current = Number(button.dataset.yaw) === degrees
    button.setAttribute('aria-current', current)
    button.autofocus = current
  }
  viewpoints.showModal()
}
function chooseView(button) {
  if (busy || !stage.canOrbit || dialog.open) return
  if (viewpoints.open) viewpoints.close()
  stage.frameOrbit((Number(button.dataset.yaw) * Math.PI) / 180, reduced)
  playing = false
  rest = 0
  playState()
}
function togglePlay() {
  stage.turning = false
  if (transition || paused) paused = !paused
  else if (playing) {
    playing = false
    paused = true
  } else {
    playing = true
    rest = dwell - 3
  }
  if (!transition && !paused) playing = true
  playState()
}

async function change(i, plane = flat) {
  if (!stage?.current) return
  // A local image can finish decoding while the view picker is open.
  if (viewpoints.open) viewpoints.close()
  if (busy) {
    queued = { i, flat: plane }
    return
  }
  if (transition) {
    Object.assign(transition, redirect(transition, { i: index, flat }, i, plane))
    paused = false
    selectMode(destination().flat)
    playState()
    return
  }
  if (index === i && flat === plane) {
    stage.reset()
    return
  }
  busy = true
  loading = { i, flat: plane }
  paused = false
  try {
    const next = await stage.prepare(works[i], plane)
    const family = transitionFor(stage.current, next)
    transition = {
      i,
      flat: plane,
      family,
      progress: 0,
      duration: reduced ? reducedDuration : durations[family],
      direction: 1,
      pending: null,
      labelled: false,
    }
    mainElement.dataset.transitionFamily = String(family)
    stage.transition(next, family)
    seek.hidden = false
    setProgress(0)
    selectMode(plane)
    playState()
    rest = 0
  } catch (error) {
    console.error(error)
    notice('这幅画加载失败，请重试', 3200)
    playing = false
    playState()
  } finally {
    loading = null
    busy = false
    if (queued) {
      const pending = queued
      queued = null
      change(pending.i, pending.flat)
    }
  }
}
function selectMode(plane) {
  byId('painting').setAttribute('aria-pressed', plane)
  byId('island').setAttribute('aria-pressed', !plane)
}
function destination() {
  return queued ?? loading ?? transition?.pending ?? (transition?.direction === 1 ? transition : { i: index, flat })
}
function finish() {
  const { direction, pending } = transition
  if (direction === 1) {
    stage.setCurrent(stage.arriving)
    index = transition.i
    flat = transition.flat
  } else {
    stage.setCurrent(stage.current)
  }
  transition = null
  delete mainElement.dataset.transitionFamily
  label(index, flat, false)
  seek.hidden = true
  rest = pulse = 0
  playState()
  if (pending) change(pending.i, pending.flat)
}
function move(direction) {
  const target = destination()
  change((target.i + direction + works.length) % works.length, target.flat)
}
function setProgress(t, manual = false) {
  const tr = transition
  if (!tr) return
  tr.progress = clamp(t, 0, 1)
  applyTheme(works[index], works[tr.i], tr.progress)
  const showNext = tr.progress >= .5
  if (showNext !== tr.labelled) {
    label(showNext ? tr.i : index, showNext ? tr.flat : flat, !manual && tr.i !== index, false)
    tr.labelled = showNext
    selectMode(destination().flat)
  }
  pulse = reduced ? 0 : pulseAt(tr.family, tr.progress)
  if (!manual) seek.value = Math.round(tr.progress * 1000)
  seek.style.setProperty('--played', tr.progress * 100 + '%')
  seek.setAttribute('aria-valuetext', Math.round(tr.progress * 100) + '%')
  stage.dirty = true
  if (!manual && tr.progress === (tr.direction === 1 ? 1 : 0)) finish()
}
function render(now) {
  const dt = lastTime ? clamp((now - lastTime) * 0.001, 0, 0.1) : 0
  lastTime = now
  const obscured = dialog.open || viewpoints.open || document.hidden
  const halted = paused || obscured
  orbitState(dt, halted)
  if (!halted) {
    if (!transition) elapsed += dt
    pulse = 0
    if (transition) {
      setProgress(advance(transition, dt))
    } else if (playing && !busy) {
      rest += dt
      if (rest >= dwell) move(1)
    }
  }
  const progress = transition?.progress || 0
  sound.update(pulse, halted)
  if (obscured) {
    requestAnimationFrame(render)
    return
  }
  byId('play').style.setProperty('--progress', 1 - (transition ? progress : playing ? rest / dwell : 0))
  byId('home').hidden = stage.targetZoom === 1 && stage.aim.lengthSq() < 0.001
  stageElement.classList.toggle('detail', stage.targetZoom > 1.12)
  if ((!paused && !reduced) || stage.dirty || !stage.cameraSettled)
    stage.draw(reduced ? 0 : elapsed, dt, progress, pulse)
  requestAnimationFrame(render)
}

function browse() {
  wakeControls()
  const list = byId('list')
  list.replaceChildren()
  works.forEach((work, i) => {
    const button = document.createElement('button')
    button.setAttribute('aria-current', i === destination().i)
    const preview = document.createElement('div')
    preview.className = 'preview'
    const image = new Image()
    image.alt = ''
    image.loading = 'lazy'
    image.src = work.url || asset('artworks/' + work.file + '.jpg')
    if (work.id === 'garden') preview.style.setProperty('--crop', 1.25)
    preview.append(image)
    const title = document.createElement('strong'),
      caption = document.createElement('small')
    title.textContent = work.url ? work.title : work.zh
    caption.textContent = work.url ? '本地导入' : work.artist + ' · ' + work.year
    button.append(preview, title, caption)
    button.onclick = () => {
      dialog.close()
      change(i, destination().flat)
    }
    list.append(button)
  })
  dialog.showModal()
}

let importedBytes = 0
let importing = false
async function importFile(file) {
  if (!file || importing) return
  importing = true
  notice('正在生成三维笔触…')
  try {
    const custom = await localArtwork(file, 'local-' + works.length, galleryBytes - importedBytes)
    importedBytes += custom.bytes
    works.push(custom)
    byId('total').textContent = two(works.length)
    notice('')
    await change(works.length - 1, false)
  } catch (error) {
    notice(error.message, 3200)
  } finally {
    importing = false
  }
}

function bind() {
  wakeControls()
  orbit.onclick = toggleOrbit
  byId('views').onclick = showViews
  byId('close-views').onclick = () => viewpoints.close()
  viewpoints.onclose = wakeControls
  viewpoints.onclick = (e) => {
    if (e.target === viewpoints) viewpoints.close()
  }
  for (const button of viewButtons) button.onclick = () => chooseView(button)
  seek.oninput = () => {
    if (!transition) return
    paused = true
    setProgress(seek.valueAsNumber / 1000, true)
    playState()
  }
  seek.onpointerup = () => seek.blur()
  byId('next').onclick = () => move(1)
  byId('prev').onclick = () => move(-1)
  byId('play').onclick = togglePlay
  byId('island').onclick = () => change(destination().i, false)
  byId('painting').onclick = () => change(destination().i, true)
  byId('home').onclick = () => stage.reset()
  byId('all').onclick = browse
  byId('close').onclick = () => dialog.close()
  dialog.onclose = wakeControls
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
  byId('import').onclick = () => byId('input').click()
  byId('add').onclick = () => {
    dialog.close()
    byId('input').click()
  }
  byId('input').onchange = (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    importFile(file)
  }
  byId('audio').onclick = () => {
    try {
      const on = sound.toggle()
      byId('audio').setAttribute('aria-pressed', on)
      byId('audio').title = on ? '关闭声音' : '打开声音'
      byId('audio').setAttribute('aria-label', byId('audio').title)
    } catch {
      notice('此浏览器无法启用声音', 2300)
    }
  }
  byId('full').hidden = !document.fullscreenEnabled
  byId('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notice('当前页面无法进入全屏', 2200)
    }
  }
  window.onkeydown = (e) => {
    wakeControls()
    if (dialog.open || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing) return
    const view = viewButtons.find((button) => button.getAttribute('aria-keyshortcuts') === e.key)
    if (view && !e.shiftKey) return chooseView(view)
    if (viewpoints.open) return
    if (e.target === seek && e.key.startsWith('Arrow')) return
    if (e.key.toLowerCase() === 'o') toggleOrbit()
    if (e.key.toLowerCase() === 'a') stage.turn(-Math.PI / (e.shiftKey ? 2 : 12))
    if (e.key.toLowerCase() === 'd') stage.turn(Math.PI / (e.shiftKey ? 2 : 12))
    if (e.key === 'ArrowRight') move(1)
    if (e.key === 'ArrowLeft') move(-1)
    if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      togglePlay()
    }
    if (e.key.toLowerCase() === 'v') change(destination().i, !destination().flat)
    if (e.key.toLowerCase() === 'r' || e.key === 'Escape') stage.reset()
    if (e.key.toLowerCase() === 'g') browse()
  }
  window.addEventListener('resize', () => stage.resize())
  document.addEventListener('fullscreenchange', () => {
    const note = document.fullscreenElement ? '退出全屏' : '进入全屏'
    byId('full').title = note
    byId('full').setAttribute('aria-label', note)
  })
  document.addEventListener('visibilitychange', () => {
    lastTime = performance.now()
    if (document.hidden) sound.update(0, true)
  })
  stageElement.ondblclick = () => stage.reset()
  stageElement.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      stage.zoomAt(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY)
    },
    { passive: false },
  )
  const fingers = new Map()
  let wakingTouch = false
  window.addEventListener('pointermove', wakeControls, { passive: true })
  window.addEventListener('pointerdown', wakeControls, { passive: true })
  function distance() {
    const [a, b] = fingers.values()
    return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
  }
  stageElement.onpointerdown = (e) => {
    if (!fingers.size) wakingTouch = e.pointerType === 'touch' && mainElement.classList.contains('ui-idle')
    fingers.set(e.pointerId, e)
    stageElement.setPointerCapture(e.pointerId)
  }
  // A wake-up tap can synthesize a click on a button that just became visible.
  stageElement.addEventListener('touchend', (e) => {
    if (wakingTouch && e.cancelable) e.preventDefault()
  }, { passive: false })
  stageElement.onpointermove = (e) => {
    const last = fingers.get(e.pointerId)
    if (!last) return
    const before = fingers.size === 2 ? distance() : 0
    fingers.set(e.pointerId, e)
    if (before) {
      const [a, b] = fingers.values()
      stage.zoomAt(distance() / before, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
    } else stage.drag(e.clientX - last.clientX, e.clientY - last.clientY, e.shiftKey)
  }
  stageElement.onlostpointercapture =
    stageElement.onpointercancel =
    stageElement.onpointerup =
      (e) => fingers.delete(e.pointerId)
  stage.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    notice('正在恢复图形上下文…')
  })
  stage.canvas.addEventListener('webglcontextrestored', () => {
    if (stage.flow) stage.flow.ready = false
    stage.dirty = true
    notice('')
  })
}
async function boot() {
  label(index, flat, false)
  await sleepFrame()
  try {
    stage = new Stage(stageElement)
    stage.setCurrent(await stage.prepare(works[0], false))
    stage.draw(0, 0, 0, 0)
    notice('')
    busy = false
    bind()
    requestAnimationFrame(render)
  } catch (error) {
    console.error(error)
    notice(stage ? '画作资源加载失败，请刷新重试' : '无法启动 WebGL 2，请检查浏览器硬件加速设置')
  }
}
boot()
