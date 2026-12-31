import { durations, pulseAt, transitionFor } from '/src/motion/timeline.js'
import { Stage } from '/src/stage.js'
import { Sound } from '/src/audio.js'
import { works } from '/src/paint.js'
import { measure } from '../depth/measure.js'
import { depthViews, settings, qualityViews, qualityPairs, qualityPhases, qualityName } from './settings.js'
const line = document.querySelector('p')
const stage = new Stage(document.getElementById('frame'))
stage.renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{throw new Error([gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment),gl.getProgramInfoLog(program)].filter(Boolean).join(" "))}
const { quality, depth, movie, orbit, fps, duration, frameCount } = settings(location.search.slice(1))
stage.samples = 724
if (quality) stage.resize(1000, 625, 1)
else if (depth) stage.resize(1600, 900, 1)
else stage.resize(orbit ? 1296 : 1080, orbit ? 1080 : 900, movie ? 1 : 1.4)
async function take(name, time, progress = 0) {
  const pulse=pulseAt(stage.family,progress)
  stage.draw(time, 1 / fps, progress, pulse)
  const bytes = await new Promise((resolve) => stage.canvas.toBlob(resolve, 'image/jpeg', 0.97))
  const response = await fetch('/capture/' + name, { method: 'POST', body: bytes })
  if (!response.ok) throw Error('导出失败 ' + response.status)
  line.textContent = '已导出 ' + name + ' · ' + stage.current.count + ' 笔'
}
async function run() {
  const scene = (i, flat = false) => stage.prepare(works[i], flat)
  if (quality) {
    for (const [i, work] of works.entries()) {
      stage.setCurrent(await scene(i))
      const pitch = stage.current.world?.pitch
      for (const [name, degrees, tilt = 0, zoom = 1] of qualityViews) {
        const offset = pitch ? Math.max(.11 - pitch, Math.min(1.08 - pitch, tilt)) : tilt
        stage.angle.set(degrees * Math.PI / 180, offset)
        stage.aim.copy(stage.angle)
        stage.zoom = stage.targetZoom = zoom
        stage.noteInteraction()
        await take(work.id + '-' + name, 1.6)
      }
    }
    for (const [i, j, flat = false] of qualityPairs) {
      stage.setCurrent(await scene(i))
      stage.frameOrbit(0, true)
      stage.draw(1.6, 0)
      const next = await scene(j, flat)
      stage.transition(next, transitionFor(stage.current, next))
      for (const phase of qualityPhases) await take(qualityName(i, j, phase), 1.6, phase)
      stage.setCurrent(next)
    }
  } else if (depth) {
    const survey = {}
    for (const [i, work] of works.entries()) {
      stage.setCurrent(await scene(i))
      survey[work.id] = measure(stage.current)
      for (const [name, yaw, pitch, zoom] of depthViews) {
        stage.angle.set(yaw, pitch)
        stage.aim.copy(stage.angle)
        stage.zoom = stage.targetZoom = zoom
        stage.noteInteraction()
        await take('depth-' + work.id + '-' + name, 0)
      }
    }
    const report = document.createElement('pre')
    report.textContent = JSON.stringify(survey, null, 2)
    document.body.appendChild(report)
  } else if (!movie) {
    for (const [i, work] of works.entries()) {
      stage.setCurrent(await scene(i))
      await take(work.id, 1.6)
    }
    stage.setCurrent(await scene(0, true))
    await take('canvas', 1)
    stage.setCurrent(await scene(0))
    stage.aim.set(0.176, 0.11)
    stage.angle.copy(stage.aim)
    await take('turn', 4)
    for (let i = 0; i < 10; i++) {
      stage.aim.set(i < 8 ? (i * Math.PI) / 4 : Math.PI * 0.61, i === 8 ? 0.56 : i === 9 ? -0.62 : 0)
      stage.angle.copy(stage.aim)
      await take(i === 8 ? 'above' : i === 9 ? 'below' : 'view-' + i * 45, 0)
    }
    stage.aim.set(0, 0)
    stage.angle.set(0, 0)
    stage.transition(await scene(3), 1)
    await take('swirl', 4, 0.51)
    await take('turn-in', 3.3, 0.31)
    await take('turn-out', 4.7, 0.69)
    stage.setCurrent(await scene(1))
    stage.transition(await scene(0),3)
    await take('ribbon', 3.6, 0.5)
    await take('wake', 4.4, 0.74)
    stage.setCurrent(await scene(0))
    stage.transition(await scene(1), 0)
    await take('cloud', 4, 0.34)
    await take('rain', 6, 0.671)
    await take('lift', 3, 0.176)
    await take('break', 2, 0.102)
    await take('gather', 3.5, 0.235)
    await take('fall', 5, 0.52)
    await take('land', 7, 0.82)
  } else {
    const shots = orbit
      ? []
      : [
          [68, 1, 0],
          [298, 2, 0],
          [533, 3, 3],
          [661, 3, 2, true],
        ].map(([start, destination, family, flat]) =>
          [start, Math.round(durations[family] * fps), destination, family, flat])
    const context = new OfflineAudioContext(1, duration * 48000, 48000)
    const sound = new Sound()
    sound.start(context)
    sound.enabled = true
    for (let i = 0; i < frameCount; i++) {
      const shot = shots.find(([start, length]) => i >= start && i < start + length)
      let pulse = 0
      if (shot) {
        const t = (i - shot[0]) / shot[1]
        pulse = pulseAt(shot[3],t)
      }
      sound.update(pulse, false, i / fps)
    }
    const audio = await context.startRendering()
    const sent = await fetch('/capture/wind', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: audio.getChannelData(0).buffer,
    })
    if (!sent.ok) throw Error('导出环境声失败')
    stage.setCurrent(await scene(0))
    let worldTime = 0
    for (let i = 0; i < frameCount; i++) {
      let progress = 0
      if (orbit) {
        const yaw = (2 * Math.PI * i) / frameCount
        stage.aim.set(yaw, 0.08 * Math.sin(2 * yaw) + 0.025 * (1 - Math.cos(yaw)))
        stage.angle.copy(stage.aim)
      }
      for (const [start, length, destination, family, flat = false] of shots) {
        if (i === start) stage.transition(await scene(destination, flat), family)
        if (i === start + length) stage.setCurrent(stage.arriving)
        if (i >= start && i < start + length) progress = (i - start) / length
      }
      await take(String(i).padStart(4, '0'), worldTime, progress)
      if (!stage.arriving) worldTime += 1 / fps
    }
  }
  line.textContent = '已完成全部导出'
}
run().catch((e) => {
  line.textContent = String(e)
  console.error(e)
})
