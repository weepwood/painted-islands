// Keep the original Web Audio ambience. Sound and light share the scene clock.
export class Sound {
  enabled = false
  start(source) {
    if (!this.context) {
      const context = source || new AudioContext()
      this.context = context
      this.master = context.createGain()
      this.master.gain.value = 0
      this.master.connect(context.destination)
      const ambient = context.createGain()
      ambient.gain.value = 0.012
      ambient.connect(this.master)
      for (const [i, hz] of [82.41, 123.47, 164.81].entries()) {
        const tone = context.createOscillator()
        tone.frequency.value = hz
        tone.detune.value = 4 * i - 4
        tone.connect(ambient)
        tone.start()
      }
      const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
      const samples = buffer.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const wind = context.createBufferSource()
      wind.buffer = buffer
      wind.loop = true
      this.filter = context.createBiquadFilter()
      this.filter.type = 'bandpass'
      this.gain = context.createGain()
      this.gain.gain.value = 0
      wind.connect(this.filter).connect(this.gain).connect(this.master)
      wind.start()
    }
    if (!source) this.context.resume()
  }
  toggle() {
    this.start()
    this.enabled = !this.enabled
    this.paused = undefined
    this.master.gain.setTargetAtTime(this.enabled ? 0.4 : 0, this.context.currentTime, 0.08)
    return this.enabled
  }
  update(pulse, paused, at) {
    if (!this.context || !this.enabled) return
    const now = at ?? this.context.currentTime
    if (this.paused !== paused) {
      this.paused = paused
      this.master.gain.setTargetAtTime(paused ? 0 : 0.4, now, 0.08)
    }
    this.gain.gain.setTargetAtTime(paused ? 0 : 0.16 * pulse, now, 0.065)
    this.filter.frequency.setTargetAtTime(150 + 1080 * pulse, now, 0.09)
  }
}
