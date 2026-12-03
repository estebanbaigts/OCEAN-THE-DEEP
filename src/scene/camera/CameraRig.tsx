import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { audio } from '../../audio/AudioEngine'
import { devParams } from '../../core/devParams'
import { useExperience, type CameraMode } from '../../core/store'
import { world } from '../../core/world'
import { INTRO_DURATION, INTRO_START_TIME } from '../../narrative/timing'
import { ZONES } from '../environments/zones'
import { seaHeight } from '../ocean/seaState'
import type { WhaleModel } from '../whale/anatomy'
import { CLOSED, createFeeding, feeding, TOLD } from '../whale/feeding'
import { createWhalePose, whalePose, type WhalePose } from '../whale/motion'
import { memberIndex } from '../whale/pod'
import { sinceArrival } from '../whale/deep'
import { requestAscent } from '../whale/surfacing'
import { useCameraInput } from './useCameraInput'
import { orbitBlend, sampleTrack, type Key } from './track'

/** Keyframes of the opening film, composed around where the whale will be. */
function composeIntro() {
  const pose = createWhalePose()
  whalePose(INTRO_START_TIME + INTRO_DURATION - 2, pose)
  const local = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(pose.heading).add(pose.position)
  const hero = local(27, -2.5, 8)
  const meeting = local(0, 0, 3)
  const forward = meeting.clone().sub(hero).setY(0).normalize()
  const at = (back: number, height: number) => hero.clone().addScaledVector(forward, -back).setY(height)
  const ahead = (distance: number, height: number) => hero.clone().addScaledVector(forward, distance).setY(height)
  const positions: Key[] = [
    { t: 0, v: at(26, 5.2) },
    { t: 7, v: at(20, 2.6) },
    { t: 10.2, v: at(16, 0.9) },
    { t: 11.6, v: at(13, -1.8) },
    { t: 16, v: at(7, -11) },
    { t: 22, v: at(0, hero.y) },
    { t: INTRO_DURATION, v: at(-0.8, hero.y) },
  ]
  const targets: Key[] = [
    { t: 0, v: ahead(60, 4) },
    { t: 7, v: ahead(55, 0) },
    { t: 10.2, v: ahead(30, -5) },
    { t: 11.6, v: ahead(24, -3) },
    { t: 16, v: ahead(30, -9) },
    { t: 21, v: meeting },
    { t: INTRO_DURATION, v: meeting },
  ]
  return { positions, targets }
}

/** Vertical field of view that preserves most of a 16:10 composition on narrower screens. */
function framedFov(fov: number, aspect: number) {
  // Held upright, a phone trades the sides of the frame for animals large enough to read.
  const stretch = Math.max(1, 1.6 / aspect) ** (aspect < 1 ? 0.5 : 0.8)
  return MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fov) / 2) * stretch))
}

/** Keeps a free viewpoint out of the animals' bodies. */
function repel(position: Vector3, pose: WhalePose, { length, radius }: WhaleModel, scale: number, scratch: Vector3, turn: Quaternion) {
  scratch.copy(position).sub(pose.position).applyQuaternion(turn.copy(pose.quaternion).invert())
  const half = (length / 2) * scale
  const clearance = (radius + 2) * scale + 0.6
  const along = MathUtils.clamp(scratch.z, -half, half)
  const radial = Math.hypot(scratch.x, scratch.y, scratch.z - along)
  if (radial >= clearance) return
  scratch.set(scratch.x, scratch.y, scratch.z - along).setLength(clearance)
  scratch.z += along
  position.copy(scratch.applyQuaternion(pose.quaternion).add(pose.position))
}

