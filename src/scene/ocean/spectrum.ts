import { seeded } from '../../core/random'

/**
 * Wind sea and swell after Tessendorf, with a JONSWAP spectrum. Everything here
 * is pure so that the CPU (camera buoyancy, tests) and the GPU agree.
 */
export const GRAVITY = 9.81
/** Wave frequencies are quantised so the sea loops exactly, keeping float precision for ever. */
export const LOOP_SECONDS = 200
/** Horizontal pinching of the crests. */
export const CHOPPINESS = 1.15

interface WaveSystem {
  windSpeed: number
  fetch: number
  /** Direction of travel in radians. */
  heading: number
  /** Directional concentration: higher is more parallel. */
  spreading: number
  gain: number
}

const SYSTEMS: WaveSystem[] = [
  { windSpeed: 9, fetch: 120_000, heading: 0.55, spreading: 5, gain: 1 },
  // A long, narrow swell arriving from a distant storm.
  { windSpeed: 11, fetch: 600_000, heading: 1.75, spreading: 22, gain: 0.22 },
]

export interface Cascade {
  /** Side of the repeating tile in metres. */
  patch: number
  kMin: number
  kMax: number
}

const PATCHES = [263, 47, 9.7]

/** Splits the wavenumber range so that no wave is simulated twice. */
export function cascades(count: 2 | 3): Cascade[] {
  const cuts = [0, (Math.PI * 2 * 6) / PATCHES[1], (Math.PI * 2 * 5) / PATCHES[2], 1e9]
  return PATCHES.slice(0, count).map((patch, i) => ({ patch, kMin: cuts[i], kMax: i === count - 1 ? 1e9 : cuts[i + 1] }))
}

export function dispersion(k: number): number {
  const base = (Math.PI * 2) / LOOP_SECONDS
  return Math.floor(Math.sqrt(GRAVITY * k) / base) * base
}

const spreadNorm = new Map<number, number>()
function directional(delta: number, s: number): number {
  let norm = spreadNorm.get(s)
  if (norm === undefined) {
    let sum = 0
    const steps = 720
    for (let i = 0; i < steps; i++) sum += Math.abs(Math.cos(((i / steps) * Math.PI * 2 - Math.PI) / 2)) ** (2 * s)
    norm = 1 / ((sum * Math.PI * 2) / steps)
    spreadNorm.set(s, norm)
  }
  return norm * Math.abs(Math.cos(delta / 2)) ** (2 * s)
}

/** Variance density per unit area of wavenumber space. */
export function spectrumDensity(kx: number, kz: number): number {
  const k = Math.hypot(kx, kz)
  if (k < 1e-6) return 0
  const omega = Math.sqrt(GRAVITY * k)
  let total = 0
  for (const w of SYSTEMS) {
    const alpha = 0.076 * ((w.windSpeed * w.windSpeed) / (w.fetch * GRAVITY)) ** 0.22
    const peak = 22 * ((GRAVITY * GRAVITY) / (w.windSpeed * w.fetch)) ** (1 / 3)
    const sigma = omega <= peak ? 0.07 : 0.09
    const r = Math.exp(-((omega - peak) ** 2) / (2 * sigma * sigma * peak * peak))
    const frequency = ((alpha * GRAVITY * GRAVITY) / omega ** 5) * Math.exp(-1.25 * (peak / omega) ** 4) * 3.3 ** r
    const delta = Math.atan2(kz, kx) - w.heading
    total += (w.gain * frequency * directional(delta, w.spreading) * (GRAVITY / (2 * omega))) / k
  }
  // Capillary waves are left to shading.
  return total * Math.exp(-((k * 0.012) ** 2))
}

/** Side of the grid the random draws are laid out on: the finest resolution simulated. */
const DRAW_GRID = 256

/** Signed wavenumber index of a texel, in FFT order. */
export const waveIndex = (n: number, size: number) => (n < size / 2 ? n : n - size)

/** RGBA per texel: h0(k) and the conjugate of h0(-k). */
export function initialSpectrum(size: number, cascade: Cascade, seed: number): Float32Array {
  const random = seeded(seed)
  const gaussian = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(Math.PI * 2 * random())
  // Each wave vector owns its draw, so a coarser grid is a true subset of the finest one.
  const draws = Float64Array.from({ length: DRAW_GRID * DRAW_GRID * 2 }, gaussian)
  const slot = (n: number) => (waveIndex(n, size) + DRAW_GRID) % DRAW_GRID
  const dk = (Math.PI * 2) / cascade.patch
  const h0 = new Float32Array(size * size * 2)
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const kx = waveIndex(x, size) * dk
      const kz = waveIndex(z, size) * dk
      const k = Math.hypot(kx, kz)
      const draw = (slot(z) * DRAW_GRID + slot(x)) * 2
      if (k < cascade.kMin || k >= cascade.kMax || x === size / 2 || z === size / 2) continue
      const amplitude = 0.5 * Math.sqrt(spectrumDensity(kx, kz) * dk * dk)
      h0[(z * size + x) * 2] = draws[draw] * amplitude
      h0[(z * size + x) * 2 + 1] = draws[draw + 1] * amplitude
    }
  }
  const result = new Float32Array(size * size * 4)
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const i = z * size + x
      const mirror = ((size - z) % size) * size + ((size - x) % size)
      result.set([h0[i * 2], h0[i * 2 + 1], h0[mirror * 2], -h0[mirror * 2 + 1]], i * 4)
    }
  }
  return result
}

export interface Mode {
  kx: number
  kz: number
  omega: number
  h: [number, number, number, number]
}

/** The most energetic waves of a tile: enough to follow the surface on the CPU. */
export function dominantModes(spectrum: Float32Array, size: number, patch: number, count: number): Mode[] {
  const dk = (Math.PI * 2) / patch
  const modes: (Mode & { energy: number })[] = []
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const i = (z * size + x) * 4
      const h: Mode['h'] = [spectrum[i], spectrum[i + 1], spectrum[i + 2], spectrum[i + 3]]
      const energy = h[0] ** 2 + h[1] ** 2 + h[2] ** 2 + h[3] ** 2
      if (energy === 0) continue
      const kx = waveIndex(x, size) * dk
      const kz = waveIndex(z, size) * dk
      modes.push({ kx, kz, omega: dispersion(Math.hypot(kx, kz)), h, energy })
    }
  }
  return modes.sort((a, b) => b.energy - a.energy).slice(0, count)
}

export interface SeaSample {
  height: number
  /** Horizontal displacement of the water, before choppiness is applied. */
  dx: number
  dz: number
}

export function sampleModes(modes: Mode[], x: number, z: number, time: number, out: SeaSample): SeaSample {
  out.height = out.dx = out.dz = 0
  const t = time % LOOP_SECONDS
  for (const { kx, kz, omega, h } of modes) {
    const c = Math.cos(omega * t)
    const s = Math.sin(omega * t)
    const re = h[0] * c - h[1] * s + h[2] * c + h[3] * s
    const im = h[0] * s + h[1] * c - h[2] * s + h[3] * c
    const phase = kx * x + kz * z
    const cos = Math.cos(phase)
    const sin = Math.sin(phase)
    out.height += re * cos - im * sin
    const sideways = -(re * sin + im * cos) / Math.hypot(kx, kz)
    out.dx += sideways * kx
    out.dz += sideways * kz
  }
  return out
}
