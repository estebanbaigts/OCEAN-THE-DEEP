import { readFileSync, statSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { clickLoudness, clickTrain } from '../src/audio/AudioEngine'
import { seeded } from '../src/core/random'
import { useExperience } from '../src/core/store'
import { PARKED, world } from '../src/core/world'
import { BLUE_WHALE, HUMPBACK_WHALE, ORCA, SPERM_WHALE } from '../src/data/species'
import { UI } from '../src/i18n/ui'
import { LINES } from '../src/narrative/script'
import { orbitBlend, sampleTrack } from '../src/scene/camera/track'
import { ENVIRONMENTS } from '../src/scene/environments/registry'
import { ABYSS_FLOOR, ABYSS_TOP, DIVE_SECONDS, diveDepth, ZONES, type ZoneId } from '../src/scene/environments/zones'
import { HUMPBACK_MODEL, MODELS, ORCA_MODEL } from '../src/scene/whale/anatomy'
import { CLOSED, createFeeding, END, feeding, LEAD, requestFeed } from '../src/scene/whale/feeding'
import { createLunge, planLunge } from '../src/scene/whale/lunge'
import { CRUISE_SPEED, createWhalePose, whalePose } from '../src/scene/whale/motion'
import { seaHeight } from '../src/scene/ocean/seaState'
import { boutAge, BOUT_AT, CYCLE, lastBlow, orcaPose, ORCAS, requestRun, SPY_AT, SPY_PEAK } from '../src/scene/whale/orcas'
import { humpbackPose, HUMPBACKS, memberPose, POD, ROLL_FIRST, ROLL_PERIOD, ROLL_SECONDS, slowRoll, spermPose } from '../src/scene/whale/pod'
import { BLOWS, excursionStart, requestAscent, surfaceLift } from '../src/scene/whale/surfacing'
import { resetWorld, sharedUniforms } from '../src/shaders/uniforms'

const SPECIES = [BLUE_WHALE, HUMPBACK_WHALE, SPERM_WHALE, ORCA]

const asset = (name: string) => new URL(`../public/${name}`, import.meta.url).pathname.replace(/%20/g, ' ')

describe('whale assets', () => {
  it('ships three levels of detail per model, at its length with the head towards +z', async () => {
    for (const { folder, length } of MODELS) {
      let previous = Infinity
      for (const level of ['lod0', 'lod1', 'lod2']) {
        const document = await new NodeIO().read(asset(`models/${folder}/${level}.glb`))
        const body = document.getRoot().listMeshes()[0].listPrimitives()[0]
        const position = body.getAttribute('POSITION')!
        const min = position.getMin([0, 0, 0])
        const max = position.getMax([0, 0, 0])
        expect(max[2] - min[2]).toBeCloseTo(length, 0)
        expect(body.getAttribute('TEXCOORD_1')!.getMax([0, 0])[0]).toBeGreaterThan(0.9)
        // Only the blue whale opens its mouth.
        const jaws = body.getAttribute('TEXCOORD_2')
        if (folder === 'blue-whale') expect(jaws!.getMax([0, 0])).toEqual([1, 1])
        const triangles = body.getIndices()!.getCount() / 3
        expect(triangles).toBeLessThan(previous)
        previous = triangles
      }
    }
  })

  it('credits the author of each model next to it', () => {
    for (const { folder, author, licence, url } of MODELS) {
      const text = readFileSync(asset(`models/${folder}/license.txt`), 'utf8')
      expect(text).toContain(author[0])
      expect(text).toContain(licence[0].replaceAll(' ', '-'))
      expect(text).toContain(url)
    }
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

describe('the giants', () => {
  it('rolls once all the way round, now and then, without a snap', () => {
    expect(slowRoll(0)).toBe(0)
    expect(slowRoll(ROLL_FIRST + ROLL_SECONDS / 2)).toBeCloseTo(Math.PI, 5)
    for (let t = 0; t < ROLL_PERIOD * 3; t += 0.1) {
      const step = Math.abs(slowRoll(t + 0.1) - slowRoll(t))
      // A whole turn and none are the same attitude.
      expect(Math.min(step, Math.PI * 2 - step)).toBeLessThan(0.08)
    }
  })

  it('keeps the long flippers of neighbours clear of each other', () => {
    const poses = HUMPBACKS.map(createWhalePose)
    for (let t = 0; t < 600; t += 1) {
      poses.forEach((pose, i) => humpbackPose(i, t, null, pose))
      for (let i = 0; i < HUMPBACKS.length; i++) {
        for (let j = i + 1; j < HUMPBACKS.length; j++) {
          const reach = HUMPBACK_MODEL.flipper.x + 3
          expect(poses[i].position.distanceTo(poses[j].position)).toBeGreaterThan(reach * (HUMPBACKS[i].scale + HUMPBACKS[j].scale))
        }
      }
    }
  })

  it('brings one of them to the air to breathe', () => {
    const index = HUMPBACKS.findIndex((m) => m.surfaces)
    expect(HUMPBACKS[index].rolls).toBeFalsy()
    const blow = excursionStart(100, null) + BLOWS[0]
    const top = humpbackPose(index, blow, null, createWhalePose()).position.y
    expect(top).toBeGreaterThan(-2)
    expect(top).toBeLessThan(0.5)
  })
})

describe('orcas', () => {
  const poses = () => ORCAS.map(createWhalePose)

  it('is a pod of at most five with one smaller juvenile, and a film as long as its cycle', () => {
    expect(ORCAS.length).toBeLessThanOrEqual(5)
    expect(ORCAS.filter((m) => m.scale < 0.7).map((m) => m.id)).toEqual(['juvenile'])
    expect(ZONES.orcas.shots.reduce((sum, shot) => sum + shot.duration, 0)).toBe(CYCLE)
  })

  it('never jumps, through formations, play, porpoising, spy-hop and a requested run', () => {
    world.arrivedAt = 0
    let step = 0
    let turn = 0
    for (const asked of [null, 4, 70, 100]) {
      const request = asked === null ? null : requestRun(asked, null)
      for (let i = 0; i < ORCAS.length; i++) {
        const a = createWhalePose()
        const b = createWhalePose()
        orcaPose(i, 0, null, a)
        for (let t = 0.05; t < CYCLE * 2; t += 0.05) {
          orcaPose(i, t, asked !== null && t >= asked ? request : null, b)
          step = Math.max(step, a.position.distanceTo(b.position))
          turn = Math.max(turn, a.quaternion.angleTo(b.quaternion))
          a.position.copy(b.position)
          a.quaternion.copy(b.quaternion)
        }
      }
    }
    // Per twentieth of a second: under 9 m/s and 2 radians per second.
    expect(step).toBeLessThan(0.45)
    expect(turn).toBeLessThan(0.1)
    world.arrivedAt = -Infinity
  }, 20000)

  it('swims tight without two bodies ever meeting', () => {
    world.arrivedAt = 0
    const pod = poses()
    const spine = pod.map(() => Array.from({ length: 9 }, () => new Vector3()))
    let closest = Infinity
    for (let t = 0; t < CYCLE * 6; t += 0.25) {
      pod.forEach((pose, i) => {
        orcaPose(i, t, null, pose)
        spine[i].forEach((p, k) => p.set(0, 0, (k / 8 - 0.5) * 0.85 * ORCA_MODEL.length * ORCAS[i].scale).applyQuaternion(pose.quaternion).add(pose.position))
      })
      for (let i = 0; i < pod.length; i++) {
        for (let j = i + 1; j < pod.length; j++) {
          const girth = 0.65 * (ORCAS[i].scale + ORCAS[j].scale)
          for (const p of spine[i]) for (const q of spine[j]) closest = Math.min(closest, p.distanceTo(q) - girth)
        }
      }
    }
    expect(closest).toBeGreaterThan(0.1)
    world.arrivedAt = -Infinity
  }, 20000)

  it('brings every animal to the air for its breaths, one after another', () => {
    world.arrivedAt = 0
    const first = ORCAS.map((member, i) => {
      for (let t = BOUT_AT; t < BOUT_AT + 40; t += 0.1) {
        const at = lastBlow(i, t, null)
        if (at === null) continue
        const pose = orcaPose(i, at + 1, null, createWhalePose())
        const back = pose.position.y + 0.6 * member.scale - seaHeight(pose.position.x, pose.position.z, at + 1)
        expect(back).toBeGreaterThan(0)
        return at
      }
      throw new Error('never breathed')
    })
    expect(new Set(first.map((t) => t.toFixed(0))).size).toBeGreaterThan(3)
    expect(boutAge(10, null)).toBeNull()
    expect(boutAge(11, requestRun(10, null))).toBeCloseTo(1)
    expect(requestRun(BOUT_AT + 5, null)).toBeNull()
    world.arrivedAt = -Infinity
  })

  it('stands one of them head out of the water', () => {
    world.arrivedAt = 0
    const index = ORCAS.findIndex((m) => m.id === 'outer')
    const pose = orcaPose(index, SPY_AT + SPY_PEAK, null, createWhalePose())
    const head = new Vector3(0, 0, (ORCA_MODEL.length / 2) * ORCAS[index].scale).applyQuaternion(pose.quaternion).add(pose.position)
    expect(head.y - seaHeight(head.x, head.z, SPY_AT + SPY_PEAK)).toBeGreaterThan(0.8)
    world.arrivedAt = -Infinity
  })
})

describe('lunge feeding', () => {
  const index = POD.findIndex((m) => m.feeds)
  const request = 100
  const at = (u: number) => feeding(request + LEAD + u, request, createFeeding())

  it('opens, gulps and closes in the measured time, and is silent outside', () => {
    expect(at(0).gape).toBe(0)
    expect(at(1.6).gape).toBe(1)
    expect(at(CLOSED).gape).toBe(0)
    expect(at(CLOSED).wave).toBe(1)
    expect(at(CLOSED).amount).toBe(1)
    for (const u of [-LEAD - 1, END + 1]) expect(at(u)).toEqual(createFeeding())
  })

  it('lunges, slows while filtering and rejoins the pod without a jump', () => {
    const a = createWhalePose()
    const b = createWhalePose()
    const speed = (u: number) => {
      memberPose(index, request + LEAD + u, null, a, request)
      memberPose(index, request + LEAD + u + 0.05, null, b, request)
      expect(a.quaternion.angleTo(b.quaternion)).toBeLessThan(0.04)
      return a.position.distanceTo(b.position) / 0.05
    }
    for (let u = -LEAD - 1; u < END + 2; u += 0.05) {
      expect(speed(u)).toBeGreaterThan(0.6)
      expect(speed(u)).toBeLessThan(5.2)
    }
    expect(speed(0)).toBeGreaterThan(3.4)
    expect(speed(10)).toBeLessThan(speed(0) * 0.6)
  })

  it('keeps clear of the pod', () => {
    const poses = POD.map(createWhalePose)
    for (let start = 0; start < 400; start += 47) {
      for (let t = start; t < start + LEAD + END; t += 1) {
        poses.forEach((pose, i) => memberPose(i, t, null, pose, start))
        poses.forEach((pose, i) => i !== index && expect(pose.position.distanceTo(poses[index].position)).toBeGreaterThan(8))
      }
    }
  })

  it('ignores a request while a lunge is under way', () => {
    expect(requestFeed(request + 20, request)).toBe(request)
    expect(requestFeed(request + LEAD + END + 1, request)).toBe(request + LEAD + END + 1)
  })

  it('puts the krill where the mouth will pass', () => {
    const lunge = planLunge(request, createLunge())
    expect(lunge.start).toBeLessThan(-3)
    expect(lunge.end).toBeGreaterThan(3)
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
})

describe('zones', () => {
  const ids = Object.keys(ZONES) as ZoneId[]

  it('has a scene for each, five animals at most, framed shots and one narration slot per shot', () => {
    for (const id of ids) {
      const { members, shots, lines } = ZONES[id]
      expect(ENVIRONMENTS.find((e) => e.id === id)?.Scene).toBeTruthy()
      expect(members.length).toBeLessThanOrEqual(5)
      expect(lines).toHaveLength(shots.length)
      for (const shot of shots) expect(members.some((m) => m.id === shot.subject) || (shot.subject === '' && !!ZONES[id].drift)).toBe(true)
    }
  })

  it('keeps the point of interest moving smoothly, inside the depths the free camera may reach', () => {
    for (const id of ids) {
      const { pose, freeY, members, surfacing } = ZONES[id]
      // A leader that surfaces on its zone's own schedule leaves the water.
      const ceiling = surfacing && members[0].surfaces ? 3 : freeY[1] // waves included
      const a = createWhalePose()
      const b = createWhalePose()
      for (let t = 0; t < 600; t += 3) {
        pose(0, t, null, a)
        pose(0, t + 0.1, null, b)
        expect(a.position.distanceTo(b.position)).toBeLessThan(0.6)
        expect(a.position.y).toBeGreaterThan(freeY[0])
        expect(a.position.y).toBeLessThan(ceiling)
      }
    }
  })

  it('travels one journey at a time and arrives with a fresh view', () => {
    const state = useExperience.getState
    state().enter()
    state().follow('calf')
    state().travel('abyss')
    state().travel('blue')
    expect(state().pendingZone).toBe('abyss')
    expect(state().zone).toBe('blue')
    state().arrive()
    expect(state()).toMatchObject({ zone: 'abyss', focusId: 'sperm', cameraMode: 'cinematic', speciesOpen: false })
    state().setCameraMode('surface')
    expect(state().cameraMode).toBe('cinematic')
    state().endTravel()
    state().travel('blue')
    state().arrive()
    expect(state()).toMatchObject({ zone: 'blue', focusId: 'mother' })
    state().endTravel()
  })

  it('goes up to the surface from within The Blue or from afar, and back down', () => {
    const state = useExperience.getState
    state().enter()
    state().travel('surface')
    expect(state()).toMatchObject({ zone: 'blue', cameraMode: 'surface', pendingZone: null })
    state().travel('blue')
    expect(state().cameraMode).toBe('cinematic')
    state().travel('abyss')
    state().arrive()
    state().endTravel()
    state().travel('surface')
    state().arrive()
    expect(state()).toMatchObject({ zone: 'blue', cameraMode: 'cinematic' })
    state().endTravel()
    expect(state()).toMatchObject({ cameraMode: 'surface', pendingZone: null, pendingSurface: false })
    state().setCameraMode('cinematic')
  })

  it('leaves no trace of the zone left behind', () => {
    world.whales[2].set(1, -20, 3)
    sharedUniforms.uWhales.value[2].set(1, -20, 3, 12)
    sharedUniforms.uWake.value.set(1, 2, 3, 1)
    sharedUniforms.uRipples.value[0].set(1, 2, 90, 0.4)
    world.surfaceRequest = world.feedRequest = 90
    resetWorld()
    expect(world.whales[2].y).toBe(PARKED)
    expect(sharedUniforms.uWhales.value[2].w).toBe(0)
    expect(sharedUniforms.uWake.value.w).toBe(0)
    expect(sharedUniforms.uRipples.value[0].w).toBe(0)
    expect([world.surfaceRequest, world.feedRequest]).toEqual([null, null])
  })
})

describe('the abyss', () => {
  it('dives from the last light to the floor without turning back or lurching', () => {
    expect(diveDepth(-5)).toBe(ABYSS_TOP)
    expect(diveDepth(Infinity)).toBe(ABYSS_FLOOR)
    for (let t = 0; t < DIVE_SECONDS; t += 0.5) {
      const step = diveDepth(t + 0.5) - diveDepth(t)
      expect(step).toBeGreaterThanOrEqual(0)
      expect(step).toBeLessThan(8)
    }
  })

  it('meets a sperm whale that comes out of the dark, dives head first and is carried down without a jump', () => {
    world.arrivedAt = 0
    const whale = createWhalePose()
    const next = createWhalePose()
    const point = createWhalePose()
    const apart = (t: number) => spermPose(0, t, null, whale).position.distanceTo(ZONES.abyss.drift!(t, point).position)
    expect(apart(0)).toBeGreaterThan(55)
    expect(apart(28)).toBeLessThan(26)
    for (let t = 0; t < 300; t += 0.1) {
      spermPose(0, t, null, whale)
      spermPose(0, t + 0.1, null, next)
      // The dive itself moves at up to 14 m/s.
      expect(whale.position.distanceTo(next.position)).toBeLessThan(1.8)
      expect(whale.quaternion.angleTo(next.quaternion)).toBeLessThan(0.03)
      // Clear of the lens wherever it circles the point of the dive.
      expect(apart(t)).toBeGreaterThan(18)
      expect(whale.position.y).toBeLessThan(ZONES.abyss.freeY[1])
      expect(whale.position.y).toBeGreaterThan(ZONES.abyss.freeY[0])
    }
    const head = new Vector3(0, 0, 1)
    expect(head.applyQuaternion(spermPose(0, 20, null, whale).quaternion).y).toBeLessThan(-0.3)
    expect(Math.abs(head.set(0, 0, 1).applyQuaternion(spermPose(0, 200, null, whale).quaternion).y)).toBeLessThan(0.1)
    world.arrivedAt = -Infinity
    expect(spermPose(0, 40, null, whale).position.y).toBeLessThan(-690)
  })

  it('is heard clicking only once the whale is near and the lens is deep', () => {
    expect(clickLoudness(250, 20)).toBe(0)
    expect(clickLoudness(500, 70)).toBe(0)
    expect(clickLoudness(500, 20)).toBeGreaterThan(clickLoudness(500, 45))
    expect(clickLoudness(500, 45)).toBeGreaterThan(0)
  })

  it('synthesises click trains in order, regular first and closing up at the end', () => {
    const times = clickTrain(seeded(5))
    const gaps = times.slice(1).map((t, i) => t - times[i])
    for (const gap of gaps) {
      expect(gap).toBeGreaterThan(0.04)
      expect(gap).toBeLessThan(1.1)
    }
    expect(gaps.at(-1)!).toBeLessThan(gaps[0] / 4)
  })
})

describe('scientific data', () => {
  it('cites an https source for every fact', () => {
    for (const fact of SPECIES.flatMap((s) => s.facts)) expect(fact.source.url).toMatch(/^https:\/\//)
  })

  it('speaks both languages everywhere', () => {
    const texts = [...Object.values(LINES), ...SPECIES.flatMap((s) => s.facts).flatMap((f) => [f.label, f.value])]
    for (const text of texts) {
      expect(text.en.length).toBeGreaterThan(0)
      expect(text.fr.length).toBeGreaterThan(0)
    }
    expect(Object.keys(UI.fr).sort()).toEqual(Object.keys(UI.en).sort())
  })

  it('keeps French figures on the same line as their units', () => {
    const texts = [...Object.values(LINES), ...SPECIES.flatMap((s) => s.facts).map((f) => f.value)]
    for (const { fr } of texts) expect(fr).not.toMatch(/\d (m|%|tonnes|pieds|ans|minutes|mètres)(?!\p{L})/u)
  })
})

describe('before sharing the link', () => {
  it('previews with an image that ships with the site', () => {
    const html = readFileSync(asset('../index.html'), 'utf8')
    const image = /property="og:image" content="https:\/\/[^"]+\/([^"/]+)"/.exec(html)![1]
    expect(statSync(asset(image)).size).toBeLessThan(300_000)
  })

  it('never hides the controls while notes are being read, or outside the film', () => {
    const { setUiIdle } = useExperience.getState()
    useExperience.setState({ phase: 'gate', speciesOpen: false, pendingZone: null })
    setUiIdle(true)
    expect(useExperience.getState().uiIdle).toBe(false)
    useExperience.setState({ phase: 'experience', speciesOpen: true })
    setUiIdle(true)
    expect(useExperience.getState().uiIdle).toBe(false)
    useExperience.setState({ speciesOpen: false })
    setUiIdle(true)
    expect(useExperience.getState().uiIdle).toBe(true)
    useExperience.setState({ uiIdle: false, phase: 'gate' })
  })
})
