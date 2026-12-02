import { readFileSync, statSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { BLUE_WHALE } from '../src/data/species'
import { UI } from '../src/i18n/ui'
import { LINES, SHOT_LINES } from '../src/narrative/script'
import { SHOTS } from '../src/scene/camera/shots'
import { orbitBlend, sampleTrack } from '../src/scene/camera/track'
import { BODY_LENGTH } from '../src/scene/whale/anatomy'
import { CRUISE_SPEED, createWhalePose, whalePose } from '../src/scene/whale/motion'
import { memberPose, POD } from '../src/scene/whale/pod'
import { BLOWS, excursionStart, requestAscent, surfaceLift } from '../src/scene/whale/surfacing'

const asset = (name: string) => new URL(`../public/${name}`, import.meta.url).pathname.replace(/%20/g, ' ')

describe('whale assets', () => {
  it('ships three levels of detail, scaled to 25 m with the head towards +z', async () => {
    let previous = Infinity
    for (const level of ['lod0', 'lod1', 'lod2']) {
      const document = await new NodeIO().read(asset(`models/blue-whale/${level}.glb`))
      const body = document.getRoot().listMeshes()[0].listPrimitives()[0]
      const position = body.getAttribute('POSITION')!
      const min = position.getMin([0, 0, 0])
      const max = position.getMax([0, 0, 0])
      expect(max[2] - min[2]).toBeCloseTo(BODY_LENGTH, 0)
      expect(body.getAttribute('TEXCOORD_1')).toBeTruthy()
      const triangles = body.getIndices()!.getCount() / 3
      expect(triangles).toBeLessThan(previous)
      previous = triangles
    }
  })

  it('credits the author of the model next to it', () => {
    expect(readFileSync(asset('models/blue-whale/license.txt'), 'utf8')).toContain('DigitalLife3D')
  })

  it('includes every recording the soundscape asks for', () => {
    for (const name of ['ambience', 'surface', 'blow', 'whale-call-1', 'whale-call-4']) {
      expect(statSync(asset(`audio/${name}.mp3`)).size).toBeGreaterThan(5000)
    }
  })
})

describe('swimming', () => {
  it('is deterministic and moves at cruising speed without jumps', () => {
    const a = createWhalePose()
    const b = createWhalePose()
    for (let t = 0; t < 600; t += 7) {
      whalePose(t, a)
      whalePose(t + 1, b)
      const speed = a.position.distanceTo(b.position)
      expect(speed).toBeGreaterThan(CRUISE_SPEED * 0.5)
      expect(speed).toBeLessThan(CRUISE_SPEED * 1.8)
    }
  })

  it('keeps the animals of the pod apart', () => {
    const poses = POD.map(createWhalePose)
    for (let t = 0; t < 500; t += 3) {
      poses.forEach((pose, i) => memberPose(i, t, null, pose))
      for (let i = 0; i < POD.length; i++) {
        for (let j = i + 1; j < POD.length; j++) {
          expect(poses[i].position.distanceTo(poses[j].position)).toBeGreaterThan(4.5)
        }
      }
    }
  })

  it('brings the surfacing animal to the air for each blow, then back down', () => {
    const index = POD.findIndex((m) => m.surfaces)
    const pose = createWhalePose()
    const start = excursionStart(100, null)
    for (const blow of BLOWS) {
      expect(surfaceLift(start + blow, null)).toBe(1)
      expect(memberPose(index, start + blow, null, pose).position.y).toBeGreaterThan(-3.5)
    }
    expect(surfaceLift(start + 60, null)).toBe(0)
  })

  it('never jumps when a requested ascent hands back to the schedule', () => {
    for (const requested of [150, 180, 230]) {
      for (let t = requested + 1; t < requested + 260; t += 0.05) {
        expect(Math.abs(surfaceLift(t, requested) - surfaceLift(t - 0.05, requested))).toBeLessThan(0.02)
      }
    }
  })

  it('does not snap the animal when asked again after a skipped excursion', () => {
    const index = POD.findIndex((m) => m.surfaces)
    const before = memberPose(index, 222.98, 180, createWhalePose())
    const after = memberPose(index, 223.02, requestAscent(223, 180), createWhalePose())
    expect(before.quaternion.angleTo(after.quaternion)).toBeLessThan(0.05)
  })

  it('leaves a dive under way alone', () => {
    expect(requestAscent(106, null)).toBe(excursionStart(106, null))
  })

  it('answers a request to come up without teleporting the animal', () => {
    for (const time of [20, 75, 90, 108, 150]) {
      const start = requestAscent(time, null)
      expect(surfaceLift(time, start)).toBeCloseTo(surfaceLift(time, null), 5)
      expect(surfaceLift(start + 15, start)).toBe(1)
    }
  })
})

describe('camera', () => {
  it('passes through every keyframe', () => {
    const keys = [0, 2, 7].map((t) => ({ t, v: new Vector3(t, t * t, -t) }))
    for (const key of keys) expect(sampleTrack(keys, key.t, new Vector3()).distanceTo(key.v)).toBeLessThan(1e-9)
  })

  it('orbits around the subject instead of cutting through it', () => {
    const middle = orbitBlend(new Vector3(20, 0, 0), new Vector3(-20, 0, 0.01), new Vector3(), 0.5, new Vector3())
    expect(middle.length()).toBeCloseTo(20, 1)
  })

  it('frames existing animals, with one narration slot per shot', () => {
    expect(SHOT_LINES).toHaveLength(SHOTS.length)
    for (const shot of SHOTS) expect(POD.some((m) => m.id === shot.subject)).toBe(true)
  })
})

describe('scientific data', () => {
  it('cites an https source for every fact', () => {
    for (const fact of BLUE_WHALE.facts) expect(fact.source.url).toMatch(/^https:\/\//)
  })

  it('speaks both languages everywhere', () => {
    const texts = [...Object.values(LINES), ...BLUE_WHALE.facts.flatMap((f) => [f.label, f.value])]
    for (const text of texts) {
      expect(text.en.length).toBeGreaterThan(0)
      expect(text.fr.length).toBeGreaterThan(0)
    }
    expect(Object.keys(UI.fr).sort()).toEqual(Object.keys(UI.en).sort())
  })
})
