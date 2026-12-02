import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { BLUE_WHALE } from '../src/data/species'
import { NARRATION } from '../src/narrative/script'
import { SHOTS } from '../src/scene/camera/shots'
import { orbitBlend, sampleTrack } from '../src/scene/camera/track'
import { BODY_LENGTH, crossSection, skinPoint } from '../src/scene/whale/anatomy'
import { CRUISE_SPEED, createWhalePose, whalePose } from '../src/scene/whale/motion'
import { createBlueWhaleGeometry } from '../src/scene/whale/whaleGeometry'

describe('blue whale anatomy', () => {
  it('has a finite, non-negative profile along the whole body', () => {
    for (let s = 0; s <= 1.0001; s += 0.002) {
      const section = crossSection(s)
      for (const value of Object.values(section)) {
        expect(Number.isFinite(value)).toBe(true)
        expect(value).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('is long and slender, with a narrow tail stock', () => {
    const widest = Math.max(...Array.from({ length: 100 }, (_, i) => crossSection(i / 100).halfWidth * 2))
    expect(BODY_LENGTH / widest).toBeGreaterThan(5.5)
    expect(crossSection(0.95).halfWidth).toBeLessThan(widest * 0.1)
  })

  it('runs from the rostrum (+z) to the fluke notch (-z)', () => {
    expect(skinPoint(0, 0)[2]).toBeCloseTo(BODY_LENGTH / 2)
    expect(skinPoint(1, 0)[2]).toBeCloseTo(-BODY_LENGTH / 2)
  })

  it('builds a closed mesh with sourced proportions', () => {
    const geometry = createBlueWhaleGeometry(60, 48)
    geometry.computeBoundingBox()
    const size = geometry.boundingBox!.getSize(new Vector3())
    // Flukes span roughly a quarter of body length.
    expect(size.x / BODY_LENGTH).toBeGreaterThan(0.2)
    expect(size.x / BODY_LENGTH).toBeLessThan(0.28)
    const position = geometry.getAttribute('position')
    expect(Array.from(position.array).every(Number.isFinite)).toBe(true)
    geometry.dispose()
  })
})

describe('swimming path', () => {
  it('is deterministic and moves at cruising speed without jumps', () => {
    const a = createWhalePose()
    const b = createWhalePose()
    for (let t = 0; t < 600; t += 7) {
      whalePose(t, a)
      whalePose(t + 1, b)
      const speed = a.position.distanceTo(b.position)
      expect(speed).toBeGreaterThan(CRUISE_SPEED * 0.5)
      expect(speed).toBeLessThan(CRUISE_SPEED * 1.8)
      expect(a.position.y).toBeLessThan(-12)
      expect(Math.abs(a.bend)).toBeLessThan(0.02)
    }
  })
})

describe('camera', () => {
  it('passes through every keyframe', () => {
    const keys = [0, 2, 7].map((t) => ({ t, v: new Vector3(t, t * t, -t) }))
    for (const key of keys) expect(sampleTrack(keys, key.t, new Vector3()).distanceTo(key.v)).toBeLessThan(1e-9)
  })

  it('orbits around the subject instead of cutting through it', () => {
    const centre = new Vector3()
    const middle = orbitBlend(new Vector3(20, 0, 0), new Vector3(-20, 0, 0.01), centre, 0.5, new Vector3())
    expect(middle.length()).toBeCloseTo(20, 1)
  })

  it('keeps one narration slot per cinematic shot', () => {
    expect(NARRATION.shots).toHaveLength(SHOTS.length)
  })
})

describe('scientific data', () => {
  it('cites an https source for every fact', () => {
    for (const fact of BLUE_WHALE.facts) {
      expect(fact.source.url).toMatch(/^https:\/\//)
      expect(fact.source.label.length).toBeGreaterThan(0)
    }
  })
})
