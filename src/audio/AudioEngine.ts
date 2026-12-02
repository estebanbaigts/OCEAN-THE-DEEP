import { Vector3 } from 'three'

const CALLS = ['whale-call-1', 'whale-call-2', 'whale-call-3', 'whale-call-4']

/**
 * Soundscape made of real recordings (see docs/ASSETS.md): hydrophone ambience,
 * blue whale calls, surf and a breath. Bubbles are synthesised. Nothing is
 * created or downloaded before an explicit user gesture.
 */
class AudioEngine {
  private context: AudioContext | null = null
  private master!: GainNode
  private underwater!: GainNode
  private underwaterFilter!: BiquadFilterNode
  private surface!: GainNode
  private callBus!: GainNode
  private callPan!: StereoPannerNode
  private calls: AudioBuffer[] = []
  private breath: AudioBuffer | null = null
  private nextCall = 0
  private lastCall = -1
  private enabled = false
  private listener = new Vector3()
  /** Everything but the voice, so that it can be lowered under the narration. */
  private bed!: GainNode
  private voiceBus!: GainNode
  private voices = new Map<string, Promise<AudioBuffer | null>>()
  private speaking: AudioBufferSourceNode | null = null
  private speech = 0
  private spokenUntil = 0

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (enabled && !this.context) this.build()
    if (!this.context) return
    if (enabled) void this.context.resume()
    else this.hush()
    this.master.gain.setTargetAtTime(enabled ? 0.85 : 0, this.context.currentTime, enabled ? 1.2 : 0.15)
  }

  /** Called every frame with the listener's relation to the sea and the whales. */
  update(listener: Vector3, distance: number, pan: number) {
    const ctx = this.context
    this.listener.copy(listener)
    if (!ctx || !this.enabled) return
    const now = ctx.currentTime
    const depth = -listener.y
    const under = depth > 0
    this.surface.gain.setTargetAtTime(under ? Math.max(0, 0.12 - depth * 0.02) : 0.8, now, 0.15)
    this.underwater.gain.setTargetAtTime(under ? 0.75 : 0.02, now, 0.2)
    // The deeper the lens, the darker the sound.
    this.underwaterFilter.frequency.setTargetAtTime(under ? Math.max(380, 3200 - depth * 75) : 6000, now, 0.3)
    this.callPan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, pan)), now, 0.5)
    this.callBus.gain.setTargetAtTime((under ? 1 : 0.18) * Math.min(1, 28 / Math.max(distance, 14)), now, 0.5)
    if (now > this.nextCall && this.calls.length > 0) {
      this.nextCall = now + this.whaleCall() + 8 + Math.random() * 14
    }
  }

  /** The exhalation of a whale at the surface. */
  blow(distance: number) {
    const ctx = this.context
    if (!ctx || !this.enabled || !this.breath) return
    const source = ctx.createBufferSource()
    source.buffer = this.breath
    source.playbackRate.value = 0.82
    const gain = ctx.createGain()
    gain.gain.value = Math.min(1.1, 34 / Math.max(distance, 18))
    source.connect(gain).connect(this.bed)
    source.start()
  }

  /**
   * Plays the documentary voice for a line, if it has been recorded, and lowers
   * the sea while it speaks. Resolves with its length in seconds (0 if none).
   */
  async speak(language: string, line: string): Promise<number> {
    this.hush()
    const ctx = this.context
    if (!ctx || !this.enabled) return 0
    const request = ++this.speech
    const key = `voice/${language}/${line}`
    let recording = this.voices.get(key)
    if (recording === undefined) {
      recording = this.load(key, true)
      this.voices.set(key, recording)
    }
    const buffer = await recording
    if (!buffer || request !== this.speech || !this.enabled) return 0
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(this.voiceBus)
    this.bed.gain.setTargetAtTime(0.35, ctx.currentTime, 0.25)
    source.onended = () => {
      if (this.speaking !== source) return
      this.speaking = null
      this.bed.gain.setTargetAtTime(1, ctx.currentTime, 0.6)
    }
    source.start()
    this.speaking = source
    this.spokenUntil = ctx.currentTime + buffer.duration
    return buffer.duration
  }

  /** Seconds left before the voice falls silent. */
  speechLeft() {
    return this.speaking && this.context ? Math.max(0, this.spokenUntil - this.context.currentTime) : 0
  }

  /** Stops the voice, for a change of line, mode or language. */
  hush() {
    this.speech++
    const source = this.speaking
    this.speaking = null
    if (!source || !this.context) return
    source.stop()
    this.bed.gain.setTargetAtTime(1, this.context.currentTime, 0.4)
  }

  /** Water thrown back into the sea: shaped noise, louder and longer for bigger impacts. */
  splash(distance: number, strength: number) {
    const ctx = this.context
    if (!ctx || !this.enabled || this.listener.y < -2) return
    const length = 0.7 + strength * 1.6
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let smooth = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length
      smooth += ((Math.random() * 2 - 1) - smooth) * (0.5 - 0.35 * t)
      data[i] = smooth * Math.min(1, t * 40) * (1 - t) ** 2.4
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.value = strength * Math.min(1, 30 / Math.max(distance, 15))
    source.connect(gain).connect(this.bed)
    source.start()
  }

  /** A burst of short rising chirps: the acoustic signature of bubbles. */
  bubbles(position: Vector3) {
    const ctx = this.context
    if (!ctx || !this.enabled) return
    const loudness = Math.min(1, 24 / Math.max(10, position.distanceTo(this.listener)))
    for (let i = 0; i < 40; i++) {
      const start = ctx.currentTime + Math.random() ** 1.4 * 2.6
      const frequency = 260 + Math.random() ** 2 * 1500
      const oscillator = ctx.createOscillator()
      const gain = ctx.createGain()
      oscillator.frequency.setValueAtTime(frequency, start)
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.7, start + 0.09)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.022 * loudness, start + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1)
      oscillator.connect(gain).connect(this.bed)
      oscillator.start(start)
      oscillator.stop(start + 0.12)
    }
  }

  private build() {
    const ctx = new AudioContext()
    this.context = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    const limiter = ctx.createDynamicsCompressor()
    this.master.connect(limiter).connect(ctx.destination)
    this.bed = ctx.createGain()
    this.bed.connect(this.master)
    this.voiceBus = ctx.createGain()
    this.voiceBus.gain.value = 1.15
    this.voiceBus.connect(this.master)

    this.underwaterFilter = ctx.createBiquadFilter()
    this.underwaterFilter.type = 'lowpass'
    this.underwater = ctx.createGain()
    this.underwater.gain.value = 0
    this.underwaterFilter.connect(this.underwater).connect(this.bed)
    this.surface = ctx.createGain()
    this.surface.gain.value = 0
    this.surface.connect(this.bed)

    this.callBus = ctx.createGain()
    this.callPan = ctx.createStereoPanner()
    const reverb = ctx.createConvolver()
    reverb.buffer = this.impulse(5)
    const wet = ctx.createGain()
    wet.gain.value = 0.7
    this.callBus.connect(this.callPan)
    this.callPan.connect(this.bed)
    this.callPan.connect(reverb).connect(wet).connect(this.bed)
    this.nextCall = ctx.currentTime + 4

    void this.load('ambience').then((buffer) => buffer && this.loop(buffer, this.underwaterFilter))
    void this.load('surface').then((buffer) => buffer && this.loop(buffer, this.surface))
    void this.load('blow').then((buffer) => (this.breath = buffer))
    void Promise.all(CALLS.map((name) => this.load(name))).then((buffers) => {
      this.calls = buffers.filter((b): b is AudioBuffer => b !== null)
    })
  }

  private async load(name: string, optional = false) {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}audio/${name}.mp3`)
      // Dev servers answer unknown paths with the page itself.
      if (!response.ok || (response.headers.get('content-type') ?? '').includes('text/html')) return null
      return await this.context!.decodeAudioData(await response.arrayBuffer())
    } catch (error) {
      if (!optional) console.warn(`Sound "${name}" is unavailable.`, error)
      return null
    }
  }

  private loop(buffer: AudioBuffer, destination: AudioNode) {
    const source = this.context!.createBufferSource()
    source.buffer = buffer
    source.loop = true
    // Skip the silent padding that MP3 encoding adds at both ends.
    source.loopStart = 0.06
    source.loopEnd = buffer.duration - 0.06
    source.connect(destination)
    source.start(0, Math.random() * buffer.duration * 0.8)
  }

  /** Plays one recorded call, never the same twice in a row; returns its length. */
  private whaleCall() {
    const ctx = this.context!
    let pick = Math.floor(Math.random() * this.calls.length)
    if (pick === this.lastCall) pick = (pick + 1) % this.calls.length
    this.lastCall = pick
    const source = ctx.createBufferSource()
    source.buffer = this.calls[pick]
    source.connect(this.callBus)
    source.start()
    return this.calls[pick].duration
  }

  private impulse(seconds: number) {
    const ctx = this.context!
    const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel)
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.2 * 0.2
    }
    return buffer
  }
}

export const audio = new AudioEngine()