export function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const input = useCameraInput()
  const intro = useMemo(composeIntro, [])
  const state = useRef({
    zone: useExperience.getState().zone,
    mode: null as CameraMode | 'intro' | null,
    shot: devParams.shot ?? 0,
    shotTime: devParams.shotTime ?? 0,
    focus: '',
    blend: { value: 1 },
    from: new Vector3(),
    fromLook: new Vector3(),
    look: new Vector3(0, -20, 0),
    observer: new Vector3(),
    free: new Vector3(),
    /** Unknown until the first frame, so that loading never counts as a crossing. */
    wasUnder: null as boolean | null,
    depthClock: 0,
    panelShift: 0,
    /** Last line of narration given to a lunge. */
    narrated: null as string | null,
    /** Height of the point circled in a zone without animals, on the last frame. */
    sunk: null as number | null,
  })
  const v = useMemo(
    () => ({
      pose: createWhalePose(),
      subject: createWhalePose(),
      anchor: createWhalePose(),
      position: new Vector3(),
      look: new Vector3(),
      a: new Vector3(),
      b: new Vector3(),
      turn: new Quaternion(),
      meal: createFeeding(),
    }),
    [],
  )

  const startBlend = (seconds: number) => {
    const s = state.current
    s.from.copy(camera.position)
    s.fromLook.copy(s.look)
    s.blend.value = 0
    gsap.killTweensOf(s.blend)
    gsap.to(s.blend, { value: 1, duration: seconds, ease: 'power2.inOut' })
  }

  const setShot = (index: number) => {
    const s = state.current
    const { shots, lines, synced } = ZONES[s.zone]
    s.shot = index % shots.length
    s.shotTime = 0
    startBlend(synced ? 4 : 6)
    useExperience.getState().setCaption(lines[s.shot])
  }

  useEffect(() => () => void gsap.killTweensOf(state.current.blend), [])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 20)
    const s = state.current
    const store = useExperience.getState()
    if (store.zone !== s.zone) {
      // A new zone starts afresh, with a hard cut hidden by the travel veil.
      gsap.killTweensOf(s.blend)
      s.blend.value = 1
      Object.assign(s, { zone: store.zone, mode: null, shot: 0, shotTime: 0, wasUnder: null, panelShift: 0, narrated: null, sunk: null })
      input.resetOrbit()
      input.glide.distance = 0
      // Until the new scene is drawn and sets it, the zone's clock starts now, not at the last arrival.
      world.arrivedAt = world.time
    }
    const zone = ZONES[s.zone]
    // The leading animal.
    const pose = zone.pose(0, world.time, world.surfaceRequest, v.pose)
    const anchor = zone.drift?.(world.time, v.anchor)
    if (anchor) {
      // Whatever is remembered of past viewpoints sinks with the dive, or blends would trail far above it.
      const sink = s.sunk === null ? 0 : anchor.position.y - s.sunk
      for (const remembered of [s.from, s.fromLook, s.look, s.observer, s.free]) remembered.y += sink
      s.sunk = anchor.position.y
    }
    const toWorld = (local: Vector3, out: Vector3, of: WhalePose = pose) => out.copy(local).applyQuaternion(of.heading).add(of.position)
    const poseOf = (id: string) => zone.pose(memberIndex(id, zone.members), world.time, world.surfaceRequest, v.subject, world.feedRequest)
    const mode = store.phase === 'experience' ? store.cameraMode : 'intro'
    const { position, look } = v
    let fov = 46
    let aloft = false

    if (mode !== s.mode) {
      const previous = s.mode
      s.mode = mode
      if (previous !== null && mode !== 'intro') startBlend(previous === 'intro' || previous === 'surface' || mode === 'surface' ? 7 : 3.2)
      if (mode === 'observe') toWorld(v.a.set(19, -6, 26).multiplyScalar(zone.reach), s.observer)
      if (mode === 'free') {
        s.free.copy(camera.position)
        input.aim(v.a.copy(s.look).sub(camera.position))
      }
      if (mode === 'surface') {
        // Call the wanderer up to breathe, and face the place where it will appear.
        world.surfaceRequest = (zone.surfacing?.request ?? requestAscent)(world.time, world.surfaceRequest)
        input.aim(v.a.set(-26, -1.6, -19))
      }
      if (mode === 'follow') input.resetOrbit()
      s.focus = store.focusId
      s.narrated = null
      // Leaving the intro keeps its last line on screen.
      if (previous !== null && previous !== 'intro') store.setCaption(mode === 'cinematic' ? zone.lines[s.shot] : mode === 'surface' ? 'breath' : null)
    }

    if (mode === 'follow' && s.focus !== store.focusId) {
      s.focus = store.focusId
      input.resetOrbit()
      startBlend(3.2)
      // What was being said concerned the animal just left.
      s.narrated = null
      store.setCaption(null)
    }
    // What the lens is circling, used to travel between viewpoints without cutting through it.
    const pivot = v.b.copy(pose.position)

    if (mode === 'intro') {
      const t = world.intro * INTRO_DURATION
      sampleTrack(intro.positions, t, position)
      sampleTrack(intro.targets, t, look)
      // Once the animal arrives, the lens starts to follow it.
      look.lerp(v.a.set(0, 0, 3).applyQuaternion(pose.heading).add(pose.position), MathUtils.smoothstep(t, 20, 26))
      if (store.phase === 'gate') position.copy(intro.positions[0].v)
      fov = 48
    } else if (mode === 'cinematic') {
      if (zone.synced) {
        let left = sinceArrival(world.time) % zone.shots.reduce((sum, shot) => sum + shot.duration, 0)
        let index = 0
        while (left >= zone.shots[index].duration) left -= zone.shots[index++].duration
        if (index !== s.shot) setShot(index)
        s.shotTime = left
      } else {
        if (!devParams.freeze) s.shotTime += delta
        if (s.shotTime > zone.shots[s.shot].duration) setShot(s.shot + 1)
      }
      const shot = zone.shots[s.shot]
      const subject = !shot.subject && anchor ? anchor : poseOf(shot.subject)
      pivot.copy(subject.position)
      const p = MathUtils.smoothstep(s.shotTime / shot.duration, -0.15, 1.15)
      toWorld(v.a.lerpVectors(shot.from, shot.to, p), position, subject)
      toWorld(v.a.lerpVectors(shot.lookFrom, shot.lookTo, p), look, subject)
      fov = shot.fov
      if (shot.air) {
        aloft = true
        // The lens floats with the sea under the animal, never under the wave in front of it, and does
        // not bob with the animal's own rise and fall.
        const sea = seaHeight(subject.position.x, subject.position.z, world.time) * 0.75
        position.y = Math.max(sea + MathUtils.lerp(shot.from.y, shot.to.y, p), seaHeight(position.x, position.z, world.time) + 0.8)
        look.y = sea + MathUtils.lerp(shot.lookFrom.y, shot.lookTo.y, p)
      }
    } else if (mode === 'follow') {
      const subject = poseOf(store.focusId)
      pivot.copy(subject.position)
      const member = zone.members[memberIndex(store.focusId, zone.members)]
      const scale = member?.scale ?? 1
      // During a lunge the lens closes on the head, from ahead of the flank. Drag and zoom still apply.
      const meal = feeding(world.time, member?.feeds ? world.feedRequest : null, v.meal)
      const line = meal.frame === 0 && meal.calm === 0 ? null : meal.u > 11 && meal.u < TOLD ? 'straining' : meal.u > -2 && meal.u < CLOSED ? 'lunge' : null
      const telling = line && `${line} ${world.feedRequest}`
      if (telling && s.narrated !== telling) {
        s.narrated = telling
        store.setCaption(line)
      }
      const azimuth = input.orbit.azimuth + 0.1 * meal.frame
      const elevation = input.orbit.elevation - 0.2 * meal.frame
      // It keeps its distance on the approach, with the krill in view, then moves in on the open mouth.
      const arrived = MathUtils.smoothstep(meal.u, -3, 1)
      const distance = input.orbit.distance * zone.reach * (0.3 + 0.7 * scale) * (1 - meal.frame * (0.05 + 0.25 * arrived))
      v.a.set(
        Math.cos(elevation) * Math.sin(azimuth) * distance,
        Math.sin(elevation) * distance,
        Math.cos(elevation) * Math.cos(azimuth) * distance,
      )
      toWorld(v.a, position, subject)
      toWorld(v.a.set(0, 0, 0.5), look, subject)
      v.a.set(0, -2, 6.5 + 7 * (1 - arrived)).multiplyScalar(scale).applyQuaternion(subject.quaternion).add(subject.position).sub(look).multiplyScalar(meal.frame)
      position.add(v.a)
      look.add(v.a)
    } else if (mode === 'observe') {
      // In the dark an animal is lost to sight much sooner.
      if (s.observer.distanceTo(pose.position) > (anchor ? 65 : 95) * zone.reach) {
        toWorld(v.a.set(19, -6, 34).multiplyScalar(zone.reach), s.observer)
        startBlend(7)
      }
      position.copy(s.observer)
      position.y += Math.sin(world.time * 0.31) * 0.25
      look.copy(pose.position)
      fov = 52
    } else if (mode === 'free') {
      input.move(s.free, delta)
      s.free.y = MathUtils.clamp(s.free.y, ...zone.freeY)
      zone.members.forEach((m, i) => repel(s.free, zone.pose(i, world.time, world.surfaceRequest, v.subject, world.feedRequest), zone.model, m.scale, v.a, v.turn))
      position.copy(s.free)
      input.direction(look).multiplyScalar(20).add(position)
      fov = 55
    } else {
      const subject = zone.pose(zone.members.findIndex((m) => m.surfaces), world.time, world.surfaceRequest, v.subject)
      pivot.copy(subject.position)
      const away = zone.surfacing?.lookout ?? zone.reach
      position.set(subject.position.x + 26 * away, 0, subject.position.z + 19 * away)
      // The lens floats: it rises and falls with the swell under it.
      position.y = seaHeight(position.x, position.z, world.time) * 0.75 + 2.7
      if (devParams.dip !== undefined) position.y = seaHeight(position.x, position.z, world.time) + devParams.dip
      input.direction(look).multiplyScalar(40).add(position)
      fov = 52
    }

    if (mode !== 'intro' && mode !== 'free' && mode !== 'surface' && !aloft) position.y = Math.min(position.y, -1.4)

    if (s.blend.value < 1 && mode !== 'intro') {
      const t = s.blend.value
      orbitBlend(s.from, position, pivot, t, v.a)
      position.copy(v.a)
      look.lerpVectors(s.fromLook, look, t)
    }

    // Gentle handheld drift, as a diver would hold a camera.
    const sway = mode === 'free' ? 0 : 1
    position.x += Math.sin(world.time * 0.37) * 0.12 * sway
    position.y += Math.sin(world.time * 0.49 + 1.4) * 0.09 * sway

    camera.position.copy(position)
    s.look.copy(look)
    camera.lookAt(look)
    // Shots are composed for widescreen: widen the lens on squarer screens so the animal stays in frame.
    const aspectFov = framedFov(fov, camera.aspect)
    camera.fov = MathUtils.damp(camera.fov, aspectFov, 2.5, delta)
    // Slide the frame so the species notes never sit on top of the animal.
    const wantShift = store.speciesOpen && store.phase === 'experience' && size.width > 900 ? 170 : 0
    s.panelShift = MathUtils.damp(s.panelShift, wantShift, 2.2, delta)
    if (s.panelShift > 0.5) camera.setViewOffset(size.width, size.height, s.panelShift, 0, size.width, size.height)
    else if (camera.view?.enabled) camera.clearViewOffset()
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()

    const under = camera.position.y < 0
    // Leaving the water leaves the glass wet for a few seconds.
    if (s.wasUnder === true && !under) world.wet = 1
    s.wasUnder = under
    s.depthClock += rawDelta
    if (s.depthClock > 0.2) {
      s.depthClock = 0
      store.setDepth(-camera.position.y)
    }
    v.a.copy(world.whales[0]).project(camera)
    let nearest = Infinity
    for (const whale of world.whales) nearest = Math.min(nearest, camera.position.distanceTo(whale))
    audio.update(camera.position, nearest, v.a.z < 1 ? v.a.x * 0.6 : 0, ZONES[s.zone].voice)
  }, -1)

  return null
}
