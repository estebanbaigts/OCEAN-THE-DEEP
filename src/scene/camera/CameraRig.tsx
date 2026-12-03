import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { audio } from '../../audio/AudioEngine'
import { devParams } from '../../core/devParams'
import { useExperience, type CameraMode } from '../../core/store'
import { world } from '../../core/world'
import { SHOT_LINES } from '../../narrative/script'
import { INTRO_DURATION, INTRO_START_TIME } from '../../narrative/timing'
import { seaHeight } from '../ocean/seaState'
import { BODY_LENGTH, BODY_RADIUS } from '../whale/anatomy'
import { createWhalePose, whalePose, type WhalePose } from '../whale/motion'
import { memberIndex, memberPose, POD } from '../whale/pod'
import { requestAscent } from '../whale/surfacing'
import { useCameraInput } from './useCameraInput'
import { SHOTS } from './shots'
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
function repel(position: Vector3, pose: WhalePose, scale: number, scratch: Vector3, turn: Quaternion) {
  scratch.copy(position).sub(pose.position).applyQuaternion(turn.copy(pose.quaternion).invert())
  const half = (BODY_LENGTH / 2) * scale
  const clearance = (BODY_RADIUS + 2) * scale + 0.6
  const along = MathUtils.clamp(scratch.z, -half, half)
  const radial = Math.hypot(scratch.x, scratch.y, scratch.z - along)
  if (radial >= clearance) return
  scratch.set(scratch.x, scratch.y, scratch.z - along).setLength(clearance)
  scratch.z += along
  position.copy(scratch.applyQuaternion(pose.quaternion).add(pose.position))
}

const SURFACER = POD.findIndex((m) => m.surfaces)

export function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const input = useCameraInput()
  const intro = useMemo(composeIntro, [])
  const state = useRef({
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
  })
  const v = useMemo(
    () => ({
      pose: createWhalePose(),
      subject: createWhalePose(),
      position: new Vector3(),
      look: new Vector3(),
      a: new Vector3(),
      b: new Vector3(),
      turn: new Quaternion(),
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
    s.shot = index % SHOTS.length
    s.shotTime = 0
    startBlend(6)
    useExperience.getState().setCaption(SHOT_LINES[s.shot])
  }

  useEffect(() => () => void gsap.killTweensOf(state.current.blend), [])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 20)
    const s = state.current
    const store = useExperience.getState()
    const pose = whalePose(world.time, v.pose)
    const toWorld = (local: Vector3, out: Vector3, of: WhalePose = pose) => out.copy(local).applyQuaternion(of.heading).add(of.position)
    const poseOf = (id: string) => memberPose(memberIndex(id), world.time, world.surfaceRequest, v.subject)
    const mode = store.phase === 'experience' ? store.cameraMode : 'intro'
    const { position, look } = v
    let fov = 46

    if (mode !== s.mode) {
      const previous = s.mode
      s.mode = mode
      if (previous !== null && mode !== 'intro') startBlend(previous === 'intro' || previous === 'surface' || mode === 'surface' ? 7 : 3.2)
      if (mode === 'observe') toWorld(v.a.set(19, -6, 26), s.observer)
      if (mode === 'free') {
        s.free.copy(camera.position)
        input.aim(v.a.copy(s.look).sub(camera.position))
      }
      if (mode === 'surface') {
        // Call the wanderer up to breathe, and face the place where it will appear.
        world.surfaceRequest = requestAscent(world.time, world.surfaceRequest)
        input.aim(v.a.set(-26, -1.6, -19))
      }
      if (mode === 'follow') input.resetOrbit()
      s.focus = store.focusId
      // Leaving the intro keeps its last line on screen.
      if (previous !== null && previous !== 'intro') store.setCaption(mode === 'cinematic' ? SHOT_LINES[s.shot] : mode === 'surface' ? 'breath' : null)
    }

    if (mode === 'follow' && s.focus !== store.focusId) {
      s.focus = store.focusId
      input.resetOrbit()
      startBlend(3.2)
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
      if (!devParams.freeze) s.shotTime += delta
      if (s.shotTime > SHOTS[s.shot].duration) setShot(s.shot + 1)
      const shot = SHOTS[s.shot]
      const subject = poseOf(shot.subject)
      pivot.copy(subject.position)
      const p = MathUtils.smoothstep(s.shotTime / shot.duration, -0.15, 1.15)
      toWorld(v.a.lerpVectors(shot.from, shot.to, p), position, subject)
      toWorld(v.a.lerpVectors(shot.lookFrom, shot.lookTo, p), look, subject)
      fov = shot.fov
    } else if (mode === 'follow') {
      const subject = poseOf(store.focusId)
      pivot.copy(subject.position)
      const { azimuth, elevation } = input.orbit
      const distance = input.orbit.distance * (0.3 + 0.7 * POD[memberIndex(store.focusId)].scale)
      v.a.set(
        Math.cos(elevation) * Math.sin(azimuth) * distance,
        Math.sin(elevation) * distance,
        Math.cos(elevation) * Math.cos(azimuth) * distance,
      )
      toWorld(v.a, position, subject)
      toWorld(v.a.set(0, 0, 0.5), look, subject)
    } else if (mode === 'observe') {
      if (s.observer.distanceTo(pose.position) > 95) {
        toWorld(v.a.set(19, -6, 34), s.observer)
        startBlend(7)
      }
      position.copy(s.observer)
      position.y += Math.sin(world.time * 0.31) * 0.25
      look.copy(pose.position)
      fov = 52
    } else if (mode === 'free') {
      input.move(s.free, delta)
      s.free.y = MathUtils.clamp(s.free.y, -70, -1.2)
      for (let i = 0; i < POD.length; i++) repel(s.free, memberPose(i, world.time, world.surfaceRequest, v.subject), POD[i].scale, v.a, v.turn)
      position.copy(s.free)
      input.direction(look).multiplyScalar(20).add(position)
      fov = 55
    } else {
      const subject = memberPose(SURFACER, world.time, world.surfaceRequest, v.subject)
      pivot.copy(subject.position)
      position.set(subject.position.x + 26, 0, subject.position.z + 19)
      // The lens floats: it rises and falls with the swell under it.
      position.y = seaHeight(position.x, position.z, world.time) * 0.75 + 2.7
      if (devParams.dip !== undefined) position.y = seaHeight(position.x, position.z, world.time) + devParams.dip
      input.direction(look).multiplyScalar(40).add(position)
      fov = 52
    }

    if (mode !== 'intro' && mode !== 'free' && mode !== 'surface') position.y = Math.min(position.y, -1.4)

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
    audio.update(camera.position, nearest, v.a.z < 1 ? v.a.x * 0.6 : 0)
  }, -1)

  return null
}
