import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { Droplets, GRAVITY } from '../src/scene/physics/droplets'
import { createProbes, swimPoint } from '../src/scene/physics/hull'
import { MODELS } from '../src/scene/whale/anatomy'
import { swimAmplitude } from '../src/scene/whale/whaleMaterial'
import { FrameGovernor, MIN_SCALE } from '../src/scene/render/governor'
import { seaHeight } from '../src/scene/ocean/seaState'
import { cascades, dominantModes, initialSpectrum, LOOP_SECONDS, sampleModes, spectrumDensity } from '../src/scene/ocean/spectrum'

describe('wave spectrum', () => {
  const [first] = cascades(3)
  const spectrum = initialSpectrum(128, first, 5)

  it('is finite, non-negative and silent at the origin', () => {
    expect(spectrumDensity(0, 0)).toBe(0)
    for (const k of [0.02, 0.1, 1, 10]) expect(spectrumDensity(k, k / 2)).toBeGreaterThanOrEqual(0)
    expect(Array.from(spectrum).every(Number.isFinite)).toBe(true)
  })

  it('splits wavenumbers between cascades without gap or overlap', () => {
    const bands = cascades(3)
    expect(bands[0].kMin).toBe(0)
    for (let i = 1; i < bands.length; i++) expect(bands[i].kMin).toBe(bands[i - 1].kMax)
  })

  it('builds a moderate sea that repeats with the loop', () => {
    const modes = dominantModes(spectrum, 128, first.patch, 96)
    let peak = 0
    const height = (x: number, z: number, t: number) => sampleModes(modes, x, z, t, { height: 0, dx: 0, dz: 0 }).height
    for (let x = 0; x < 200; x += 7) peak = Math.max(peak, Math.abs(height(x, x * 0.4, 12)))
    expect(peak).toBeGreaterThan(0.15)
    expect(peak).toBeLessThan(4)
    expect(height(10, 20, 3)).toBeCloseTo(height(10, 20, 3 + LOOP_SECONDS), 4)
  })

  it('is the same sea on phones as on the processor', () => {
    const height = (size: number, x: number) =>
      sampleModes(dominantModes(initialSpectrum(size, first, 5), size, first.patch, 96), x, x * 0.7, 40, { height: 0, dx: 0, dz: 0 }).height
    for (const x of [3, 41, 118]) expect(height(128, x)).toBeCloseTo(height(256, x), 5)
  })

  it('gives the camera a deterministic sea height', () => {
    expect(seaHeight(4, 9, 30)).toBe(seaHeight(4, 9, 30))
  })
})

describe('frame governor', () => {
  const run = (governor: FrameGovernor, fps: number, seconds: number) => {
    let demoted = false
    for (let i = 0; i < fps * seconds; i++) demoted = governor.sample(1 / fps)?.demote || demoted
    return demoted
  }

  it('keeps full resolution when fluid', () => {
    const governor = new FrameGovernor()
    expect(run(governor, 60, 20)).toBe(false)
    expect(governor.scale).toBe(1)
  })

  it('lowers resolution, then asks for a lighter tier', () => {
    const governor = new FrameGovernor()
    expect(run(governor, 30, 6)).toBe(false)
    expect(governor.scale).toBeLessThan(1)
    expect(run(governor, 30, 20)).toBe(true)
    expect(governor.scale).toBeGreaterThanOrEqual(MIN_SCALE)
  })
})

describe('splash physics', () => {
  it('throws droplets on ballistic arcs that end back in the sea', () => {
    const water = new Droplets(4)
    water.emit(0, 0.1, 0, 0, 6, 0, 0.4, 0)
    let top = 0
    for (let i = 0; i < 600 && (water.step(1 / 120), water.alive > 0); i++) top = Math.max(top, water.position[1])
    // Close to the vacuum apex v²/2g, a little lower because of air drag.
    expect(top).toBeGreaterThan((6 * 6) / (2 * GRAVITY) * 0.75)
    expect(top).toBeLessThan((6 * 6) / (2 * GRAVITY) + 0.15)
    expect(water.alive).toBe(0)
  })

  it('keeps hull probes on a body that stays the same length while swimming', () => {
    const out = new Vector3()
    for (const model of MODELS) {
      for (const probe of createProbes(model)) {
        swimPoint(model, probe.rest, 1.7, swimAmplitude(model), 0, out)
        expect(out.distanceTo(probe.rest)).toBeLessThan(model.length * 0.104)
      }
    }
  })
})
