import { Vector3 } from 'three'

/**
 * Procedural underwater soundscape built on the Web Audio API. Recordings placed
 * in `public/audio/` (ambience.mp3, whale-call.mp3) replace the synthesis.
 * Nothing is created before an explicit user gesture.
 */
class AudioEngine {
  private context: AudioContext | null = null
  private master!: GainNode
  private deepGain!: GainNode
  private deepFilter!: BiquadFilterNode
  private surfaceGain!: GainNode
  private callBus!: GainNode
  private callPan!: StereoPannerNode
  private noise!: AudioBuffer
  private callRecording: AudioBuffer | null = null
  private nextCall = 0
  private enabled = false
  private listener = { depth: 0, distance: 40, pan: 0, position: new Vector3() }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (enabled && !this.context) this.build()
    if (!this.context) return
    if (enabled) void this.context.resume()
    this.master.gain.setTargetAtTime(enabled ? 0.8 : 0, this.context.currentTime, enabled ? 1.2 : 0.15)
  }

  /** Called every frame with the listener's relation to the sea and the whale. */
  update(listener: Vector3, distance: number, pan: number) {
    const depth = -listener.y
    const ctx = this.context
    if (!ctx || !this.enabled) return
    this.listener.depth = depth
    this.listener.distance = distance
    this.listener.pan = pan
    this.listener.position.copy(listener)
    const now = ctx.currentTime
    const under = depth > 0
    this.surfaceGain.gain.setTargetAtTime(under ? Math.max(0, 0.05 - depth * 0.006) : 0.34, now, 0.2)
    this.deepGain.gain.setTargetAtTime(under ? 0.5 : 0.05, now, 0.3)
    this.deepFilter.frequency.setTargetAtTime(under ? Math.max(110, 420 - depth * 6) : 700, now, 0.4)
    this.callPan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, pan)), now, 0.5)
    this.callBus.gain.setTargetAtTime((under ? 1 : 0.15) * Math.min(1, 26 / Math.max(distance, 12)), now, 0.5)
    if (now > this.nextCall) {
      this.nextCall = now + 22 + Math.random() * 20
      this.whaleCall()
    }
  }

  /** A burst of short rising chirps: the acoustic signature of bubbles. */
  bubbles(position: Vector3) {
    const ctx = this.context
    if (!ctx || !this.enabled) return
    const loudness = Math.min(1, 24 / Math.max(10, position.distanceTo(this.listener.position)))
    for (let i = 0; i < 46; i++) {
      const start = ctx.currentTime + Math.random() ** 1.4 * 2.6
      const frequency = 260 + Math.random() ** 2 * 1500
      const oscillator = ctx.createOscillator()
      const gain = ctx.createGain()
      oscillator.frequency.setValueAtTime(frequency, start)
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.7, start + 0.09)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.028 * loudness, start + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1)
      oscillator.connect(gain).connect(this.master)
      oscillator.start(start)
      oscillator.stop(start + 0.12)
    }
  }

  private build() {
    const ctx = new AudioContext()
    this.context = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)

    // Brown noise: the shared raw material for currents and swell.
    this.noise = ctx.createBuffer(2, ctx.sampleRate * 8, ctx.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = this.noise.getChannelData(channel)
      let last = 0
      for (let i = 0; i < data.length; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
        data[i] = last * 3.2
      }
    }

    this.deepFilter = ctx.createBiquadFilter()
    this.deepFilter.type = 'lowpass'
    this.deepFilter.frequency.value = 400
    this.deepGain = ctx.createGain()
    this.loop(this.noise).connect(this.deepFilter).connect(this.deepGain).connect(this.master)
    this.breathe(this.deepGain.gain, 0.07, 0.12)

    const swell = ctx.createBiquadFilter()
    swell.type = 'bandpass'
    swell.frequency.value = 620
    swell.Q.value = 0.4
    this.surfaceGain = ctx.createGain()
    this.loop(this.noise).connect(swell).connect(this.surfaceGain).connect(this.master)
    this.breathe(swell.frequency, 0.13, 260)

    this.callBus = ctx.createGain()
    this.callPan = ctx.createStereoPanner()
    const reverb = ctx.createConvolver()
    reverb.buffer = this.impulse(6)
    const wet = ctx.createGain()
    wet.gain.value = 0.75
    this.callBus.connect(this.callPan)
    this.callPan.connect(this.master)
    this.callPan.connect(reverb).connect(wet).connect(this.master)
    this.nextCall = ctx.currentTime + 5

    void this.loadRecording('whale-call').then((buffer) => (this.callRecording = buffer))
    void this.loadRecording('ambience').then((buffer) => {
      if (buffer) this.loop(buffer).connect(this.deepGain)
    })
  }

  private async loadRecording(name: string) {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}audio/${name}.mp3`)
      if (!response.ok || (response.headers.get('content-type') ?? '').includes('text/html')) return null
      return await this.context!.decodeAudioData(await response.arrayBuffer())
    } catch {
      return null
    }
  }

  private loop(buffer: AudioBuffer) {
    const source = this.context!.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.start(0, Math.random() * buffer.duration)
    return source
  }

  private breathe(target: AudioParam, rate: number, depth: number, until?: number) {
    const lfo = this.context!.createOscillator()
    const amount = this.context!.createGain()
    lfo.frequency.value = rate
    amount.gain.value = depth
    lfo.connect(amount).connect(target)
    lfo.start()
    if (until !== undefined) lfo.stop(until)
  }

  private impulse(seconds: number) {
    const ctx = this.context!
    const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel)
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.2 * 0.22
    }
    return buffer
  }

  /**
   * An artistic, audible-range evocation of a low moan. Real blue whale calls sit
   * mostly below the range of human hearing.
   */
  private whaleCall() {
    const ctx = this.context!
    const start = ctx.currentTime + 0.05
    if (this.callRecording) {
      const source = ctx.createBufferSource()
      source.buffer = this.callRecording
      source.connect(this.callBus)
      source.start(start)
      return
    }
    const length = 5.5 + Math.random() * 3
    const base = 58 + Math.random() * 22
    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(0.2, start + length * 0.35)
    envelope.gain.setTargetAtTime(0.0001, start + length * 0.65, length * 0.1)
    const formant = ctx.createBiquadFilter()
    formant.type = 'lowpass'
    formant.frequency.value = 360
    formant.Q.value = 3
    formant.connect(envelope).connect(this.callBus)
    for (const [harmonic, level, type] of [[1, 0.8, 'sine'], [2.01, 0.34, 'triangle'], [3.02, 0.12, 'sine']] as const) {
      const oscillator = ctx.createOscillator()
      const gain = ctx.createGain()
      oscillator.type = type
      gain.gain.value = level
      oscillator.frequency.setValueAtTime(base * harmonic, start)
      oscillator.frequency.linearRampToValueAtTime(base * 1.34 * harmonic, start + length * 0.4)
      oscillator.frequency.exponentialRampToValueAtTime(base * 0.72 * harmonic, start + length)
      this.breathe(oscillator.frequency, 4.2, 0.9 * harmonic, start + length + 1)
      oscillator.connect(gain).connect(formant)
      oscillator.start(start)
      oscillator.stop(start + length + 1)
    }
  }
}

export const audio = new AudioEngine()
